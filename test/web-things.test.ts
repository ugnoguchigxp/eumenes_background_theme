/** Things as files for a web page (scripts/things/web.ts): how small they are, and that they are still the same. */
import { expect, test } from "bun:test";
import { Box3, Mesh, Vector3 } from "three";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { faultsOfFile } from "../scripts/models/check";
import { thingOf } from "../scripts/things/all";
import { webFileOf } from "../scripts/things/web";
import { floor } from "../src/things/floor";
import type { Thing } from "../src/things/kit/thing";
import { markNames } from "../src/things/kit/marks";
import { logo } from "../src/things/logo";
import { toldOfFile, toldOfThing } from "./web-file";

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

test.each(["chest", "drivingseat"] as const)(
	"%s has its joints there, and what moves hangs on them",
	async (name) => {
		const made = (await thingOf(name))();
		const { joints, ...file } = await toldOfFile(await webFileOf(name, made));
		const own = toldOfThing(made);
		expect(joints.map(({ name, turns }) => name + turns)).toEqual(
			own.joints.map(({ name, turns }) => name + turns),
		);
		for (const [i, { at }] of joints.entries())
			for (const [k, v] of at.entries())
				expect(v).toBeCloseTo(own.joints[i]!.at[k]!, 2);
		// (What hung on another joint would be somewhere else.)
		for (const [k, v] of file.box.entries())
			expect(v).toBeCloseTo(own.box[k]!, 2);
	},
);

test("a carpet has its pattern there, and all of its fringe", async () => {
	const made = floor({ kind: "kilim" });
	const bytes = await webFileOf("floor", made);
	expect(new TextDecoder().decode(bytes)).toContain("image/webp");
	expect((await toldOfFile(bytes)).area / toldOfThing(made).area).toBeCloseTo(
		1,
		1,
	);
});
