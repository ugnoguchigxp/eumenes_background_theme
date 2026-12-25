/**
 * Packs what ./build.py wrote into the files that the theme reads: the island by what it is made of, the places of its
 * trees (two points to a tree: its foot, and its crown's radius east of there and its height above) and the visitor's way,
 * with what is known of it; and, for later, the street as one passes it, and the abbey's rooms.
 */
import { Logger, NodeIO, Primitive, type Document } from "@gltf-transform/core";
import { reorder, weld } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import { FULL, written } from "./glb";

type Measured = {
	/** Places on the way, a metre apart: east, north, up. */
	route: [number, number, number][];
	/** The parts of the way by their names; of each place the number of its part, and the light at the eyes: sky, lamps. */
	parts: string[];
	whose: number[];
	/** Those of them that have a roof over them. */
	roofed: string[];
	/** And those that no sun comes into. */
	deep: string[];
	/** What draws the eyes on some of them. */
	sights: Record<string, [number, number, number]>;
	light: [number, number][];
	/** Of each part the groups of shapes that are gone there. */
	gone: string[][];
	/** Every few places those that are seen from there. */
	seen: string[][];
	/** East, north, the ground, how high, the crown's radius. */
	trees: [number, number, number, number, number][];
};

/** What the theme is told of the way (`Along`, ../../src/themes/mont/load.ts). */
function along({
	route,
	parts,
	whose,
	roofed,
	deep,
	sights,
	light,
	gone,
	seen,
}: Measured) {
	const groups = [...new Set([...gone, ...seen].flat())].sort();
	if (groups.length > 31)
		throw new Error(`${groups.length} groups do not go into 31 bits`);
	const bits = (own: string[]) =>
		own.reduce((sum, name) => sum + 2 ** groups.indexOf(name), 0);
	/** Evened over a few steps, for the eye takes a while to grow used to the dark. */
	const evened = (k: 0 | 1) =>
		light.map((_, i) => {
			let [sum, all] = [0, 0];
			for (let d = -4; d <= 4; d++) {
				const one = light[i + d];
				if (!one) continue;
				const share = 5 - Math.abs(d);
				sum += share * Math.log(one[k] + 0.0005);
				all += share;
			}
			return Math.round(1000 * Math.exp(sum / all) * 10) / 10;
		});
	return {
		groups,
		outsides: [...new Set(gone.flat())].sort(),
		parts: parts.map((name, k) => [name, whose.indexOf(k)]),
		roofed,
		deep,
		sights: Object.fromEntries(
			Object.entries(sights).map(([name, [x, y, z]]) => [name, [x, z, -y]]),
		),
		sky: evened(0),
		lamps: evened(1),
		every: Math.round(route.length / seen.length),
		seen: seen.map(bits),
		gone: gone.map(bits),
	};
}

async function reader() {
	await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
	return new NodeIO().setLogger(new Logger(Logger.Verbosity.WARN));
}

/** A list of places as a thing of its own. (East is x, up y, south z, as three.js has it.) */
function listed(
	document: Document,
	name: string,
	mode: 0 | 3,
	places: number[][],
	told: Record<string, unknown> = {},
) {
	const root = document.getRoot();
	const position = document
		.createAccessor()
		.setType("VEC3")
		.setArray(Float32Array.from(places.flatMap(([x, y, z]) => [x!, z!, -y!])))
		.setBuffer(root.listBuffers()[0]!);
	const mesh = document.createMesh(name).addPrimitive(
		document
			.createPrimitive()
			.setMode(mode === 0 ? Primitive.Mode.POINTS! : Primitive.Mode.LINE_STRIP!)
			.setAttribute("POSITION", position),
	);
	root
		.listScenes()[0]!
		.addChild(document.createNode(name).setMesh(mesh).setExtras(told));
}

/**
 * How far a shape may be off, once it is made of fewer triangles: metres, the root of its light, the way it faces, and
 * where its stones lie, in parts of what they are written down for.
 */
const OFF = { place: 0.026, light: 0.045, facing: 0.27, stones: 0.0012 };
/** The island's own, which was measured. */
const NEAR = { ...OFF, place: 0.015, light: 0.03 };
/** Parts what the light was worked out for in small pieces, as large as its light and its bends allow. */
function thinned(primitive: Primitive, off: typeof OFF) {
	const [at, facing, colour, stones] = [
		"POSITION",
		"NORMAL",
		"COLOR_0",
		"TEXCOORD_0",
	].map((name) => primitive.getAttribute(name));
	const index = primitive.getIndices();
	if (!at || !facing || !colour || !index) return;
	const many = at.getCount();
	const places = Float32Array.from(at.getArray()!);
	const lows = [0, 1, 2].map((k) => at.getMin([])[k]!);
	const wide = Math.max(...at.getMax([]).map((v, k) => v - lows[k]!));
	const parts = [
		{ from: facing, many: 3, off: off.facing },
		{ from: colour, many: 3, off: off.light },
		...(stones ? [{ from: stones, many: 2, off: off.stones }] : []),
	];
	const across = parts.reduce((sum, part) => sum + part.many, 0);
	const more = new Float32Array(many * across);
	const one: number[] = [];
	for (let i = 0; i < many; i++) {
		let k = i * across;
		for (const part of parts) {
			part.from.getElement(i, one);
			for (let j = 0; j < part.many; j++) more[k++] = one[j]!;
		}
	}
	// (The simplifier measures all in parts of the shape's own size.)
	const weights = parts.flatMap((part) =>
		Array.from({ length: part.many }, () => off.place / wide / part.off),
	);
	const [fewer] = MeshoptSimplifier.simplifyWithAttributes(
		Uint32Array.from(index.getArray()!),
		places,
		3,
		more,
		across,
		weights,
		null,
		0,
		off.place,
		["ErrorAbsolute", "Prune"],
	);
	index.setArray(Uint32Array.from(fewer));
}

/** Metres of masonry that a vault's places on it are written down for. */
const REACH = 64;
/** Metres that places are rounded to. */
const STEP = { island: 0.008, later: 0.004 };
/** Rounds all that a corner has to what the file keeps of it, so that corners that are alike there are one. */
function rounded(primitive: Primitive, step: number) {
	const each = (name: string, as: (v: number) => number) => {
		const own = primitive.getAttribute(name);
		if (!own) return;
		const all = new Float32Array(own.getCount() * own.getElementSize());
		const one: number[] = [];
		for (let i = 0; i < own.getCount(); i++) {
			own.getElement(i, one);
			one.forEach((v, k) => (all[i * one.length + k] = as(v)));
		}
		own.setArray(all).setNormalized(false);
	};
	const to = (most: number) => (v: number) =>
		Math.round(Math.max(0, Math.min(1, v)) * most) / most;
	each("POSITION", (v) => Math.round(v / step) * step);
	each("COLOR_0", to(FULL.light));
	const stones = to(FULL.stones);
	each("TEXCOORD_0", (v) => stones(v / REACH + 0.5));
}

/** `measured`: goes into the island's file, which is the first to be read. */
export async function packed(raw: Uint8Array, measured?: Measured) {
	const io = await reader();
	const document = await io.readBinary(raw);
	const step = measured ? STEP.island : STEP.later;
	const shapes = document.getRoot().listNodes();
	const each = (what: (primitive: Primitive, stuff: string) => void) => {
		for (const node of shapes)
			for (const primitive of node.getMesh()?.listPrimitives() ?? [])
				what(primitive, node.getName().split("@")[0]!);
	};
	for (const node of shapes) {
		const [stuff, group = ""] = node.getName().split("@");
		node.setExtras({ stuff, group });
	}
	each((primitive) => rounded(primitive, step));
	await document.transform(weld());
	each((primitive, stuff) => {
		if (stuff !== "glass") thinned(primitive, measured ? NEAR : OFF);
	});
	await document.transform(
		reorder({ encoder: MeshoptEncoder, target: "size" }),
	);
	if (measured) {
		listed(document, "route", 3, measured.route, along(measured));
		listed(
			document,
			"trees",
			0,
			measured.trees.flatMap(([x, y, ground, high, radius]) => [
				[x, y, ground],
				[x + radius, y, ground + high],
			]),
		);
	}
	return written(document, step);
}
