/** What of all that is on a stage keeps the light from the ground, and the sheet that is laid there for it. */
import { expect, test } from "bun:test";
import { join } from "node:path";
import {
	type BufferAttribute,
	Color,
	Matrix4,
	type Mesh,
	Object3D,
	Vector3,
} from "three";
import { bulkOf } from "../scripts/play/acting/bulk";
import { dresser, moved } from "../scripts/play/acting/people";
import { made } from "../scripts/play/made";
import { readModel } from "../scripts/people/model";
import type { Bulk } from "../src/player";
import { createBaby } from "../src/props/baby";
import { createGiantPeach } from "../src/props/giant-peach";
import { drawnBy } from "../src/props/made-drawn";
import { createContact, type Ground, type Top } from "../src/stages/contact";
import { sunned } from "../src/stages/shade-glsl";
import {
	asked,
	both,
	placed,
	player,
	type Player,
	soleOf,
} from "./acting.fixture";

const people = join(import.meta.dir, "../scripts/people/people.bin");
const { rig } = dresser(readModel(await Bun.file(people).bytes()));

const flat: Ground = { groundAt: () => 0, waterAt: () => -Infinity };
const shoe = (y = 0): Bulk => ({
	from: [0, 0.05 + y, 0],
	to: [0, 0.05 + y, 0.2],
	round: 0.05,
});
/** The corners of the sheets that are laid for some bulks, and how much of each is seen. */
function laid(ground: Ground, ...bulks: Bulk[]) {
	const into = new Object3D();
	const contact = createContact(into, ground);
	contact.lay(bulks);
	const { geometry } = into.children[0] as Mesh;
	const used = new Set(
		Array.from(geometry.index?.array ?? []).slice(0, geometry.drawRange.count),
	);
	const read = (name: string, i: number, k = 0) =>
		(geometry.getAttribute(name) as BufferAttribute).getComponent(i, k);
	const corners = [...used].map((i) => ({
		at: [0, 1, 2].map((k) => read("position", i, k)) as [
			number,
			number,
			number,
		],
		much: read("aMuch", i),
	}));
	contact.dispose();
	expect(into.children).toEqual([]);
	return corners;
}
const most = (corners: ReturnType<typeof laid>) =>
	Math.max(0, ...corners.map(({ much }) => much));

test("the sheet lies on the ground as it slopes, and goes on past the shoe on all sides", () => {
	const groundAt = (x: number, z: number) => 0.2 * x - 0.1 * z;
	const corners = laid({ ...flat, groundAt }, shoe());
	expect(corners).toHaveLength(81);
	for (const { at, much } of corners) {
		expect(at[1]).toBeCloseTo(groundAt(at[0], at[2]), 5);
		expect(much).toBe(1);
	}
	for (const [k, from, to] of [
		[0, 0, 0],
		[2, 0, 0.2],
	] as const) {
		const all = corners.map(({ at }) => at[k]!);
		expect(Math.min(...all)).toBeWithin(from - 0.6, from - 0.2);
		expect(Math.max(...all)).toBeWithin(to + 0.2, to + 0.6);
	}
});

test("a foot that is lifted loses it, the higher the more", () => {
	const seen = [0, 0.05, 0.08, 0.11, 0.15, 0.17].map((y) =>
		most(laid(flat, shoe(y))),
	);
	expect(seen[0]).toBe(1);
	expect(seen).toEqual(seen.toSorted((a, b) => b - a));
	expect(seen[4]).toBeLessThan(0.05);
	expect(seen[5]).toBe(0);
});

test("under water there is none, and out of it there is", () => {
	expect(most(laid({ ...flat, waterAt: () => 0.1 }, shoe(-0.05)))).toBe(0);
	expect(most(laid({ ...flat, waterAt: () => -0.1 }, shoe()))).toBe(1);
	// At the edge only what is dry has it.
	const bank: Ground = {
		groundAt: (_, z) => 0.5 * (0.1 - z),
		waterAt: () => 0,
	};
	const corners = laid(bank, shoe());
	expect(corners.some(({ much }) => much === 0)).toBe(true);
	for (const { at, much } of corners)
		if (much > 0) expect(at[1]).toBeGreaterThan(-0.03);
});

test("what lies on a table darkens the table, and what stands by it the floor", () => {
	const table: Top = { high: 0.7, left: -1, right: 1, back: -0.4, front: 0.4 };
	const on = { ...flat, tops: [table] };
	const heights = (corners: ReturnType<typeof laid>) => [
		...new Set(corners.map(({ at }) => at[1])),
	];
	expect(heights(laid(on, shoe(0.7)))).toEqual([Math.fround(0.7)]);
	expect(heights(laid(on, shoe()))).toEqual([0]);
	const beside: Bulk = { from: [0, 0.75, 1], to: [0, 0.75, 1], round: 0.05 };
	expect(laid(on, beside)).toEqual([]);
});

test("nobody there, and nothing is laid; a crowd, and all of it is", () => {
	expect(laid(flat)).toEqual([]);
	const crowd = Array.from({ length: 40 }, (_, i): Bulk => {
		const at = [i, 0.05, 0] as const;
		return { from: at, to: at, round: 0.05 };
	});
	expect(laid(flat, ...crowd)).toHaveLength(40 * 81);
});

/** The lowest that a bulk comes. */
const lowest = (bulks: readonly Bulk[]) =>
	Math.min(
		...bulks.map(({ from, to, round }) => Math.min(from[1], to[1]) - round),
	);

test("things are as low as they lie", () => {
	const peach = createGiantPeach();
	const baby = createBaby();
	expect(lowest(peach.bulks(0))).toBeCloseTo(-peach.lies, 5);
	expect(peach.bulks(0)).toHaveLength(1);
	const halves = peach.bulks(1);
	expect(halves).toHaveLength(2);
	expect(halves[0]!.from[0]).toBeCloseTo(-halves[1]!.from[0], 5);
	expect(Math.abs(halves[0]!.from[0])).toBeGreaterThan(0.1);
	expect(lowest(halves)).toBeWithin(-peach.lies - 0.02, -peach.lies + 0.05);
	expect(lowest(baby.bulks(0))).toBeCloseTo(-baby.lies, 5);
	for (const [name, { make }] of Object.entries(made)) {
		const it = drawnBy(make)();
		// (What lies flat on the floor casts no shade of its own on it.)
		if (name === "rug") expect(it.bulks(0)).toEqual([]);
		else
			expect([name, lowest(it.bulks(0)) + it.lies]).toEqual([
				name,
				expect.closeTo(0, 4),
			]);
		it.dispose();
	}
	peach.dispose();
	baby.dispose();
});

/** The bones of somebody as they stand at a second, and what is known by them. */
function bodied({ dressed, at }: Player, second: number) {
	const group = new Object3D();
	const { stance, root } = at(second);
	const { joints } = dressed.made;
	moved(rig, joints, stance).forEach((bone, j) => {
		const one = new Object3D();
		one.name = rig.names[j]!;
		one.matrixWorld
			.copy(root)
			.multiply(bone)
			.multiply(
				new Matrix4().makeTranslation(
					...(joints.subarray(j * 3, j * 3 + 3) as never as [
						number,
						number,
						number,
					]),
				),
			);
		group.add(one);
	});
	return bulkOf(group, rig, dressed, new Color(0.5, 0.25, 0.1));
}

test("shoes are where the soles are, and the head round the face, however somebody goes", () => {
	for (const who of [asked[11]!, asked[20]!, asked[21]!]) {
		const one = player(who);
		for (let second = 0; second < one.table.seconds; second += 1.7) {
			const { bulks, head } = bodied(one, second);
			const shoes = bulks().filter(({ round }) => round === 0.05);
			both.forEach((side, k) => {
				const sole = placed(one, one.at(second)).shape(soleOf(one, side));
				const low = Math.min(...sole.filter((_, i) => i % 3 === 1));
				expect(lowest([shoes[k]!])).toBeWithin(low - 0.03, low + 0.03);
			});
			const { at, round, skin } = head();
			expect(skin).toBeCloseTo(0.566, 3);
			const eye = placed(one, one.at(second)).joint("left_eye");
			expect(eye.distanceTo(new Vector3(...at))).toBeWithin(0.03, round);
			expect(round).toBeWithin(0.09, 0.17);
			expect(at.every(Number.isFinite)).toBe(true);
			// All of the body is over the ground too: wide, and seen as long as they stand there.
			const [body, ...more] = bulks().filter(({ high }) => high);
			expect(more).toEqual([]);
			expect(body!.round).toBeGreaterThan(0.15);
			const ground = lowest(shoes);
			expect(
				most(laid({ ...flat, groundAt: () => ground }, body!)),
			).toBeGreaterThan(0.6);
		}
	}
});

test("three.js's lamp of the sun still goes by how a face has it", () => {
	const all = sunned("before\n#include <lights_fragment_begin>\nafter");
	expect(all.match(/directLight\.direction = stageSun\(/g)).toHaveLength(1);
	expect(all.indexOf("stageSun(")).toBeLessThan(
		all.indexOf(
			"RE_Direct( directLight",
			all.indexOf("directionalLights[ i ]"),
		),
	);
});
