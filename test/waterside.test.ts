import { expect, test } from "bun:test";
import { type BoatName, boatNames, boats } from "../src/algorithms/boat";
import {
	bridge,
	type BridgeName,
	bridgeNames,
	bridgeStyles,
	deckOf,
	opens,
	roomUnder,
} from "../src/algorithms/bridge";
import {
	type Layout,
	landOf,
	layouts,
	planned,
	standsAt,
} from "../src/algorithms/grounds";
import { snowOn } from "../src/algorithms/snow";
import type { Mesh } from "../src/algorithms/mesh";
import { heldOf, onStage, risesOf } from "../src/props/made";
import { boat } from "../src/things/boat";

/** Metres from the ends of a bridge down to the water of the river, and to its bed. */
const [WATER, BED] = [1.15, 2.3] as const;
const spans = [4, 5.5, 7] as const;
const rounds = [0, 0.5, 1] as const;
const each = (own: readonly BridgeName[]) =>
	own.flatMap((style) =>
		spans.flatMap((span) =>
			rounds.map((round) => ({
				name: `${style} over ${span}, ${round} round`,
				style,
				deck: deckOf(style, span, round),
				made: bridge({ style, span, round, water: WATER, bed: BED }, 5),
			})),
		),
	);
const all = each(bridgeNames);
type Shape = { position: ArrayLike<number>; index: ArrayLike<number> };
/** Its triangles that reach into where a ship goes, `half` to either side and over the water, each with as many points on it as show what it is in the way of. */
function* inWay(
	{ position, index }: Shape,
	half: number,
	top: number,
	put: (x: number, y: number) => readonly [number, number] = (x, y) => [x, y],
): Generator<readonly [x: number, y: number]> {
	const into = ([x, y]: readonly [number, number]) =>
		Math.abs(x) < half && y > -WATER && y < top;
	for (let i = 0; i < index.length; i += 3) {
		const [a, b, c] = [0, 1, 2].map((k) => {
			const at = index[i + k]! * 3;
			return put(position[at]!, position[at + 1]!);
		}) as unknown as [At, At, At];
		const ends = (k: 0 | 1): At => [
			Math.min(a[k], b[k], c[k]),
			Math.max(a[k], b[k], c[k]),
		];
		const [[left, right], [low, high]] = [ends(0), ends(1)];
		if (left >= half || right <= -half || high <= -WATER || low >= top)
			continue;
		const n = Math.max(1, Math.ceil(Math.max(right - left, high - low) / 0.12));
		for (let p = 0; p <= n; p++)
			for (let q = 0; q <= n - p; q++) {
				const at = [0, 1].map(
					(k) => a[k]! + ((b[k]! - a[k]!) * p + (c[k]! - a[k]!) * q) / n,
				) as [number, number];
				if (into(at)) yield at;
			}
	}
}
type At = readonly [number, number];

test("one walks over any bridge: no step is higher than one goes up without looking, and it begins at the ground", () => {
	for (const { name, deck } of all) {
		expect([name, deck.at(deck.long) < 0.16]).toEqual([name, true]);
		for (let x = -deck.long; x < deck.long; x += 0.05)
			expect(Math.abs(deck.at(x + 0.05) - deck.at(x))).toBeLessThan(0.125);
	}
});

test("bridges are whole: each corner is somewhere, and each triangle is of corners there are", () => {
	for (const { made } of all)
		for (const { position, normal, index } of [
			made.shape,
			...made.moves.map(({ shape }) => shape),
		]) {
			expect(position.every(Number.isFinite)).toBe(true);
			expect(normal.length).toBe(position.length);
			expect(Math.max(...index)).toBeLessThan(position.length / 3);
		}
});

test("what is said to go under a bridge does, and under one that is open whatever is higher too", () => {
	const wrong: string[] = [];
	for (const { name, style, deck, made } of all) {
		const half = 0.95;
		const free = roomUnder(style, deck, WATER, half);
		expect([name, free > 0.45]).toEqual([name, true]);
		const blocked = (...asked: Parameters<typeof inWay>) =>
			!inWay(...asked).next().done;
		const shapes = [made.shape, ...made.moves.map(({ shape }) => shape)];
		if (shapes.some((shape) => blocked(shape, half, free - WATER)))
			wrong.push(`${name} is lower than ${free}`);
		if (!made.moves.length) continue;
		if (blocked(made.shape, half, 6)) wrong.push(`${name} stays in the way`);
		for (const { shape, at, most, hangs } of made.moves) {
			// (What hangs goes where the arm does that it hangs from.)
			if (hangs) continue;
			const [c, s] = [Math.cos(most), Math.sin(most)];
			// (The mast of a ship is in its middle: beside that it is not as high.)
			const open = blocked(shape, 0.35, 4.2, (x, y) => {
				const [dx, dy] = [x - at[0], y - at[1]];
				return [at[0] + c * dx - s * dy, at[1] + s * dx + c * dy];
			});
			if (open) wrong.push(`${name} is in the way when it is open`);
		}
	}
	expect(wrong).toEqual([]);
});

test("those that open for ships are the ones that have pieces which move", () => {
	for (const { style, made } of all)
		expect(made.moves.length > 0).toBe(opens(style));
	expect(bridgeNames.filter(opens).length).toBeGreaterThan(1);
	expect(Object.keys(bridgeStyles)).toEqual([...bridgeNames]);
});

test("a boat floats as deep as it is built to, and one without a mast goes under a bridge that is a little round", () => {
	for (const kind of boatNames) {
		const held = heldOf(onStage(boat), { kind });
		const { high, draught, wide }: (typeof boats)[BoatName] = boats[kind];
		const up = risesOf(held);
		expect(up).toBeWithin(high - 0.05, high + 0.01);
		expect(held.thing.size[1]).toBeCloseTo(up + draught, 6);
		expect(wide).toBeLessThanOrEqual(1.9);
	}
	const free = roomUnder("stone", deckOf("stone", 6, 0.6), WATER, 0.95);
	const under = boatNames.filter((it) => boats[it].high < free);
	expect(under).toContain("rowing");
	expect(under).not.toContain("sail");
});

test("whatever way the river goes, a boat has water under it all along its streams", () => {
	const { streams = {}, berths = {}, water }: Layout = layouts.river;
	for (const winding of [0, 0.5, 1])
		for (const wide of [water!.least, water!.most])
			for (const bank of ["wall", "stones", "grass", "reeds", "piles"]) {
				const plan = planned("river", { winding, water: wide, bank }, 4);
				const land = landOf(plan);
				for (const { from, to } of Object.values(streams)) {
					const [a, b] = [berths[from]!.spot, berths[to]!.spot];
					for (let t = 0; t <= 1; t += 0.01)
						for (const [aside, deep] of [
							[-0.8, 0.3],
							[0, 0.5],
							[0.8, 0.3],
						] as const) {
							const [x, z] = [
								a[0] + (b[0] - a[0]) * t + aside,
								a[1] + (b[1] - a[1]) * t,
							];
							expect(land.at(x, z)).toBeLessThan(land.water! - deep);
						}
				}
			}
});

test("boats lie in the water, beside each other and out of the way of those that go by", () => {
	const { lane = 0 }: Partial<NonNullable<Layout["water"]>> = (
		layouts.river as Layout
	).water!;
	for (const name of ["river", "pond"] as const)
		for (const kind of boatNames)
			for (let seed = 0; seed < 6; seed++) {
				const plan = planned(
					name,
					{ boats: 4, boat: kind, bridge: "stone" },
					seed,
				);
				const land = landOf(plan);
				const own = boats[kind];
				for (const { x, z, turn } of plan.boats) {
					for (const t of [-0.4, 0, 0.4]) {
						const [px, pz] = [
							x + Math.sin(turn) * own.long * t,
							z + Math.cos(turn) * own.long * t,
						];
						expect(land.at(px, pz)).toBeLessThan(land.water!);
						if (name === "river")
							expect(Math.abs(px)).toBeGreaterThan(lane - 0.05);
					}
				}
				// No part of one is in another.
				for (const one of plan.boats)
					for (const other of plan.boats) {
						if (one === other) continue;
						const [c, s] = [Math.cos(one.turn), Math.sin(one.turn)];
						for (let t = -0.5; t <= 0.5; t += 0.05) {
							const x = other.x + Math.sin(other.turn) * own.long * t - one.x;
							const z = other.z + Math.cos(other.turn) * own.long * t - one.z;
							expect(
								Math.abs(x * s + z * c) > own.long / 2 ||
									Math.abs(x * c - z * s) > own.wide,
							).toBe(true);
						}
					}
			}
});

test("no lamp stands where the arms of a bridge that is drawn up go", () => {
	let there = 0;
	for (const name of ["river", "pond"] as const)
		for (const water of [4, 5.5, 7]) {
			const values = { water, bridge: "dutch", bridgeLamps: 4 };
			const { asked, x: middle, lamps } = planned(name, values, 2).bridge!;
			const { shape, moves } = bridge(asked, 1);
			// (Level, as it is while the bridge is shut, such an arm reaches back the furthest.)
			const reach = [shape, ...moves.map((it) => it.shape)].flatMap(
				({ position }) =>
					Array.from({ length: position.length / 3 }, (_, i) =>
						position[i * 3 + 1]! > 1.2 ? position[i * 3]! : -Infinity,
					),
			);
			const furthest = reach.reduce((most, it) => Math.max(most, it));
			expect(furthest).toBeGreaterThan(asked.span / 2 + 2);
			for (const { x } of lamps)
				if (x > middle) {
					there++;
					expect(x - middle).toBeGreaterThan(furthest + 0.2);
				}
		}
	expect(there).toBeGreaterThan(0);
});

test("one stands dry on a bridge and on a jetty, over water", () => {
	const river = planned("river", { bridge: "chinese", arch: 1 }, 3);
	const pond = planned("pond", {}, 3);
	const [bridged, boards] = [landOf(river), landOf(pond)];
	const mid = (layouts.river as Layout).marks["mid-bridge"]!.at;
	const jetty = (layouts.pond as Layout).marks.jetty!.at;
	expect(standsAt(river)(...mid)).toBeGreaterThan(0.8);
	expect(bridged.at(...mid)).toBeLessThan(bridged.water!);
	expect(bridged.stands(...mid)).toBeCloseTo(standsAt(river)(...mid), 6);
	expect(boards.at(...jetty)).toBeLessThan(boards.water!);
	expect(boards.stands(...jetty)).toBeGreaterThan(boards.water! + 0.3);
});

/** A block of these sizes on the ground, whose faces go round as seen from outside. */
function block(wide: number, high: number, deep: number) {
	const position = [0, 1].flatMap((y) =>
		[
			[-1, -1],
			[1, -1],
			[1, 1],
			[-1, 1],
		].flatMap(([x, z]) => [(x! * wide) / 2, y * high, (z! * deep) / 2]),
	);
	const top = [4, 7, 6, 4, 6, 5];
	const side = (a: number, b: number) => [a, a + 4, b + 4, a, b + 4, b];
	return {
		position,
		index: [...top, ...side(0, 1), ...side(1, 2), ...side(2, 3), ...side(3, 0)],
	};
}
/** How far each of its corners is raised. */
const lift = ({ extra: { lift } }: Mesh) =>
	Array.from({ length: lift!.data.length / 3 }, (_, i) =>
		Math.hypot(...lift!.data.slice(i * 3, i * 3 + 3)),
	);

test("snow lies on what faces up, thinner on what is narrow, and not where nothing is left of it", () => {
	const broad = snowOn({ shape: block(2, 0.5, 2), deep: 0.1 }, 1);
	const narrow = snowOn({ shape: block(2, 0.5, 0.06), deep: 0.1 }, 1);
	const most = (it: Mesh) => Math.max(...lift(it));
	expect(most(broad)).toBeWithin(0.06, 0.14);
	expect(most(narrow)).toBeWithin(0.004, most(broad) * 0.7);
	// On its top alone, all of it.
	for (let i = 1; i < broad.position.length; i += 3)
		expect(broad.position[i]!).toBeGreaterThan(0.4);
	for (const it of [broad, narrow]) {
		expect(it.position.every(Number.isFinite)).toBe(true);
		expect(Math.max(...it.index)).toBeLessThan(it.position.length / 3);
		expect(it.extra.lift!.size).toBe(3);
		expect(lift(it).length).toBe(it.position.length / 3);
	}
	const none = snowOn({ shape: block(2, 0.5, 2), deep: 0.1, kept: () => 0 }, 1);
	expect(none.index.length).toBe(0);
	const half = snowOn(
		{
			shape: block(2, 0.5, 2),
			deep: 0.1,
			kept: (x) => (x < 0 ? 1 : 0),
			cut: () => 0.2,
		},
		1,
	);
	for (const [i, up] of lift(half).entries())
		if (half.position[i * 3]! > 0.25) expect(up).toBeLessThan(0.02);
	expect(snowOn({ shape: block(2, 0.5, 2), deep: 0.1 }, 1)).toEqual(broad);
});
