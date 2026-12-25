/** The kitchen of today: where one stands, walks and puts things down, held against all that is drawn there. */
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { made } from "../scripts/play/made";
import { heldFiles } from "../src/parts/household/held-files";
import { kitchenFiles } from "../src/parts/household/kitchen-files";
import { readThing } from "../src/parts/household/read";
import { routeOf, walked } from "../src/play/ways";
import { heldOf } from "../src/props/made";
import { pilesOf } from "../src/stages/kitchen/build";
import { fileNames, ROOM, solids } from "../src/stages/kitchen/layout";
import { kitchen } from "../src/stages/kitchen/plan";
import { body } from "./play.fixture";

const { marks, places, fixtures, reach } = kitchen;
type At = readonly [number, number];
const apart = ([a, b]: At, [c, d]: At) => Math.hypot(a - c, b - d);
const names = Object.keys(marks);

const files: Readonly<Record<string, URL>> = { ...kitchenFiles, ...heldFiles };
const things = Object.fromEntries(
	await Promise.all(
		fileNames.map(
			async (name) =>
				[
					name,
					await readThing(new Uint8Array(readFileSync(files[name]!)).buffer),
				] as const,
		),
	),
) as Parameters<typeof pilesOf>[0];
const piles = pilesOf(things, 12);
const surfaces = [piles.walls, piles.things].map((pile) => pile.heap());
/** How high it is there, looked down on from so far over `top`. */
function heightAt([x, z]: At, top: number, over = 0.5) {
	let most = Number.NaN;
	for (const { position: p, index } of surfaces)
		for (let i = 0; i < index.length; i += 3) {
			const [a, b, c] = [index[i]! * 3, index[i + 1]! * 3, index[i + 2]! * 3];
			const [ax, bx, cx] = [p[a]! - x, p[b]! - x, p[c]! - x];
			if ((ax > 0 && bx > 0 && cx > 0) || (ax < 0 && bx < 0 && cx < 0))
				continue;
			const [az, bz, cz] = [p[a + 2]! - z, p[b + 2]! - z, p[c + 2]! - z];
			// How much of each corner there is in the place, if it is in the triangle at all.
			const [u, v, w] = [
				bx * cz - cx * bz,
				cx * az - ax * cz,
				ax * bz - bx * az,
			];
			if (Math.min(u, v, w) < 0 && Math.max(u, v, w) > 0) continue;
			const all = u + v + w;
			if (!all) continue;
			const y = (u * p[a + 1]! + v * p[b + 1]! + w * p[c + 1]!) / all;
			if (y <= top + over && !(y <= most)) most = y;
		}
	return most;
}

/** Metres from a place to the nearest of what stands on the floor. */
const clear = ([x, z]: At) =>
	Math.min(
		x - ROOM.left,
		ROOM.right - x,
		...solids
			.filter(({ low }) => low[1] < 1.6)
			.map(({ low, high }) =>
				Math.hypot(
					Math.max(low[0] - x, 0, x - high[0]),
					Math.max(low[2] - z, 0, z - high[2]),
				),
			),
	);

test("nobody stands or walks in the furniture", () => {
	for (const { at } of Object.values(marks))
		expect(clear(at)).toBeGreaterThanOrEqual(0.24);
	for (const from of names)
		for (const to of names) {
			if (from === to) continue;
			for (const { at } of walked(
				routeOf(kitchen, from, to)!.line,
				0,
				0,
				0,
				body,
			)) {
				const nearEnd = [from, to].some(
					(end) => apart(at, marks[end]!.at) < 0.35,
				);
				expect([from, to, clear(at) > (nearEnd ? 0.2 : 0.26)]).toEqual([
					from,
					to,
					true,
				]);
			}
		}
	expect(reach).toEqual([["dining", "dining-beside"]]);
});

test("whatever is put down high lies on something at just that height", () => {
	const spots = [
		...Object.entries(marks).flatMap(([name, { spot, high }]) =>
			high === undefined ? [] : [[name, spot, high] as const],
		),
		...Object.entries(places ?? {}).map(
			([name, { at, high }]) => [name, at, high!] as const,
		),
	];
	expect(spots.map(([name]) => name)).toEqual([
		"sink",
		"cooker",
		"dining",
		"dining-beside",
		"dining-end",
		"counter-left",
		"counter-right",
		"table-middle",
		"table-corner",
	]);
	for (const [name, [x, z], high] of spots) {
		// (The bars of the stove are the hob's own, which is no part of the room.)
		if (name === "cooker") {
			expect(high).toBeCloseTo(fixtures!.fire!.high! + 0.07, 5);
			continue;
		}
		const round = Array.from({ length: 96 }, (_, k) => {
			const [turn, out] = [(k / 96) * Math.PI * 2, 0.02 + 0.04 * (k % 3)];
			return heightAt(
				[x + Math.cos(turn) * out, z + Math.sin(turn) * out],
				high,
			);
		});
		const on = round.filter((y) => Math.abs(y - high) < 0.004).length;
		// (Over the sink it lies on bars, with gaps between them.)
		expect([name, on >= (name === "sink" ? 8 : 96)]).toEqual([name, true]);
		expect([name, Math.max(...round) < high + 0.004]).toEqual([name, true]);
	}
});

test("what is built in stands on what is there, and at a wall that it hangs on", () => {
	const { tap, fire, icebox, light } = fixtures!;
	// (As high as they are there is nothing over them either: no window sill is in the tap's way.)
	for (const [{ at, high, prop }, round] of [
		[tap!, 0.03],
		[fire!, 0.2],
	] as const)
		for (const [dx, dz] of [
			[0, 0],
			[round, 0],
			[-round, 0],
			[0, round],
			[0, -round],
		] as const)
			expect(
				Math.abs(
					heightAt([at[0] + dx, at[1] + dz], high!, topOf(prop)) - high!,
				),
			).toBeLessThan(0.004);
	expect(heightAt(icebox!.at, 0)).toBeCloseTo(0, 3);
	expect(light!.at[0]).toBe(ROOM.left);
});

/** How high a thing is. */
const topOf = (name: string) => heldOf(made[name]!.make, {}).size[1];
/** How far a thing reaches at most from its middle, over the ground. */
const wideOf = (name: string) => {
	const [x, , z] = heldOf(made[name]!.make, {}).size;
	return Math.min(x, z) / 2;
};
test("beside a thing that lies on the table there is room for the next", () => {
	const spots = [
		...["dining", "dining-beside", "dining-end"].map((it) => marks[it]!.spot),
		...["table-middle", "table-corner"].map((it) => places![it]!.at),
	];
	const kitchenware = [
		"kettle",
		"mug",
		"plate",
		"bread",
		"apple",
		"milk",
		"coffee-tin",
		"spoon",
		"dish-towel",
	];
	const widest = Math.max(...kitchenware.map(wideOf));
	for (const [i, a] of spots.entries())
		for (const b of spots.slice(i + 1))
			expect(apart(a, b)).toBeGreaterThan(2 * widest);
});

test("a kitchen is the same for the same seed, and its wood another for another", () => {
	const wood = (seed: number) => pilesOf(things, seed).things.heap().on;
	expect(wood(12)).toEqual(wood(12));
	expect(wood(13)).not.toEqual(wood(12));
});
