import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "bun:test";
import { getBounds, NodeIO, type Node } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { Vector3 } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { cartons, held, wood } from "../scripts/logistics/pallet";
import { beam, frame } from "../scripts/logistics/rack";
import { faultsOfFile } from "../scripts/models/check";

const bytesOf = (name: string) =>
	new Uint8Array(
		readFileSync(join(import.meta.dirname, `../models/logistics/${name}.glb`)),
	);
/**
 * What another program goes by, as ../spec/logistics-sim-2026-12-25.md promises it in chapter 3: what each part is
 * called, what it hangs on, and where it turns. Written out here, not read from what the files are made with.
 */
const promised = {
	forklift: [
		["body", undefined, [0, 0, 0]],
		["mast", "body", [0, 0.15, 0.79]],
		["inner", "mast", [0, 0.15, 0.79]],
		["forks", "mast", [0, 0, 0.9375]],
		["load", "forks", [0, -0.065, 1.4875]],
		["steer", "body", [0, 0, -0.7225]],
	],
	pallet: [
		["pallet", undefined, [0, 0, 0]],
		["goods", "pallet", [0, 0.144, 0]],
	],
	rack: [
		["frame", undefined, [-0.665, 0, 0]],
		["beam", undefined, [0, 1.9, 0]],
	],
} as const;
const read = async (name: string) =>
	new NodeIO().registerExtensions(ALL_EXTENSIONS).readBinary(bytesOf(name));
async function nodesOf(name: keyof typeof promised) {
	expect(await faultsOfFile(bytesOf(name))).toEqual([]);
	const root = (await read(name)).getRoot();
	// (Nothing but three.js' own loader may be needed to read it.)
	expect(
		root
			.listExtensionsRequired()
			.map(({ extensionName }) => extensionName)
			.toSorted(),
	).toEqual(["EXT_texture_webp", "KHR_mesh_quantization"]);
	const nodes = new Map<string, Node>();
	for (const [part, on, at] of promised[name]) {
		const node = root.listNodes().find((one) => one.getName() === part)!;
		nodes.set(part, node);
		expect(node.getParentNode()?.getName()).toBe(on);
		const where = node.getWorldTranslation();
		for (let k = 0; k < 3; k++) expect(where[k]).toBeCloseTo(at[k]!, 5);
		// (Whoever sets many of them side by side takes its mesh by this name.)
		const shown = root
			.listNodes()
			.filter((one) => one.getName() === `${part}-shape`);
		expect(shown.length).toBe(part === "load" ? 0 : 1);
		for (const one of shown) {
			expect(one.getParentNode()).toBe(node);
			expect(one.getMesh()).not.toBeNull();
		}
	}
	return nodes;
}

test("three.js finds every part by its name", async () => {
	for (const name of ["forklift", "pallet", "rack"] as const) {
		// (Its pictures it could not open here.)
		const doc = await read(name);
		for (const picture of doc.getRoot().listTextures()) picture.dispose();
		const bytes = await new NodeIO()
			.registerExtensions(ALL_EXTENSIONS)
			.writeBinary(doc);
		const { scene } = await new GLTFLoader().parseAsync(
			new Uint8Array(bytes).buffer,
			"",
		);
		for (const [part, on] of promised[name]) {
			const found = scene.getObjectByName(part)!;
			expect(found).not.toBe(scene);
			expect(found.parent).toBe(on ? scene.getObjectByName(on)! : scene);
		}
	}
});

test("the pallet and its goods are as large as they are said to be, and stand where they turn", async () => {
	const nodes = await nodesOf("pallet");
	const [high, wide, goods] = [0.144, 1.1, { high: 1, wide: 1.05 }];
	const all = getBounds(nodes.get("pallet")!);
	expect(all.min[1]).toBeCloseTo(0, 3);
	expect(all.max[1]).toBeCloseTo(high + goods.high, 2);
	const own = getBounds(nodes.get("goods")!);
	expect(own.min[1]! - high).toBeLessThan(0.006);
	expect(own.min[1]).toBeGreaterThan(high - 0.001);
	for (const k of [0, 2]) {
		expect(all.max[k]! - all.min[k]!).toBeCloseTo(wide, 2);
		expect(own.max[k]! - own.min[k]!).toBeCloseTo(goods.wide, 1);
	}
});

test("a fork gets into the pallet from every side", async () => {
	const corners = cornersOf(shapeOf(await nodesOf("pallet"), "pallet"));
	/** How many of its faces a block reaches into. */
	const into = (low: readonly number[], high: readonly number[]) => {
		let many = 0;
		for (let t = 0; t < corners.length; t += 3) {
			const on = (k: number) => [0, 1, 2].map((i) => corners[t + i]![k]!);
			// (Every face lies along the axes: what holds it is as large as it is.)
			if (
				[0, 1, 2].every(
					(k) =>
						Math.min(...on(k)) < high[k]! - 1e-4 &&
						Math.max(...on(k)) > low[k]! + 1e-4,
				)
			)
				many++;
		}
		return many;
	};
	const [thick, near, far] = [0.035, 0.1, 0.38];
	for (const from of [near, -far])
		for (const along of [0, 2]) {
			const [low, high] = [
				[0, held - thick, 0],
				[0, held, 0],
			];
			[low[along], high[along]] = [-1, 1];
			[low[2 - along], high[2 - along]] = [from, from + far - near];
			expect(into(low, high)).toBe(0);
			// Along z a little higher it would be in the boards that lie on it.
			high[1] = held + 0.01;
			if (along === 2) expect(into(low, high)).toBeGreaterThan(0);
		}
});

/** What a part shows by itself, without those that hang on it. */
const shapeOf = (nodes: ReadonlyMap<string, Node>, part: string) =>
	nodes
		.get(part)!
		.listChildren()
		.find((one) => one.getName() === `${part}-shape`)!;

type Point = readonly [number, number, number];
/** The corners of what a node shows, and of all that goes along with it, three to a face, as the thing stands. */
function cornersOf(node: Node) {
	const corners: Point[] = [];
	node.traverse((one) => {
		const m = one.getWorldMatrix();
		for (const shape of one.getMesh()?.listPrimitives() ?? []) {
			const position = shape.getAttribute("POSITION")!;
			for (const i of shape.getIndices()!.getArray()!) {
				const [x, y, z] = position.getElement(i, []) as unknown as Point;
				const at = (k: number) =>
					m[k]! * x + m[k + 4]! * y + m[k + 8]! * z + m[k + 12]!;
				corners.push([at(0), at(1), at(2)]);
			}
		}
	});
	return corners;
}

test("the forklift is as large as the catalogue has it, and turns where it is said to", async () => {
	const nodes = await nodesOf("forklift");
	/** Within 5 mm. */
	const near = (is: number, said: number) =>
		expect(Math.abs(is - said)).toBeLessThan(0.005);
	const all = getBounds(nodes.get("body")!);
	for (const [k, low, high] of [
		[0, -0.5375, 0.5375],
		[1, 0, 1.98],
		[2, -0.9375, 0.9375 + 0.92],
	] as const) {
		near(all.min[k]!, low);
		near(all.max[k]!, high);
	}
	near(getBounds(nodes.get("mast")!).max[1]!, 1.97);
	const forks = cornersOf(nodes.get("forks")!).filter(
		([, y, z]) => y < 0.06 && z > 1.1,
	);
	const aside = forks.map(([x]) => Math.abs(x));
	near(Math.min(...aside), 0.19);
	near(Math.max(...aside), 0.29);
	near(Math.max(...forks.map(([, y]) => y)), 0.035);
	expect(nodes.get("load")!.listChildren()).toEqual([]);

	const front = 0.5875;
	// It turns about its front axle's middle: nothing behind goes further from there than its tail does.
	const behind = cornersOf(nodes.get("body")!).filter(([, , z]) => z < front);
	near(Math.max(...behind.map(([x, , z]) => Math.hypot(x, z - front))), 1.525);
	// The wheels behind turn right round in their well.
	const steer = nodes.get("steer")!;
	const [, , axle] = steer.getWorldTranslation();
	const wheels = cornersOf(steer);
	near(Math.min(...wheels.map(([, y]) => y)), 0);
	expect(
		Math.max(...wheels.map(([x, , z]) => Math.hypot(x, z - axle))),
	).toBeLessThan(0.272);
});

test("whoever drives the forklift sees past the mast and the posts", async () => {
	const corners = cornersOf((await nodesOf("forklift")).get("body")!);
	// (Over the seat, which stands a little to the left.)
	const eye: Point = [0.042, 1.64, -0.15];
	/** Whether something stands in the way, ahead and `aside` metres to the left for each metre. */
	const hidden = (aside: number) => {
		// Across the way, on the level and upright: where a face covers nought there, one looks at it.
		const seen = corners.map(([x, y, z]) => ({
			u: x - eye[0] - aside * (z - eye[2]),
			v: y - eye[1],
			z: z - eye[2],
		}));
		for (let i = 0; i < seen.length; i += 3) {
			const [a, b, c] = [seen[i]!, seen[i + 1]!, seen[i + 2]!];
			const of = (p: typeof a, q: typeof a) => p.u * q.v - p.v * q.u;
			const [wa, wb, wc] = [of(b, c), of(c, a), of(a, b)];
			const whole = wa + wb + wc;
			if (Math.abs(whole) < 1e-9) continue;
			if ([wa, wb, wc].every((w) => w / whole >= 0))
				if ((wa * a.z + wb * b.z + wc * c.z) / whole > 0) return true;
		}
		return false;
	};
	// Through the mast, and between it and the post on either side.
	for (const aside of [-0.1, 0, 0.1, 0.45, -0.58])
		expect(hidden(aside)).toBe(false);
	// The mast's two halves and the front posts do stand in the way.
	for (const aside of [0.25, -0.33, 0.64, -0.77])
		expect(hidden(aside)).toBe(true);
});

test("what ships of the pallet and the rack covers what was painted, and faces the same way", async () => {
	const [stacked, shelved] = [await nodesOf("pallet"), await nodesOf("rack")];
	for (const [{ position, normal, index, few }, nodes, part] of [
		[wood(), stacked, "pallet"],
		[cartons(), stacked, "goods"],
		[frame(), shelved, "frame"],
		[beam(), shelved, "beam"],
	] as const) {
		// The file is of what is built here, and not of what was built before.
		const corners = cornersOf(shapeOf(nodes, part));
		expect(corners.length).toBe(few.length);
		for (const k of [0, 1, 2] as const) {
			const of = (all: readonly number[]) => [
				Math.min(...all),
				Math.max(...all),
			];
			const built = of(Array.from(few, (i) => position[index[i]! * 3 + k]!));
			for (const [i, at] of of(corners.map((p) => p[k])).entries())
				expect(Math.abs(at - built[i]!)).toBeLessThan(0.0005);
		}
		/** How much of it looks each way, and whether every triangle is turned to where its corners face. */
		const sides = (corners: ArrayLike<number>) => {
			const all = new Map<string, number>();
			for (let i = 0; i < corners.length; i += 3) {
				const [a, b, c] = [0, 1, 2].map((k) =>
					new Vector3().fromArray(position, index[corners[i + k]!]! * 3),
				) as [Vector3, Vector3, Vector3];
				const way = b.sub(a).cross(c.sub(a));
				const facing = new Vector3();
				for (const k of [0, 1, 2])
					facing.add(
						new Vector3().fromArray(normal, index[corners[i + k]!]! * 3),
					);
				expect(way.dot(facing)).toBeGreaterThan(0);
				const area = way.length() / 2;
				const key = way
					.normalize()
					.toArray()
					.map((v) => Math.round(v * 10))
					.join();
				all.set(key, (all.get(key) ?? 0) + area);
			}
			return all;
		};
		const painted = sides(index.map((_, i) => i));
		const shipped = sides(few);
		expect(few.length).toBeLessThanOrEqual(index.length);
		expect([...shipped.keys()].toSorted()).toEqual(
			[...painted.keys()].toSorted(),
		);
		for (const [way, area] of painted)
			expect(shipped.get(way)!).toBeCloseTo(area, 5);
	}
});

test("bays of the rack stand side by side, with the beams where they are reckoned with", async () => {
	const nodes = await nodesOf("rack");
	const [post, shelf] = [nodes.get("frame")!, nodes.get("beam")!].map(
		getBounds,
	) as [ReturnType<typeof getBounds>, ReturnType<typeof getBounds>];
	const [bay, deep, wide, thick] = [1.33, 1.1, 0.08, 0.05];
	// As deep as the pallets; nothing but the plates of the beams, and by no more than 5 mm, stands out from it.
	for (const { min, max } of [post, shelf]) {
		expect(Math.abs(max[2])).toBeLessThan(0.005);
		expect(Math.abs(min[2] + deep)).toBeLessThan(0.005);
	}
	expect(post.min[1]).toBeCloseTo(0, 3);
	// (High enough for the beams of the second shelf, too.)
	expect(post.max[1]).toBeGreaterThan(2 * 1.9 + 0.02);
	// Those of two bays do not run into each other on the post between them, and hide no more of it than it is wide.
	expect(shelf.max[0] - shelf.min[0]).toBeLessThan(bay);
	expect(shelf.max[0] - shelf.min[0]).toBeGreaterThan(bay - 0.01);
	const corners = cornersOf(nodes.get("beam")!);
	const faces = Array.from({ length: corners.length / 3 }, (_, i) =>
		corners.slice(i * 3, i * 3 + 3),
	);
	const span = (of: readonly Point[], k: 0 | 1 | 2) =>
		[Math.min, Math.max].map((most) => most(...of.map((p) => p[k])));
	/** All but the plates, which stand out. */
	const beams = faces.filter((face) =>
		face.every(([, , z]) => z < 0.001 && z > -deep - 0.001),
	);
	for (const before of [true, false]) {
		const own = beams
			.filter((face) => face.every(([, , z]) => z > -deep / 2 === before))
			.flat();
		const [z0, z1] = before ? [-thick, 0] : [-deep, thick - deep];
		const wanted = [
			[(wide - bay) / 2, (bay - wide) / 2],
			[1.9 - 0.12, 1.9],
			[z0, z1],
		] as const;
		for (const k of [0, 1, 2] as const)
			for (const [i, at] of span(own, k).entries())
				expect(Math.abs(at! - wanted[k][i]!)).toBeLessThan(0.002);
	}
	// A pallet of 1.1 m has room between the posts.
	const between = cornersOf(nodes.get("frame")!).filter(([, y]) => y > 0.05);
	const [low, high] = span(between, 0);
	expect(high! - low!).toBeCloseTo(wide, 2);
	expect(low! + bay - high!).toBeGreaterThan(1.1 + 0.1);
});
