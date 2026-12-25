/**
 * A square from a few values: where its houses, its trees, its lamps and all the rest stand. The layout says where one stands
 * and goes, and nothing here gets into the way of that; what finds no room is told of.
 */
import { boats as boatKinds } from "../boat";
import { deckOf, HALF } from "../bridge";
import type { HouseAsked } from "../house";
import { type Style, type StyleName, styles } from "../house/styles";
import { seeded } from "../limits";
import { randomOf } from "../random";
import { understood } from "../values";
import {
	alongBank,
	boardsOf,
	type BoatPut,
	type BridgePut,
	bridgeOver,
	mooredOn,
	type PlantPut,
	plantsOf,
} from "./by-the-water";
import {
	type Layout,
	type LayoutName,
	layouts,
	type Side,
	type Spot,
} from "./layouts";
import { type Item, roomOf, type Taken } from "./put";
import { stairsOf, type Step, upAt } from "./stairs";
import { crowns, type Scenery, scenery } from "./values";
import { shoreAt, watersOf } from "./waters";

export type HousePut = {
	x: number;
	z: number;
	turn: number;
	asked: HouseAsked;
	seed: number;
	/** About how high it is, roof and all. */
	high: number;
};
export type TreePut = { x: number; z: number; tall: number; turn: number };
/** One of the things of ../../things by its name, and what is asked of it. */
export type ThingPut = {
	name: string;
	asked: Readonly<Record<string, number | string>>;
	x: number;
	z: number;
	turn: number;
	seed: number;
	/** How high its foot is, if it is not on the ground: on a bridge, or in the water. */
	up?: number;
};
/** Where a lamp gives light, and how high up that is over its foot; `up`: as above. */
export type LampPut = { x: number; z: number; high: number; up?: number };
/** What goes along an edge, from one end to the other. */
export type EdgePut = { from: Spot; to: Spot };
export type GroundPlan = {
	layout: LayoutName;
	scenery: Scenery;
	seed: number;
	steps: readonly Step[];
	houses: readonly HousePut[];
	trees: readonly TreePut[];
	lamps: readonly LampPut[];
	things: readonly ThingPut[];
	edges: readonly EdgePut[];
	/** Of a river or a pond: its bridge, the boats that lie there, and what grows or lies along it. */
	bridge?: BridgePut;
	boats: readonly BoatPut[];
	plants: readonly PlantPut[];
	/** All that takes room on the ground, but for the houses. */
	taken: readonly Taken[];
	/** What was asked for and is not there, or not all of it. */
	told: readonly { what: keyof Scenery; asked: number; there: number }[];
};

/** How high a lamp of each kind is, and how high up its light is. */
const lampOf = {
	gas: { high: 3.5, light: 3.05 },
	globe: { high: 3.2, light: 3 },
	modern: { high: 3.9, light: 3.8 },
	stone: { high: 1.8, light: 1.2 },
	torch: { high: 2.1, light: 1.95 },
} as const;
/** Of all lamps so many give light: no more of them stand there. */
const LIGHTS = 8;
/** What may stand in the middle: as wide and as high as that. */
const centres = {
	fountain: { round: 1.75, high: 2.3, asked: { high: 2.3, wide: 3.4 } },
	well: { round: 1, high: 2.3, asked: { high: 2.3, wide: 1.4 } },
	clock: { round: 0.45, high: 4, asked: { high: 4 } },
	monument: { round: 1.25, high: 6, asked: { high: 6 } },
	stall: { round: 1.5, high: 2.4, asked: { high: 2.4, wide: 2.4 } },
} as const;
/** Which way whoever watches is, from a place: things look there. */
const towards = (x: number, z: number) => Math.atan2(-x * 0.6, 9 - z) + 0;

/** On which sides of it houses are asked for, by the words of ./values.ts. */
export const sidesOf: Record<Scenery["houses"], readonly Side[]> = {
	back: ["back"],
	"back-and-sides": ["back", "left", "right"],
	sides: ["left", "right"],
	left: ["left"],
	right: ["right"],
};
/** Metres between two houses that do not stand wall to wall. */
const ALLEY = [0.9, 4.2] as const;

function housesAlong(
	{ from, to }: { from: Spot; to: Spot },
	town: StyleName,
	{ floors, gaps, shops }: Scenery,
	seed: number,
): HousePut[] {
	const chance = randomOf(seed, 3);
	const own: Style = styles[town];
	const [dx, dz] = [to[0] - from[0], to[1] - from[1]];
	const long = Math.hypot(dx, dz);
	const mean = (own.wide[0] + own.wide[1]) / 2;
	const some = Math.max(1, Math.round(long / (mean + gaps * ALLEY[1] * 0.5)));
	const widths = Array.from(
		{ length: some },
		() => own.wide[0] + chance() * (own.wide[1] - own.wide[0]),
	);
	const free = Array.from({ length: some - 1 }, () =>
		chance() < 1.6 * gaps
			? ALLEY[0] + gaps * chance() * (ALLEY[1] - ALLEY[0])
			: 0,
	);
	const sum = (list: readonly number[]) => list.reduce((a, b) => a + b, 0);
	const scale = (long - sum(free)) / sum(widths);
	const deep = town === "offices" ? 12 : 7;
	const [least, most] = own.floors;
	const top = Math.max(least, Math.min(most, floors));
	const storeys = widths.map(
		() => least + Math.floor(chance() * (top - least + 1)),
	);
	// (One of them is as high as may be: or nobody would see that more was asked for.)
	storeys[Math.floor(chance() * some)] = top;
	const trades = widths.map(() => chance());
	const turn = Math.atan2(-dz, dx) + 0;
	let gone = 0;
	return widths.map((width, i) => {
		const wide = width * scale;
		const t = (gone + wide / 2) / long;
		gone += wide + (free[i] ?? 0);
		const many = storeys[i]!;
		const up = own.storeys[0] + own.storeys[1] * (many - 1);
		const hidden = (side: -1 | 1) => {
			const next = storeys[i + side];
			const gap = free[side < 0 ? i - 1 : i];
			return next !== undefined && gap === 0 && next >= many;
		};
		return {
			x: from[0] + dx * t,
			z: from[1] + dz * t,
			turn,
			asked: {
				style: town,
				wide,
				deep,
				floors: many,
				shop: !!own.shop && trades[i]! < shops,
				left: !hidden(-1),
				right: !hidden(1),
			},
			seed: seed * 97 + i,
			high:
				up +
				(own.roof.kinds.includes("flat" as never)
					? 0.8
					: (deep / 2) * own.roof.pitch + 0.4),
		};
	});
}

/** The plan of a square. The same values and seed make the same; what may not be asked stops it (../values.ts). */
export function planned(
	name: LayoutName,
	asked: Readonly<Record<string, unknown>>,
	seed: number,
): GroundPlan {
	seeded(seed);
	const own = understood(scenery, asked);
	const layout: Layout = layouts[name];
	const { water } = layout;
	const waters = watersOf(layout, own, seed);
	const bridge = waters && bridgeOver(own, waters);
	const boards = boardsOf(layout, bridge);
	const chance = randomOf(seed, 11);
	const { stairs } = layout;
	// (Broad steps are there in any case; the low ones of a square only if they are asked for.)
	const high = !stairs
		? 0
		: stairs.least === stairs.most
			? stairs.most
			: own.steps < stairs.least / 2
				? 0
				: Math.max(stairs.least, own.steps);
	const steps = stairsOf(layout, high);
	const room = roomOf(layout, steps, waters, boards);
	const told: { what: keyof Scenery; asked: number; there: number }[] = [];
	const things: ThingPut[] = [];
	if (own.steps && !stairs) told.push({ what: "steps", asked: 1, there: 0 });

	const wanted = sidesOf[own.houses].filter((side) => layout.rows[side]);
	// (Where there is no room on the sides that are asked for, they stand where there is.)
	const sides = wanted.length
		? wanted
		: (Object.keys(layout.rows).slice(0, 1) as Side[]);
	const { town } = own;
	const houses =
		town === "none"
			? []
			: sides.flatMap((side, k) => {
					const row = layout.rows[side];
					return row ? housesAlong(row, town, own, seed * 31 + k * 7 + 1) : [];
				});

	/** What stands at a place that is not chosen: the bench that one sits on. */
	const { bench } = layout;
	const looks: Readonly<Record<string, string | number>> =
		town === "adobe"
			? { frame: "stone" }
			: town === "machiya"
				? { frame: "wood", back: 0 }
				: { frame: town === "none" || town === "log" ? "wood" : "iron" };
	if (bench)
		things.push({
			name: "bench",
			asked: { wide: 2.1, ...looks },
			x: bench.at[0],
			z: bench.at[1],
			turn: bench.turn,
			seed,
		});

	const crownOf = (tall: number) => {
		const [round, low] = crowns[own.tree];
		return { round: tall * round, low: tall * low };
	};
	const trees: TreePut[] = [];
	const plant = (at: Spot, tall: number) => {
		const found = room.put(
			{ round: 0.32, high: tall, crown: crownOf(tall) },
			at,
		);
		if (found)
			trees.push({
				x: found[0],
				z: found[1],
				tall,
				turn: chance() * 2 * Math.PI,
			});
		return !!found;
	};
	if (own.centre === "tree") {
		if (!plant(layout.centre, Math.max(own.tall, 7)))
			told.push({ what: "centre", asked: 1, there: 0 });
	} else if (own.centre !== "none") {
		const { round, high, asked } = centres[own.centre];
		const at = room.put({ round, high }, layout.centre, 5);
		if (at)
			things.push({
				name: own.centre,
				asked,
				x: at[0],
				z: at[1],
				turn: towards(...at),
				seed: seed + 1,
			});
		else told.push({ what: "centre", asked: 1, there: 0 });
	}
	if (own.trees !== "none") {
		const stands = layout.stands[own.trees];
		const there = stands.filter((at) =>
			plant(at, own.tall * (0.92 + 0.16 * chance())),
		).length;
		if (there < stands.length)
			told.push({ what: "trees", asked: stands.length, there });
	}
	const lamps: LampPut[] = [];
	const { high: lampHigh, light } = lampOf[own.lamp];
	const lampRound = own.lamp === "stone" ? 0.4 : 0.2;
	const lit = ([x, z]: Spot, up?: number) => {
		const foot = up === undefined ? {} : { up };
		lamps.push({ x, z, high: light, ...foot });
		things.push({
			name: "lamppost",
			asked: { high: lampHigh, kind: own.lamp },
			x,
			z,
			turn: 0,
			seed,
			...foot,
		});
	};
	if (bridge && own.bridgeLamps) {
		// On blocks of stone against its ends, as high as one stands there: those behind it first.
		const { style, span, round } = bridge.asked;
		const deck = deckOf(style, span, round);
		for (const [side, on] of [
			[-1, -1],
			[1, -1],
			[1, 1],
			[-1, 1],
		] as const) {
			if (lamps.length >= own.bridgeLamps) break;
			const spot = [0.9, 0.7, 1.1, 0.5, 1.3, 0.3, 1.5]
				.map((more) => {
					const x = side * (span / 2 + more);
					return {
						x: bridge.x + x,
						z: bridge.z + on * (HALF + 0.22),
						up: deck.at(x),
					};
				})
				.find(({ x, z, up }) => {
					const lamp = { round: lampRound, high: up + lampHigh };
					return room.apart(lamp, x, z) && room.clear(lamp, x, z);
				});
			if (!spot) continue;
			const { x, z, up } = spot;
			room.taken.push({ round: lampRound, high: up + lampHigh, x, z });
			bridge.lamps.push(spot);
			lit([x, z], up);
		}
		if (lamps.length < own.bridgeLamps)
			told.push({
				what: "bridgeLamps",
				asked: own.bridgeLamps,
				there: lamps.length,
			});
	}
	if (own.lamps !== "none") {
		const before = lamps.length;
		const stands = layout.lamps[own.lamps];
		for (const at of stands) {
			if (lamps.length >= LIGHTS) break;
			const found = room.put({ round: lampRound, high: lampHigh }, at, 1.7);
			if (found) lit(found);
		}
		const there = lamps.length - before;
		if (there < stands.length)
			told.push({ what: "lamps", asked: stands.length, there });
	}
	/** So many of something, at the first of its places that there are. */
	const some = (
		what: "benches" | "bins" | "planters" | "bollards" | "tables",
		places: readonly { at: Spot; turn?: number }[],
		item: Item,
		make: (x: number, z: number, turn: number, k: number) => ThingPut[],
	) => {
		const wanted = own[what];
		let there = 0;
		for (const [k, { at, turn }] of places.entries()) {
			if (there >= wanted) break;
			const found = room.put(item, at);
			if (!found) continue;
			there++;
			things.push(...make(...found, turn ?? towards(...found), k));
		}
		if (there < wanted) told.push({ what, asked: wanted, there });
	};
	const alone =
		(name: string, asked: ThingPut["asked"], straight = false) =>
		(x: number, z: number, turn: number, k: number): ThingPut[] => [
			{ name, asked, x, z, turn: straight ? 0 : turn, seed: seed + k },
		];
	const spots = (list: readonly Spot[]) => list.map((at) => ({ at }));
	some(
		"tables",
		spots(layout.tables),
		{ round: 1.05, high: 0.9 },
		(x, z, turn, k) => [
			{
				name: "table",
				asked: { high: 0.72, wide: 0.75, deep: 0.75 },
				x,
				z,
				turn,
				seed: seed + k,
			},
			...[-1, 1].map((side) => ({
				name: "stool",
				asked: { high: 0.45 },
				x: x + side * 0.68 * Math.cos(turn),
				z: z - side * 0.68 * Math.sin(turn),
				turn,
				seed: seed + k,
			})),
		],
	);
	some(
		"benches",
		layout.benches,
		{ round: 0.9, high: 0.9 },
		alone("bench", { wide: 1.6, ...looks }),
	);
	some(
		"bins",
		spots(layout.bins),
		{ round: 0.28, high: 0.9 },
		alone("bin", { kind: town === "offices" ? "iron" : "laths" }, true),
	);
	some(
		"planters",
		spots(layout.planters),
		{ round: 0.42, high: 1.1 },
		(x, z, _, k) => [
			{
				name: "planter",
				asked: {
					kind: town === "stone" || town === "offices" ? "stone" : "clay",
					plant: k % 2 ? "flowers" : "box",
					wide: 0.72,
				},
				x,
				z,
				turn: 0,
				seed: seed + k,
			},
		],
	);
	some(
		"bollards",
		spots(layout.bollards),
		{ round: 0.14, high: 0.8 },
		alone("bollard", { kind: town === "none" ? "wood" : "iron" }, true),
	);

	const boats =
		water && waters
			? mooredOn(water, own, waters, bridge, room.sights, seed)
			: [];
	if (water && boats.length < own.boats)
		told.push({ what: "boats", asked: own.boats, there: boats.length });
	for (const it of boats)
		things.push({
			name: "boat",
			asked: { kind: own.boat },
			...it,
			up: waters!.level - boatKinds[own.boat].draught,
		});
	const plants = waters
		? plantsOf(layout, own, waters, boards, boats, room.sights, seed)
		: [];
	const banks =
		waters && own.border !== "none"
			? alongBank(
					waters,
					!!bridge,
					(x, z) =>
						room.clear({ round: 0.25, high: 1 }, x, z) &&
						room.taken.every(
							(it) => Math.hypot(it.x - x, it.z - z) > it.round + 0.3,
						),
				)
			: [];

	const edges =
		own.border === "none"
			? []
			: Object.entries(layout.edges).flatMap(([side, line]) =>
					houses.length &&
					side !== "water" &&
					sides.includes(side as Side) &&
					layout.rows[side as Side]
						? []
						: [line],
				);
	return {
		layout: name,
		scenery: own,
		seed,
		steps,
		houses,
		trees,
		lamps,
		things,
		edges: [...edges, ...banks],
		...(bridge && { bridge }),
		boats,
		plants,
		taken: room.taken,
		told,
	};
}
/** How high one stands on a square that is planned so: on a bridge and on a jetty too. */
export const standsAt = (plan: GroundPlan) => {
	const layout: Layout = layouts[plan.layout];
	const half = layout.stairs?.half ?? 0;
	const waters = watersOf(layout, plan.scenery, plan.seed);
	const boards = boardsOf(layout, plan.bridge);
	return (x: number, z: number) => {
		const high = upAt(plan.steps, half, x, z);
		return waters
			? (boards(x, z) ?? shoreAt(waters, waters.dry(x, z), high))
			: high;
	};
};
