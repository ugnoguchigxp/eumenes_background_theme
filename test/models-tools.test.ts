import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "bun:test";
import { getBounds, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import sharp from "sharp";
import { SphereGeometry, type BufferGeometry } from "three";
import {
	faultsOfFile,
	faultsOfPropFile,
	faultsOfShape,
} from "../scripts/models/check";
import type { Baked } from "../scripts/models/bake-page";
import { modelsOf } from "../scripts/models/files";
import { keep } from "../scripts/models/keep";
import { kit } from "../scripts/models/kit";
import { landShapes } from "../scripts/models/land";
import { backsOf, coverOf } from "../scripts/models/raster";
import { asked } from "../scripts/models/recipe";
import { shapeOf, type Shape } from "../scripts/models/shape";
import { standard } from "../scripts/models/standard";
import { tiled, unwrap } from "../scripts/models/unwrap";
import islet from "../scripts/recipes/islet";
import { mountain, mountainKinds } from "../src/algorithms/mountain";
import { readProp } from "../src/parts/models/read";
import { cross, length, sub } from "../src/parts/vector";

const parts = join(import.meta.dirname, "../src/parts");
const fileOf = (part: string, name: string) =>
	new Uint8Array(readFileSync(join(parts, part, "assets", `${name}.glb`)));
const near = async (part: string, name: string) =>
	shapeOf((await readProp(name, fileOf(part, name).buffer)).near);
const listOf = (from: BufferGeometry): Shape => ({
	position: Float32Array.from(from.getAttribute("position").array),
	normal: Float32Array.from(from.getAttribute("normal").array),
	index: Uint32Array.from(from.getIndex()!.array),
	extra: {},
});
const ball = () => listOf(new SphereGeometry(1, 24, 16));
/** Every triangle the other way round. */
const turned = (shape: Shape): Shape => ({
	...shape,
	index: shape.index.map(
		(_, i, all) => all[i - (i % 3) + ((3 - (i % 3)) % 3)]!,
	),
});

test("a prop of each kind lies flat on its picture: nothing over anything else, nothing drawn out", async () => {
	for (const [part, name] of [
		["town", "cooler"],
		["steamtown", "topiary"],
		["ringtown", "lettuce"],
		["craft", "shattermoon"],
		["hangar", "claw"],
	] as const) {
		const from = await near(part, name);
		const { shape, side, density, stretch } = unwrap(from, [512, 1024], 400);
		const { covered, twice } = coverOf(shape, side);
		expect(twice).toBe(0);
		expect(covered).toBeGreaterThan(side * side * 0.2);
		expect(stretch).toBeLessThan(1.6);
		expect(density).toBeGreaterThan(60);
		expect(shape.index.length).toBe(from.index.length);
		expect(faultsOfShape(shape)).toEqual([]);
		// Every corner is where it was, and every face as large on the picture as it is, or drawn in as it leans.
		const at = (list: Float32Array, i: number, size: number) =>
			[...list.subarray(i * size, (i + 1) * size)] as [number, number, number];
		let [moved, unlike] = [0, 0];
		for (let i = 0; i < from.index.length; i++)
			if (
				`${at(shape.position, i, 3)}` !==
				`${at(from.position, from.index[i]!, 3)}`
			)
				moved++;
		for (let i = 0; i < from.index.length; i += 3) {
			const [a, b, c] = [0, 1, 2].map((k) => at(shape.position, i + k, 3));
			const whole = length(cross(sub(b!, a!), sub(c!, a!)));
			const [p, q, r] = [0, 1, 2].map((k) =>
				at(shape.uv!, i + k, 2).map((v) => (v * side) / density),
			);
			const flat = Math.abs(
				(q![0]! - p![0]!) * (r![1]! - p![1]!) -
					(q![1]! - p![1]!) * (r![0]! - p![0]!),
			);
			if (whole > 1e-5 && (flat > whole * 1.01 || flat < whole / 1.62))
				unlike++;
		}
		expect({ moved, unlike }).toEqual({ moved: 0, unlike: 0 });
	}
});

test("a face without an area does not hold the laying out up", () => {
	const shape: Shape = {
		position: Float32Array.from([
			0, 0, 0, 1, 1, 0, 2, 2, 0, 0, 3, 0, 1, 3, 0, 0, 4, 0,
		]),
		normal: Float32Array.from({ length: 18 }, (_, i) => (i % 3 === 2 ? 1 : 0)),
		index: Uint32Array.from([0, 1, 2, 3, 4, 5]),
		extra: {},
	};
	const from = performance.now();
	expect(unwrap(shape, [512], 100).pieces).toBe(2);
	expect(performance.now() - from).toBeLessThan(1000);
});

test("a name that no part has is told of, though others are right", () => {
	expect(modelsOf(["town/stool", "craft"]).length).toBe(6);
	expect(() => modelsOf(["town/stool", "town/nosuch"])).toThrow("town/nosuch");
	expect(() => modelsOf(["nosuch"])).toThrow("nosuch");
	expect(() => modelsOf([])).toThrow();
});

test("what is painted twice is counted, and what only touches is not", () => {
	const index = Uint32Array.from({ length: 6 }, (_, i) => i);
	const square = [0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1];
	expect(coverOf({ index, uv: Float32Array.from(square) }, 64)).toEqual({
		covered: 64 * 64,
		twice: 0,
	});
	const over = [...square.slice(0, 6), 0, 0, 1, 0, 0, 1];
	expect(
		coverOf({ index, uv: Float32Array.from(over) }, 64).twice,
	).toBeGreaterThan(900);
});

test("a shape that is broken is told of", () => {
	const good = ball();
	const { position, normal, index } = good;
	expect(faultsOfShape(good)).toEqual([]);
	const broken = position.slice();
	broken[7] = Number.NaN;
	expect(faultsOfShape({ ...good, position: broken })).toEqual([
		"not a number",
	]);
	expect(
		faultsOfShape({ ...good, index: Uint32Array.from([0, 1, 9999]) }),
	).toEqual(["a corner that is not there"]);
	expect(faultsOfShape({ ...good, index: index.slice(0, 0) })).toEqual([
		"no triangles",
	]);
	expect(
		faultsOfShape({ ...good, normal: normal.map((v) => v * 2) })[0],
	).toContain("not of length 1");
	const pale = { size: 1, data: Float32Array.from(normal, () => 1.2) } as const;
	expect(faultsOfShape({ ...good, extra: { tint: pale } })).toEqual([
		"colours laid over it beyond 0 and 1",
	]);
	expect(faultsOfShape(turned(good)).join()).toContain("inside out");
	// Its normals turned with it: nothing in the numbers tells, but from all round one sees its back.
	const inside = { ...turned(good), normal: normal.map((v) => -v) };
	expect(faultsOfShape(inside)).toEqual(["inside out: 100% seen from behind"]);
	expect(backsOf(good)).toBe(0);
});

test("a file that is no GLB, or one cut short, is told of", async () => {
	const bytes = fileOf("town", "stool");
	expect(await faultsOfFile(bytes)).toEqual([]);
	expect(await faultsOfFile(bytes.slice(0, bytes.length / 2))).not.toEqual([]);
	expect(await faultsOfFile(new Uint8Array(64))).not.toEqual([]);
});

test("every prop as it is now passes", async () => {
	for (const part of ["town", "steamtown", "ringtown", "craft"])
		for (const file of readdirSync(join(parts, part, "assets"))) {
			if (!file.endsWith(".glb")) continue;
			const name = file.slice(0, -4);
			expect({
				name,
				faults: await faultsOfPropFile(name, fileOf(part, name)),
			}).toEqual({ name, faults: [] });
		}
});

test("the pictures of a baked thing are written as wide as is asked, with what is cut out still clear", async () => {
	// A picture whose left half is `left`, and its right half `right`.
	const halves = async (left: number, right: number) => {
		const data = Buffer.alloc(64 * 64 * 3);
		for (let i = 0; i < data.length; i++)
			data[i] = Math.floor(i / 3) % 64 < 32 ? left : right;
		const file = await sharp(data, {
			raw: { width: 64, height: 64, channels: 3 },
		})
			.webp({ lossless: true })
			.toBuffer();
		return file.toString("base64");
	};
	const baked = {
		colour: await halves(200, 90),
		normal: await halves(128, 128),
		made: await halves(60, 220),
		glow: await halves(0, 250),
		mask: await halves(255, 0),
		soft: false,
	};
	const { shape } = unwrap(ball(), [512], 1);
	const read = new NodeIO().registerExtensions(ALL_EXTENSIONS);
	for (const [detail, wide] of [
		[1, 64],
		[0.5, 32],
		[0.3, 19],
	] as const) {
		const bytes = await standard(
			"thing",
			[{ name: "thing", shape, pictures: baked }],
			detail,
		);
		expect(await faultsOfFile(bytes)).toEqual([]);
		const pictures = (await read.readBinary(bytes)).getRoot().listTextures();
		expect(pictures.length).toBe(4);
		for (const picture of pictures)
			expect(picture.getSize()).toEqual([wide, wide]);
		const colour = pictures.find((one) => one.getName() === "thing-colour")!;
		const { data } = await sharp(colour.getImage()!)
			.raw()
			.toBuffer({ resolveWithObject: true });
		// (Its colour stays where it is clear, or a dark line would show along the edge.)
		for (const [x, seen, there] of [
			[2, 200, 255],
			[wide - 3, 90, 0],
		] as const) {
			const at = (3 * wide + x) * 4;
			expect(Math.abs(data[at]! - seen)).toBeLessThan(6);
			expect(data[at + 3]).toBe(there);
		}
	}
});

test("what hangs on a joint can be turned about it, and nothing else of the file changes", async () => {
	const grey = await sharp({
		create: { width: 16, height: 16, channels: 3, background: "#808080" },
	})
		.webp({ lossless: true })
		.toBuffer();
	const picture = grey.toString("base64");
	const pictures = {
		colour: picture,
		normal: picture,
		made: picture,
		glow: undefined,
		mask: undefined,
		soft: false,
	} as unknown as Baked;
	const { shape } = unwrap(ball(), [512], 1);
	/** The same ball, further up and ahead. */
	const at = (y: number, z: number): Shape => ({
		...shape,
		position: shape.position.map((v, i) => v + [0, y, z][i % 3]!),
	});
	const pieces = [
		{ name: "body", shape: at(1, 0), pictures },
		{ name: "arm", shape: at(3, 2), pictures },
	];
	const bytes = await standard("thing", pieces, 1, [
		{ name: "body", at: [0, 0, 0] },
		{ name: "mast", at: [0, 1, 2], on: "body" },
		{ name: "arm", at: [0, 3, 2], on: "mast" },
		{ name: "load", at: [0, 3, 4], on: "arm" },
	]);
	expect(await faultsOfFile(bytes)).toEqual([]);
	const root = (
		await new NodeIO().registerExtensions(ALL_EXTENSIONS).readBinary(bytes)
	).getRoot();
	const node = (name: string) =>
		root.listNodes().find((one) => one.getName() === name)!;
	for (const [name, on, from] of [
		["mast", "body", [0, 1, 2]],
		["arm", "mast", [0, 2, 0]],
		["load", "arm", [0, 0, 2]],
	] as const) {
		expect(node(name).getParentNode()!.getName()).toBe(on);
		expect(node(name).getTranslation()).toEqual([...from]);
		expect(node(name).getScale()).toEqual([1, 1, 1]);
	}
	// One picture is there once, however many wear it; and the ball is still where it was.
	expect(root.listTextures().length).toBe(1);
	const { min, max } = getBounds(node("arm"));
	for (const [k, middle] of [0, 3, 2].entries()) {
		expect(min[k]).toBeCloseTo(middle - 1, 2);
		expect(max[k]).toBeCloseTo(middle + 1, 2);
	}
	const hangs = (on: string) =>
		standard("thing", pieces, 1, [{ name: "arm", at: [0, 0, 0], on }]);
	expect(hangs("nosuch")).rejects.toThrow("nosuch");
});

test("a file with a fault does not take the place of the one its part has", () => {
	const at = mkdtempSync(join(tmpdir(), "keep-"));
	const places = { assets: join(at, "assets"), aside: join(at, "aside") };
	const held = (where: "assets" | "aside") => {
		try {
			return [...readFileSync(join(places[where], "thing.glb"))];
		} catch {
			return undefined;
		}
	};
	const said: unknown[] = [];
	const { error } = console;
	console.error = (line: unknown) => said.push(line);
	try {
		expect(keep("thing", Uint8Array.of(1), [], places)).toBe(true);
		expect(keep("thing", Uint8Array.of(2), ["too long"], places)).toBe(false);
		expect([held("assets"), held("aside")]).toEqual([[1], [2]]);
		expect(said[0]).toBe("thing: too long");
		expect(keep("thing", Uint8Array.of(3), [], places)).toBe(true);
		expect([held("assets"), held("aside")]).toEqual([[3], undefined]);
	} finally {
		console.error = error;
		rmSync(at, { recursive: true });
	}
});

test("on a picture that lies side by side a thing is as fine as asked, however large it is", () => {
	for (const large of [1, 9]) {
		const from = ball();
		const own = {
			...from,
			position: from.position.map((v) => v * large),
		};
		const { shape, stretch } = tiled(own, 2);
		expect(stretch).toBeLessThan(1.6);
		const { position, uv } = shape;
		let longest = 0;
		for (let i = 0; i < position.length / 3; i += 3) {
			const at = (k: number) =>
				[0, 1, 2].map((n) => position[(i + k) * 3 + n]!) as never;
			const real = length(sub(at(1), at(0)));
			const drawn =
				Math.hypot(
					uv![i * 2 + 2]! - uv![i * 2]!,
					uv![i * 2 + 3]! - uv![i * 2 + 1]!,
				) * 2;
			expect(drawn).toBeLessThanOrEqual(real + 1e-4);
			longest = Math.max(longest, drawn / real);
		}
		expect(longest).toBeGreaterThan(0.999);
	}
});

test("where the ground has no sand the turf over it is whole", async () => {
	const field = mountain(
		{ ...mountainKinds.old, peak: 4, bed: 0.5, metres: 40, cells: 128 },
		3,
	);
	const { sand, turf, stretch } = await landShapes(field, 0.4, 64, {
		sand: 2,
		turf: 2,
	});
	expect(stretch).toBeLessThan(1.6);
	/** The places of its corners seen from above, and those faces of it that `kept` lets through. */
	const above = (
		{ position, index }: Shape,
		kept: (corners: readonly number[]) => boolean,
	) => ({
		uv: Float32Array.from(
			{ length: (position.length / 3) * 2 },
			(_, i) => position[Math.floor(i / 2) * 3 + (i % 2) * 2]! / 40 + 0.5,
		),
		index: index.filter((_, i) => {
			const t = i - (i % 3);
			return kept([index[t]!, index[t + 1]!, index[t + 2]!]);
		}),
	});
	const least = (corners: readonly number[]) =>
		Math.min(...corners.map((i) => turf.extra.tint!.data[i * 4 + 3]!));
	const low = above(sand, () => true);
	const high = above(turf, (corners) => least(corners) >= 0.96);
	const both = {
		uv: Float32Array.of(...low.uv, ...high.uv),
		index: Uint32Array.of(
			...low.index,
			...high.index.map((i) => i + low.uv.length / 2),
		),
	};
	/** The share of the round piece that they cover. */
	const share = (of: typeof both) =>
		coverOf(of, 512).covered / ((512 * 512 * Math.PI) / 4);
	expect(share(low)).toBeLessThan(0.9);
	expect(share(both)).toBeGreaterThan(0.995);
	expect(share(both)).toBeLessThan(1.005);
});

test("a recipe is asked for by its values, and what it has not or what is out of range is told of", () => {
	const own = {
		values: { high: [4, 2, 8], wide: [1, 1, 3] },
		seed: 5,
	} as const;
	expect(asked(own, [])).toEqual({ values: { high: 4, wide: 1 }, seed: 5 });
	expect(asked(own, ["--high=6.5", "--seed=-2"])).toEqual({
		values: { high: 6.5, wide: 1 },
		seed: -2,
	});
	for (const wrong of ["--high=9", "--high=", "--high", "--high=tall"])
		expect(() => asked(own, [wrong])).toThrow("--high goes from 2 to 8");
	for (const wrong of ["--deep=1", "--toString=1"])
		expect(() => asked(own, [wrong])).toThrow("there are high, wide, seed");
	expect(() => asked(own, ["--seed=1.5"])).toThrow("whole number");
});

test("the islet's landing stage ends before the water does, however long it is asked for", async () => {
	for (const [metres, stage, seed] of [
		[44, 6, 3],
		[44, 14, 8],
		[30, 14, 23],
		[70, 14, 77],
	] as const) {
		const { hands, parts } = kit(true);
		const own = asked(islet, [
			`--metres=${metres}`,
			`--stage=${stage}`,
			`--seed=${seed}`,
		]);
		islet.make(own.values, own.seed, hands);
		const { position } = (await parts()).find(
			({ name }) => name === "built",
		)!.shape;
		let out = 0;
		for (let i = 0; i < position.length; i += 3)
			out = Math.max(out, Math.hypot(position[i]!, position[i + 2]!));
		expect(out).toBeLessThan(metres / 2);
		expect(out).toBeGreaterThan(metres / 4);
	}
});

test("the islet is sound, and the same each time", async () => {
	const made = async () => {
		const { hands, parts } = kit(true);
		const { values, seed } = asked(islet, []);
		islet.make(values, seed, hands);
		return parts();
	};
	const [first, second] = [await made(), await made()];
	expect(second).toEqual(first);
	expect(first.map(({ name }) => name).toSorted()).toEqual([
		"built",
		"leaves",
		"rock-granite",
		"sand",
		"turf",
		"water",
		"wood",
	]);
	for (const { name, shape, on, stretch, twofold } of first) {
		const own = "sheet" in on ? shape : { ...shape, uv: undefined };
		expect({ name, faults: faultsOfShape(own, twofold) }).toEqual({
			name,
			faults: [],
		});
		expect(stretch).toBeLessThan(1.6);
	}
});
