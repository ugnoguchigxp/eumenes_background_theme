import { expect, test } from "bun:test";
import { BLOCK, LAMPS, STRIDE, type Block } from "../src/parts/town/kinds";
import { sections as city } from "../src/parts/megacity/kinds";
import type { Atmosphere } from "../src/parts/climate/atmosphere";
import { createAirships } from "../src/parts/steamtown/airship";
import { buildTown } from "../src/parts/steamtown/block";
import { farTown } from "../src/parts/steamtown/far";
import {
	Kind,
	WHEEL,
	districts,
	plan,
	type District,
	type TownStretch,
} from "../src/parts/steamtown/kinds";
import { dressOf, setsOf } from "../src/parts/steamtown/sights";
import { engineOf } from "../src/parts/steamtown/square";
import { wheelOf } from "../src/parts/steamtown/wheel";
import {
	createPlot,
	createStreet,
	createTownStreet,
} from "../src/places/town/street";

const seeds = [5, 7, 11, 13];
const LONG = 9600;
const rowsOf = (values: readonly number[]) =>
	Array.from({ length: values.length / STRIDE }, (_, i) =>
		values.slice(i * STRIDE, (i + 1) * STRIDE),
	);
const ofKind = (values: readonly number[], kind: number) =>
	rowsOf(values).filter((row) => row[7] === kind);
/** The stretches of a road, those of one street at a time. */
const runsOf = (stretches: readonly TownStretch[]) => {
	const runs: TownStretch[][] = [];
	for (const seg of stretches)
		if (!runs.length || seg.begins) runs.push([seg]);
		else runs.at(-1)!.push(seg);
	return runs;
};
/** The first straight of a district that is dressed so, and its road. */
function dressed(seed: number, want: (seg: TownStretch) => boolean) {
	const road = createTownStreet(plan, seed);
	const seg = road.stretches(0, LONG).find((one) => !one.bend && want(one))!;
	const blocks: Block[] = [];
	for (let i = Math.floor(seg.from / BLOCK); i * BLOCK < seg.to; i++)
		blocks.push(buildTown(road, i, false));
	const list = (name: "boxes" | "signs" | "rounds") =>
		blocks.flatMap((block) => block[name]);
	return { road, seg, list };
}

test("how a town is dressed leaves its way as it was, and the megacity has no dressings", () => {
	const { sets: _, rare: __, ...bare } = plan;
	for (const seed of seeds) {
		const [road, plain] = [plan, bare].map((p) => createTownStreet(p, seed));
		for (let s = 0; s < 3000; s += 7) expect(road!.at(s)).toEqual(plain!.at(s));
		const [segs, others] = [road!, plain!].map((r) => r.stretches(0, 3000));
		expect(segs!.length).toBe(others!.length);
		segs!.forEach((seg, i) => expect(seg).toMatchObject(others![i]!));
		for (const seg of createStreet(seed).stretches(0, 1500)) {
			expect(city[seg.district]).toBeDefined();
			expect("set" in seg || "rare" in seg).toBe(false);
		}
	}
});

test("a district is dressed otherwise than the last time, and from end to end alike", () => {
	for (const seed of seeds) {
		const last = new Map<string, number>();
		const met = new Set<string>();
		for (const run of runsOf(createTownStreet(plan, seed).stretches(0, LONG))) {
			const [{ district, set, rare }] = run as [TownStretch];
			expect(setsOf(district)).toContain(set!);
			expect(set).not.toBe(last.get(district));
			for (const seg of run) expect(seg).toMatchObject({ district, set });
			for (const seg of run) expect(seg.rare).toBe(rare);
			last.set(district, set!);
			met.add(`${district} ${set}`);
		}
		expect(met.size).toBe(
			districts.reduce((sum, district) => sum + setsOf(district).length, 0),
		);
	}
});

test("gates of one form do not go on from one street to the next", () => {
	let met = 0;
	for (let seed = 1; seed <= 40; seed++) {
		const gates = runsOf(createTownStreet(plan, seed).stretches(0, 6000)).map(
			([seg]) =>
				seg!.district === "galerie" || seg!.district === "portes"
					? dressOf(seg!).gate
					: undefined,
		);
		gates.slice(1).forEach((gate, i) => {
			if (!gate || !gates[i]) return;
			met++;
			expect(gate).not.toBe(gates[i]!);
		});
	}
	expect(met).toBeGreaterThan(200);
});

test("the great wheel comes by after a quarter of an hour or so, and the first of them within ten minutes", () => {
	const gaps: number[] = [];
	const soon = (seed: number) => {
		const road = createTownStreet(plan, seed);
		return road.stretches(0, 820).some((seg) => wheelOf(road, seg)! < 820);
	};
	// (Now and then a canal has no room for it.)
	const roads = Array.from({ length: 24 }, (_, seed) => soon(seed));
	expect(roads.filter(Boolean).length).toBeGreaterThan(21);
	for (const seed of seeds) {
		const road = createTownStreet(plan, seed);
		const at = road
			.stretches(0, LONG)
			.flatMap((seg) => wheelOf(road, seg) ?? []);
		at.slice(1).forEach((s, i) => gaps.push(s - at[i]!));
	}
	expect(Math.min(...gaps)).toBeGreaterThan(400);
	const mean = gaps.reduce((a, b) => a + b) / gaps.length;
	expect(mean).toBeGreaterThan(1000);
	expect(mean).toBeLessThan(1600);
});

/** The middle of a box, so much of its width from there, though it leans. */
const along = (row: readonly number[], share: number) => {
	const [by, heading] = [share * row[4]!, row[3]! + row[18]!];
	return [
		row[0]! + Math.cos(heading) * by,
		row[1]! + row[5]! / 2 + row[14]! * by,
		row[2]! + Math.sin(heading) * by,
	] as const;
};
test("the great wheel turns on an axle that stands on the ground, and its cabins hang free between its sides", () => {
	let met = 0;
	for (const seed of seeds) {
		const road = createTownStreet(plan, seed);
		for (const seg of road.stretches(0, LONG)) {
			const s = wheelOf(road, seg);
			if (s === undefined) continue;
			met++;
			const block = buildTown(road, Math.floor(s / BLOCK), false);
			const sides = ofKind(block.signs, Kind.wheel);
			expect(sides.length).toBe(2);
			const heading = sides[0]![3]! + sides[0]![18]!;
			/** Metres along the axle from the first side, up from the ground, and to the side. */
			const seen = ([x, y, z]: readonly number[]) => {
				const [dx, dz] = [x! - sides[0]![0]!, z! - sides[0]![2]!];
				const [c, t] = [Math.cos(heading), Math.sin(heading)];
				return [dx * c + dz * t, y! - road.at(s).y, dz * c - dx * t] as const;
			};
			const hubs = sides.map((row) => seen(along(row, 0)));
			const [first, last] = [0, hubs[1]![0]];
			const high = hubs[0]![1];
			for (const [, y, off] of hubs) {
				expect(y).toBeCloseTo(high, 3);
				expect(off).toBeCloseTo(0, 3);
			}
			// The axle goes through both sides and through the heads of both frames.
			const axle = ofKind(block.rounds, Kind.rod)
				.map((row) => [-0.5, 0.5].map((end) => seen(along(row, end))))
				.find((ends) =>
					ends.every(([, y, off]) => Math.hypot(y - high, off) < 0.01),
				)!;
			const legs = ofKind(block.signs, Kind.pylon).filter((row) => row[14]);
			expect(legs.length).toBe(4);
			const heads = legs.map((row) => seen(along(row, 0.5)));
			const feet = legs.map((row) => seen(along(row, -0.5)));
			const [from, to] = axle.map(([on]) => on).sort((a, b) => a - b);
			for (const [on, y, off] of heads) {
				expect(on > from! && on < to!).toBe(true);
				expect(on < first - 1 || on > last + 1).toBe(true);
				expect(Math.hypot(y - high, off)).toBeLessThan(1);
			}
			// Its middle lies well within its feet, which are in the ground.
			expect(Math.max(...feet.map(([, y]) => y))).toBeLessThan(-1);
			for (const k of [0, 2] as const) {
				const at = feet.map((foot) => foot[k] - (k ? 0 : last / 2));
				expect(Math.min(...at)).toBeLessThan(-6);
				expect(Math.max(...at)).toBeGreaterThan(6);
			}
			const cabins = ofKind(block.boxes, Kind.cabin);
			const inner = last - sides[0]![4]!;
			const hung = Map.groupBy(cabins, (row) => row[17]!);
			expect([...hung.keys()].sort((a, b) => a - b)).toEqual(
				Array.from(
					{ length: WHEEL.cabins },
					(_, i) => (i * 2 * Math.PI) / WHEEL.cabins,
				),
			);
			for (const parts of hung.values()) {
				const [bar, ...below] = parts.toSorted((a, b) => b[1]! - a[1]!);
				expect(bar![4]!).toBeCloseTo(last, 3);
				let top = seen(along(bar!, 0))[1];
				expect(top).toBeCloseTo(high, 3);
				for (const row of below) {
					expect(row[4]!).toBeLessThan(inner);
					// Each hangs by the one over it.
					expect(row[1]! - road.at(s).y + row[5]!).toBeCloseTo(top, 3);
					top = row[1]! - road.at(s).y;
				}
				// However it is turned, it meets neither its neighbour nor the ground.
				const [deep, wide] = [
					high - top,
					Math.max(...below.map((row) => row[6]!)),
				];
				expect(Math.hypot(deep, wide)).toBeLessThan(
					2 * WHEEL.rim * Math.sin(Math.PI / WHEEL.cabins),
				);
				expect(top - WHEEL.rim).toBeGreaterThan(3);
			}
		}
	}
	expect(met).toBeGreaterThan(20);
});

test("the wheel touches no house and no tower, near or far", () => {
	let met = 0;
	for (const seed of seeds) {
		const road = createTownStreet(plan, seed);
		for (const seg of road.stretches(0, LONG)) {
			const s = wheelOf(road, seg);
			if (s === undefined) continue;
			met++;
			const index = Math.floor(s / BLOCK);
			const own = buildTown(road, index, true);
			const [one, other] = ofKind(own.signs, Kind.wheel);
			const [x, z] = [0, 2].map(
				(k) => (one![k]! + other![k]!) / 2 + own.origin[k / 2]!,
			) as [number, number];
			const turn = one![3]! + one![18]!;
			const middle = one![1]! + one![5]! / 2;
			// (With the cabins, wherever they are; its two sides with their thickness.)
			const half = WHEEL.rim + 4;
			const thick =
				Math.hypot(one![0]! - x + own.origin[0], one![2]! - z + own.origin[1]) +
				one![4]! / 2;
			/** Places on it, in the world, each with how low it comes there: its two sides, and its legs. */
			const places: [number, number, number][] = [];
			for (let off = -half; off <= half; off++)
				for (const on of [-thick, thick])
					places.push([
						x - Math.sin(turn) * off + Math.cos(turn) * on,
						z + Math.cos(turn) * off + Math.sin(turn) * on,
						middle - Math.sqrt(half * half - off * off),
					]);
			for (const leg of ofKind(own.signs, Kind.pylon))
				for (let k = 0; k <= 8; k++) {
					const [px, y, pz] = along(leg, k / 8 - 0.5);
					places.push([px + own.origin[0], pz + own.origin[1], y]);
				}
			/** Whether something with its middle at (cx, cz) and up to `top` is where the wheel is. */
			const touches = (
				[cx, cz, top]: readonly [number, number, number],
				inside: (dx: number, dz: number) => boolean,
			) =>
				places.some(([px, pz, low]) => top >= low && inside(px - cx, pz - cz));
			const houses = (row: number[], [ox, oz]: readonly [number, number]) => {
				const heading = row[3]! + row[18]!;
				const [c, t] = [Math.cos(heading), Math.sin(heading)];
				const [bend, u] = [row[16]!, row[13]!];
				return touches(
					[row[0]! + ox, row[2]! + oz, row[1]! + row[5]!],
					(dx, dz) => {
						const [a, b] = [dx * c + dz * t, dz * c - dx * t];
						// (Narrower towards the middle of its bend.)
						const wide =
							(row[4]! / 2) * ((1 - bend * (u + b)) / (1 - bend * u));
						return Math.abs(a) < wide && Math.abs(b) < row[6]! / 2;
					},
				);
			};
			const drums = (row: number[], [ox, oz]: readonly [number, number]) =>
				touches(
					[row[0]! + ox, row[2]! + oz, row[1]! + row[5]!],
					(dx, dz) => Math.hypot(dx, dz) < row[4]! / 2,
				);
			for (let k = Math.max(0, index - 8); k < index + 10; k++) {
				const { boxes, rounds, origin } = buildTown(road, k, true);
				for (const kind of [Kind.facade, Kind.roof])
					for (const row of ofKind(boxes, kind))
						expect(houses(row, origin)).toBe(false);
				for (const row of ofKind(rounds, Kind.turret))
					expect(drums(row, origin)).toBe(false);
			}
			const far = farTown(road, s - 120);
			for (const row of rowsOf(far.rounds))
				expect(drums(row, far.origin)).toBe(false);
			for (const row of rowsOf(far.boxes))
				expect(houses(row, far.origin)).toBe(false);
		}
	}
	expect(met).toBeGreaterThan(20);
});

test("where the wheel is to be seen, the houses before it are low and no wheels turn on the walls", () => {
	for (const seed of seeds) {
		const { road, seg, list } = dressed(seed, ({ rare }) => !!rare);
		const over = ofKind(list("boxes"), Kind.facade).filter(
			(row) =>
				row[12]! > seg.from && row[12]! < seg.to && row[13]! * seg.open > 20,
		);
		expect(over.length).toBeGreaterThan(3);
		// (Not those of the row at its beginning, which are turned.)
		for (const row of over.filter((one) => !one[18]))
			expect(row[1]! + row[5]! - road.at(row[12]!).y).toBeLessThan(13);
		const gears = ofKind(list("signs"), Kind.gear).filter(
			(row) => row[12]! > seg.from + 12 && row[12]! < seg.to - 12,
		);
		expect(gears).toEqual([]);
	}
});

test("a square has an engine tower with an airship, or a gas holder and neither tower nor viaduct", () => {
	for (const head of ["engine", "holder"] as const) {
		const { road, seg, list } = dressed(
			7,
			(one) => one.district === "place" && dressOf(one).square === head,
		);
		const lids = ofKind(list("rounds"), Kind.holder);
		const between = (row: number[]) => row[12]! > seg.from && row[12]! < seg.to;
		const arches = ofKind(list("signs"), Kind.viaduct).filter(between);
		expect(lids.length).toBe(head === "holder" ? 2 : 0);
		expect(arches.length > 0).toBe(head === "engine");
		expect(engineOf(seg) !== undefined).toBe(head === "engine");
		const ships = createAirships({}, road);
		const here = (seg.from + seg.to) / 2;
		const { x, z } = road.at(here);
		ships.light!({} as Atmosphere, 0, { here, eye: [x, z], base: [0, 0] });
		// Over a square without a tower there is none; one may be seen from it, over the next.
		const { visible, position } = ships.objects[1]!;
		const off = Math.hypot(position.x - x, position.z - z);
		if (head === "engine") expect(visible && off < 60).toBe(true);
		else expect(!visible || off > 60).toBe(true);
		ships.dispose();
		// By night its upper part has sunk, but not into the ground, and the lower one is within its wall.
		const tops = lids.map(
			(row) => row[1]! + row[5]! - row[17]! - road.at(here).y,
		);
		if (lids.length) {
			expect(Math.max(...tops)).toBeGreaterThan(7);
			expect(Math.min(...tops)).toBeLessThan(1.4);
		}
	}
});

test("the rail over the canal goes from its one end to the other, and its frames stand clear", () => {
	for (const seed of seeds) {
		const { road, seg, list } = dressed(
			seed,
			(one) => one.district === "quai" && dressOf(one).canal === "hanging",
		);
		expect(
			ofKind(list("signs"), Kind.viaduct).some(
				(row) => Math.abs(row[13]!) < 2 && !row[18],
			),
		).toBe(false);
		const { right, far } = plan.sections.quai;
		const rail = ofKind(list("boxes"), Kind.groove).filter(
			(row) => row[12]! > seg.from && row[12]! < seg.to,
		);
		expect(rail.reduce((sum, row) => sum + row[4]!, 0)).toBeGreaterThan(
			(seg.to - seg.from) * 0.95,
		);
		// (Lying across the road and leaning: the legs.)
		const legs = ofKind(list("boxes"), Kind.iron).filter(
			(row) => row[5] === 0.75 && row[14],
		);
		expect(legs.length).toBeGreaterThan(3);
		for (const row of legs) {
			const reach = [-1, 1].map((k) => Math.abs(row[13]! + (k * row[4]!) / 2));
			expect(Math.min(...reach)).toBeGreaterThan(right + 0.5);
			expect(Math.max(...reach)).toBeLessThan(far);
			// Midway between two lamps, give or take.
			const off = Math.abs((row[12]! % LAMPS) - LAMPS / 2);
			expect(off).toBeLessThan(1);
		}
		expect(road.at(seg.from).district).toBe("quai");
	}
});

test("the barges lie in the water, clear of what stands in it", () => {
	let met = 0;
	for (const seed of seeds)
		for (const canal of ["viaduct", "hanging"] as const) {
			const { road, seg, list } = dressed(
				seed,
				(one) => one.district === "quai" && dressOf(one).canal === canal,
			);
			const hulls = ofKind(list("boxes"), Kind.iron).filter(
				(row) => row[6] === 3.3 && row[12]! > seg.from && row[12]! < seg.to,
			);
			met += hulls.length;
			const { right, far } = plan.sections.quai;
			// (Lying across the road, their width is what they take of its length.)
			const across = [
				...ofKind(list("boxes"), Kind.iron).filter(
					(row) => row[5] === 0.75 && row[14],
				),
				...ofKind(list("signs"), Kind.viaduct).filter(
					(row) => Math.abs(row[18]!) > 1 && row[13]! * seg.open > right,
				),
			];
			expect(across.length).toBeGreaterThan(2);
			for (const hull of hulls) {
				const u = hull[13]! * seg.open;
				expect(u - 1.65).toBeGreaterThan(right);
				expect(u + 1.65).toBeLessThan(far);
				expect(hull[1]! - road.at(hull[12]!).y).toBeLessThan(-1.7);
				// (With its round ends it is as much longer as it is wide.)
				const half = (hull[4]! + 3.3) / 2;
				for (const row of across)
					expect(Math.abs(row[12]! - hull[12]!)).toBeGreaterThan(
						half + row[6]! / 2,
					);
			}
		}
	expect(met).toBeGreaterThan(5);
});

test("a gate has the form of its street, and all gates of one street the same", () => {
	const roofs = { tower: Kind.dome, dial: Kind.roof, iron: undefined };
	for (const gate of ["tower", "dial", "iron"] as const) {
		const { seg, list } = dressed(
			7,
			(one) => one.district === "portes" && dressOf(one).gate === gate,
		);
		const over = (row: number[]) =>
			Math.abs(row[13]!) < 0.1 && row[12]! > seg.from + 6 && row[12]! < seg.to;
		const arches = ofKind(list("signs"), Kind.gate).filter(over);
		const fans = ofKind(list("signs"), Kind.truss).filter(
			(row) => over(row) && row[17] === 1,
		);
		if (gate === "iron") {
			expect(arches).toEqual([]);
			expect(fans.length).toBeGreaterThanOrEqual(4);
		} else {
			expect(arches.length).toBeGreaterThanOrEqual(2);
			expect(fans).toEqual([]);
		}
		const roof = roofs[gate];
		if (!roof) continue;
		const lids = [
			...ofKind(list("rounds"), roof),
			...ofKind(list("boxes"), roof),
		].filter(over);
		expect(lids.length).toBeGreaterThanOrEqual(arches.length);
	}
});

/** A plot with a square between two streets of gates, for one who stays there, and all its blocks. */
function plotted(seed: number, sights: Parameters<typeof createPlot>[3] = []) {
	const road = createPlot<District>(
		plan,
		seed,
		[
			{ district: "portes", open: 1, set: 1, long: 96 },
			{ district: "place", open: 1, set: 0, long: 84 },
			{ district: "portes", open: 1, set: 0, long: 84 },
		],
		sights,
	);
	const blocks = Array.from({ length: 12 }, (_, i) =>
		buildTown(road, i, false),
	);
	return { road, blocks };
}

test("a tower closes the street at both ends of a plot, wider than the way between the houses", () => {
	for (const seed of seeds) {
		const { road, blocks } = plotted(seed);
		expect(road.ends).toEqual([0, 264]);
		for (const [end, out] of [
			[0, -1],
			[264, 1],
		] as const) {
			const towers = blocks.flatMap(({ origin, rounds }) =>
				ofKind(rounds, Kind.turret).filter(
					(row) =>
						Math.abs(row[2]!) < 0.01 &&
						row[4]! > 11.6 &&
						// Its face stands where the way ends.
						Math.abs(origin[0] + row[0]! - out * (row[4]! / 2) - end) < 0.01,
				),
			);
			expect(towers).toHaveLength(1);
			expect(towers[0]![5]).toBeGreaterThan(30);
		}
	}
	// (A way that goes on has none on it.)
	expect(createTownStreet(plan, 5).ends).toBeUndefined();
});

test("nothing is put down between an eye and what is to stay in sight, but the lamps stay", () => {
	const eye = [135, -4] as const;
	const seen = { eye, to: [135, 4.5], up: 1.8, low: 0, half: 7 } as const;
	const along = {
		eye: [126, 1],
		to: [135, 4],
		up: 1.7,
		low: 0,
		half: 6,
	} as const;
	/** What stands on the ground from the houses to the row that is looked at. */
	const between = (blocks: readonly Block[]) =>
		blocks.flatMap(({ origin, props }) =>
			props.filter(({ at: [x, , z] }) => {
				const [s, u] = [origin[0] + x, origin[1] + z];
				return Math.abs(s - 135) < 2.4 && u > -2 && u < 4.4;
			}),
		);
	/** Gauges: a clock on a post of its own, on the side of the houses. */
	const gauges = (blocks: readonly Block[]) =>
		blocks.flatMap(({ origin, boxes, signs }) =>
			[...ofKind(boxes, Kind.clock), ...ofKind(signs, Kind.clock)].filter(
				(row) =>
					Math.abs(origin[0] + row[0]! - 135) < 0.1 &&
					Math.abs(row[2]! + 3.5) < 0.01,
			),
		);
	const lampsOf = (blocks: readonly Block[]) =>
		blocks.flatMap(({ rounds }) => ofKind(rounds, Kind.lantern)).length;
	for (const seed of seeds) {
		const [plain, clear] = [plotted(seed), plotted(seed, [seen, along])];
		expect(gauges(plain.blocks)).toHaveLength(1);
		expect(gauges(clear.blocks)).toHaveLength(0);
		expect(between(clear.blocks)).toHaveLength(0);
		expect(lampsOf(clear.blocks)).toBe(lampsOf(plain.blocks));
	}
});

test("who stays in one place has the far town behind too, who walks on only before", () => {
	const behind = (road: Parameters<typeof farTown>[0]) =>
		rowsOf(farTown(road, 135).rounds).filter((row) => row[0]! < -200).length;
	for (const seed of seeds) {
		const { road } = plotted(seed);
		expect(behind(road)).toBeGreaterThan(20);
		expect(behind({ ...road, kept: undefined })).toBe(0);
	}
});
