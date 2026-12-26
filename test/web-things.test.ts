/** Things as files for a web page (scripts/things/web.ts): how small they are, and that they are still the same. */
import { expect, test } from "bun:test";
import { Box3, Mesh, Vector3 } from "three";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { faultsOfFile } from "../scripts/models/check";
import { thingOf } from "../scripts/things/all";
import { webFileOf } from "../scripts/things/web";
import { type Face, layersOf, sunken } from "../scripts/things/web-layers";
import type { V } from "../src/algorithms/vector";
import type { Thing } from "../src/things/kit/thing";
import { markNames } from "../src/things/kit/marks";
import { logo } from "../src/things/logo";
import { changed } from "./web-file";

/** So many bytes a mark may have on a web page, with a board too, as the user has it (2026-12-26). */
const MOST = 5000;
/** A file is a few bytes longer on another machine, which rounds otherwise. */
const OTHERWISE = 1.01;

/** The skin of three corners at a time, in square metres. */
function skin(at: (i: number) => Vector3, many: number) {
	let sum = 0;
	for (let i = 0; i < many; i += 3) {
		const [a, b, c] = [at(i), at(i + 1), at(i + 2)];
		sum += b.sub(a).cross(c.sub(a)).length() / 2;
	}
	return sum;
}
const skinOf = ({ parts }: Thing) =>
	parts.reduce(
		(sum, { shape: { position, index } }) =>
			sum +
			skin(
				(i) => new Vector3().fromArray(position, index[i]! * 3),
				index.length,
			),
		0,
	);
/** What a page has of a file. Its pictures are left out: there is nothing here that could open them. */
async function opened(bytes: Uint8Array<ArrayBuffer>) {
	const { scene } = await new GLTFLoader()
		.setMeshoptDecoder(MeshoptDecoder)
		.parseAsync(bytes.slice().buffer, "");
	scene.updateMatrixWorld(true);
	let area = 0;
	// (Shapes share their lists of corners: only those that a face has count.)
	const box = new Box3();
	scene.traverse((node) => {
		if (!(node instanceof Mesh)) return;
		const { position } = node.geometry.attributes;
		const index = node.geometry.index!;
		area += skin((i) => {
			const corner = new Vector3()
				.fromBufferAttribute(position!, index.getX(i))
				.applyMatrix4(node.matrixWorld);
			box.expandByPoint(corner);
			return corner;
		}, index.count);
	});
	return { area, size: box.getSize(new Vector3()) };
}

test.each([...markNames])(
	"%s is a file of a few KB, by itself and on a board, and as large and whole as it is made",
	async (mark) => {
		for (const board of ["none", "square", "round"] as const) {
			const made = logo({ mark, board });
			const bytes = await webFileOf("logo", made);
			expect(bytes.length, board).toBeLessThanOrEqual(MOST);
			expect(await faultsOfFile(bytes)).toEqual([]);
			if (made.parts.some(({ washes }) => washes)) continue;
			const { area, size } = await opened(bytes);
			expect(area / skinOf(made)).toBeCloseTo(1, 2);
			for (const [k, long] of made.size.entries())
				expect(size.getComponent(k)).toBeCloseTo(long, 3);
		}
	},
);

test("on a foot as well a mark on a board is whole, and small if it has few curves", async () => {
	for (const mark of markNames) {
		const made = logo({ mark, board: "round", foot: "block" });
		const bytes = await webFileOf("logo", made);
		// (These have more than their curves could spare without a change to their look.)
		const isFull = ["deepseek", "amazon", "instagram"].includes(mark);
		expect(bytes.length, mark).toBeLessThanOrEqual(
			(isFull ? 5600 : MOST) * OTHERWISE,
		);
		expect(await faultsOfFile(bytes)).toEqual([]);
		if (made.parts.some(({ washes }) => washes)) continue;
		expect((await opened(bytes)).area / skinOf(made)).toBeCloseTo(1, 2);
	}
});

test.each([
	["chest", {}],
	["drivingseat", {}],
	["floor", { kind: "kilim" }],
	["floor", { kind: "yoga-mat", lies: "end" }],
	["logo", { mark: "instagram", board: "square" }],
	// (Two parts of one stuff, each with colours of its own; and one whose colours lie flat.)
	["monitor", { lights: "rainbow" }],
	["quantum", { stands: "ceiling", lights: "rainbow" }],
	// (Its two sides are cut into triangles in different ways.)
	["boat", { kind: "sail", paint: "blue" }],
	["window", { kind: "lattice", head: "round", stuff: "black-steel" }],
	["homecomputer", {}],
	["monitor", { kind: "tube" }],
	// (So large that they are to have fewer faces: a picture of thin sheets would sink into itself then.)
	["homecomputer", { kind: "round", shows: "chart" }],
	["bigscreen", { shows: "desk", curve: 0.5, across: 3, rows: 2, inches: 55 }],
	["laptop", {}],
	// (A place at the very edge of a dark row, with dark glass under it: that is no row that sank.)
	["laptop", { kind: "business", inches: 11, ratio: "4:3", shows: "notice" }],
] as const)(
	"%s %o is in its small file as it is made, with its joints, its stuffs and its pictures",
	async (name, asked) => {
		const made = (await thingOf(name))(asked);
		const bytes = await webFileOf(name, made);
		expect(await faultsOfFile(bytes)).toEqual([]);
		expect(await changed(made, bytes)).toEqual([]);
	},
);

test("a file of another look is told from it", async () => {
	const make = await thingOf("mug");
	const bytes = await webFileOf("mug", make());
	for (const other of [
		{ stuff: "enamel" },
		{ high: 0.1 },
		{ ear: "none" },
	] as const)
		expect(
			await changed(make(other), bytes),
			JSON.stringify(other),
		).not.toEqual([]);
});

/** How many steps there are along the longest side of a file. */
function stepsOf(bytes: Uint8Array, long: number) {
	const text = new TextDecoder().decode(bytes);
	return long / Number(/"scale":\[([\d.e-]+),/.exec(text)![1]);
}
test("where one thing lies closely over another there are more steps, if they are needed", async () => {
	const door = await thingOf("door");
	const steps = async (asked: Record<string, unknown>) => {
		const made = door(asked);
		return stepsOf(await webFileOf("door", made), Math.max(...made.size));
	};
	expect(await steps({})).toBeWithin(1000, 1400);
	// (Its grooves are 1.2 mm before it, and that is less than half a step.)
	expect(
		await steps({ kind: "plank", head: "round", wide: 1.73, high: 2.8 }),
	).toBeGreaterThan(2000);
});

test("what sank into something is told from what only ends there, whatever of its colour lies under both", () => {
	const square = (high: number, light: number, wide = 0.1): Face[] => {
		const at = (x: number, y: number): V => [x * wide, y * wide, high];
		const own = { color: [light, light, light, 1], thin: false };
		return [
			{ at: [at(0, 0), at(1, 0), at(1, 1)], ...own },
			{ at: [at(0, 0), at(1, 1), at(0, 1)], ...own },
		];
	};
	const [long, near] = [0.1, 0.003];
	const under = [...square(0.0007, 0), ...square(0, 1)];
	const layers = layersOf([...square(0.001, 1), ...under], long, {
		least: 1e-5,
		near,
	});
	const sunkenAt = (top: Face[]) =>
		sunken(layers, [...top, ...under], long, { least: 1e-6, near });
	expect(sunkenAt(square(0.001, 1))).toBe(0);
	for (const high of [0.0006, 0.0004, 0.0002])
		expect(sunkenAt(square(high, 1)), `${high}`).toBeGreaterThan(0.009);
	expect(sunkenAt([])).toBe(0);
});
