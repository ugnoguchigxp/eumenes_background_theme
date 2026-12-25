import { expect, test } from "bun:test";
import {
	BoxGeometry,
	type IUniform,
	Mesh,
	MeshBasicMaterial,
	Scene,
	type WebGLRenderer,
} from "three";
import type { Atmosphere } from "../src/parts/climate/atmosphere";
import { createActors } from "../src/stages/actors";
import { shadowMap } from "../src/stages/open-light";
import { plantsOf, rocksOf, treesOf } from "../src/stages/river-bank/growing";
import {
	gridOf,
	landAt,
	lines,
	onStone,
	standing,
	WATER,
} from "../src/stages/river-bank/land";
import { riverBank } from "../src/stages/river-bank/plan";

const { marks, ways, streams, shots, opening } = riverBank;
type At = readonly [number, number];
const apart = ([a, b]: At, [c, d]: At) => Math.hypot(a - c, b - d);
const groundAt = standing(gridOf());
/** Places along a line, `step` metres apart. */
function* along(line: readonly At[], step: number): Generator<At> {
	for (let i = 1; i < line.length; i++) {
		const [from, to] = [line[i - 1]!, line[i]!];
		const long = apart(from, to);
		for (let s = 0; s < long; s += step)
			yield [
				from[0] + ((to[0] - from[0]) * s) / long,
				from[1] + ((to[1] - from[1]) * s) / long,
			];
	}
	yield line.at(-1)!;
}
/** In degrees, the way it goes up from one place to the other. */
const steep = (from: At, to: At) =>
	(Math.atan2(Math.abs(groundAt(...to) - groundAt(...from)), apart(from, to)) *
		180) /
	Math.PI;

test("the plan names only marks and shots that there are, and a thing on a spot is within reach", () => {
	for (const { between } of ways)
		for (const name of between) expect(marks).toHaveProperty(name);
	for (const { from, to } of Object.values(streams))
		for (const name of [from, to]) expect(marks[name]?.afloat).toBe(true);
	expect(shots).toHaveProperty(opening);
	for (const { at, spot } of Object.values(marks))
		expect(apart(at, spot)).toBeWithin(0.499, 0.651);
});

test("what the river brings takes five to seven seconds, over water deep enough for it", () => {
	const { from, to, by = [], speed } = streams["river-flow"]!;
	const line = [marks[from]!.spot, ...by, marks[to]!.spot];
	let long = 0;
	for (let i = 1; i < line.length; i++) long += apart(line[i - 1]!, line[i]!);
	expect(long / speed).toBeWithin(5, 7);
	for (const at of along(line, 0.1))
		expect(WATER - groundAt(...at)).toBeGreaterThan(0.15);
	const rocks = rocksOf(12, groundAt);
	for (const at of along(line, 0.1))
		for (const { at: rock, width } of rocks)
			expect(apart(at, [rock[0], rock[2]]) - width / 2).toBeGreaterThan(0.1);
});

test("one can walk along every way: no high step, nowhere steep, no stone on it", () => {
	const rocks = rocksOf(12, groundAt);
	for (const line of lines) {
		const places = [...along(line, 0.05)];
		places.forEach((at, i) => {
			const next = places[i + 1];
			if (next)
				expect(Math.abs(groundAt(...next) - groundAt(...at))).toBeLessThan(
					0.08,
				);
			// (A stride; and beside it, where the other foot goes.)
			const on = places[i + 10];
			if (on) expect(steep(at, on)).toBeLessThan(35);
			for (const side of [-0.15, 0.15])
				expect(
					Math.abs(groundAt(at[0] + side, at[1]) - groundAt(...at)),
				).toBeLessThan(0.15);
			for (const { at: rock, width } of rocks)
				expect(apart(at, [rock[0], rock[2]]) - width / 2).toBeGreaterThan(0.2);
		});
	}
});

test("the marks on land are dry, the shallows ankle-deep, and the washing place is on its stone by the water", () => {
	for (const name of ["bank", "washing-place"])
		expect(groundAt(...marks[name]!.at)).toBeGreaterThan(WATER + 0.05);
	expect(WATER - groundAt(...marks.shallows!.at)).toBeWithin(0.05, 0.15);
	const { at, spot } = marks["washing-place"]!;
	for (const [x, z] of [at, spot]) expect(onStone(x, z).off).toBeLessThan(0.95);
	// (Both feet stand on it, not on its rim.)
	for (const side of [-0.2, 0.2])
		expect(
			Math.abs(groundAt(at[0] + side, at[1]) - groundAt(...at)),
		).toBeLessThan(0.02);
	expect(groundAt(spot[0], spot[1] + 0.6)).toBeLessThan(WATER);
});

test("the ground that is told is the one that is drawn, to a centimetre of the land itself about the marks", () => {
	for (const { at } of Object.values(marks))
		for (const [dx, dz] of [
			[0, 0],
			[0.31, 0.17],
			[-0.23, 0.29],
		] as const) {
			const [x, z] = [at[0] + dx, at[1] + dz];
			if (onStone(x, z).off < 1.05) continue;
			expect(Math.abs(groundAt(x, z) - landAt(x, z))).toBeLessThan(0.01);
		}
	// The grid goes over into the land beyond it.
	expect(groundAt(300, -200)).toBe(landAt(300, -200));
});

test("the same seed grows the same bank, another another", () => {
	const all = (seed: number) => {
		const rocks = rocksOf(seed, groundAt);
		return JSON.stringify([
			treesOf(seed, groundAt),
			rocks,
			[...plantsOf(seed, groundAt, rocks)],
		]);
	};
	const first = all(12);
	expect(all(12)).toBe(first);
	expect(all(13)).not.toBe(first);
});

test("no tree stands in the water, on the path, or before the shots", () => {
	for (const { x, z, y } of treesOf(12, groundAt)) {
		expect(landAt(x, z)).toBeGreaterThan(WATER);
		expect(y).toBeGreaterThan(WATER - 0.1);
		for (const { eye, to } of Object.values(shots))
			for (const at of along(
				[
					[eye[0], eye[2]],
					[to[0], to[2]],
				],
				0.5,
			))
				expect(apart(at, [x, z])).toBeGreaterThan(3);
		for (const line of lines)
			for (const at of along(line, 0.5))
				expect(apart(at, [x, z])).toBeGreaterThan(1.2);
	}
});

test("whoever has gone is no longer known to the light, and whoever is there is given back as they came", () => {
	const shared = new Proxy({} as Record<string, IUniform>, {
		get: () => ({ value: { x: 0, y: 1, z: 0 } }),
	});
	const actors = createActors(
		{ shadowMap: {} } as WebGLRenderer,
		new Scene(),
		new Scene(),
		shared,
		{ cast: true, shaded: true, lines: true },
		{
			name: "river-bank",
			shadow: shadowMap,
			beyond: 2.2,
			floor: [0.4, 0.4, 0.3],
		},
		{ groundAt: () => 0, waterAt: () => -1 },
	);
	const day = {
		sunStrength: 1,
		sunColour: [1, 1, 1],
		skyAmbient: [0.4, 0.5, 0.6],
	} as unknown as Atmosphere;
	const [gone, stays] = [0, 1].map(
		() => new Mesh(new BoxGeometry(), new MeshBasicMaterial()),
	) as [
		Mesh<BoxGeometry, MeshBasicMaterial>,
		Mesh<BoxGeometry, MeshBasicMaterial>,
	];
	const { onBeforeCompile } = gone.material;
	const lit = ({ material }: typeof gone) =>
		material.onBeforeCompile !== onBeforeCompile;
	actors.group.add(gone, stays);
	actors.update(day);
	expect([gone, stays].map(lit)).toEqual([true, true]);
	gone.removeFromParent();
	gone.material.dispose();
	expect([gone, stays].map(lit)).toEqual([false, true]);
	let released = 0;
	gone.material.addEventListener("dispose", () => released++);
	stays.material.addEventListener("dispose", () => released++);
	actors.dispose();
	// (Only the one that was still there is let go of with the stage.)
	expect([[gone, stays].map(lit), released]).toEqual([[false, false], 1]);
});
