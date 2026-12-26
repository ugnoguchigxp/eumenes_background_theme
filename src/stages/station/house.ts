/** Where one stands, goes and looks from in the house of a station, by its gates, and on the place before it. Both are seen from the street. */
import {
	APRON,
	benchesIn,
	GROUND,
	type House,
	planned,
	type Rect,
	SEAT,
	type StationPlan,
} from "../../algorithms/station";
import type { P } from "../../algorithms/house/pieces";
import { stairsValues, treadsOf } from "../../algorithms/climbs";
import { understood } from "../../algorithms/values";
import type { StagePlan } from "../../play";
import {
	type Block,
	close,
	facing,
	fallen,
	freeAt,
	holding,
	into,
	type Mark,
	moved,
	standing,
	waysIn,
	whole,
	within,
} from "./places";
import type { Played } from "./platform";
import { type Put, rectOut, heightsOn } from "./put";

const [ONE, OTHER] = [SEAT.at[0], SEAT.at[2]] as const;
const FEET = 0.43;
type Drawn = {
	house: House;
	/** A place in the house's own frame as one of the stage. */
	at(x: number, z: number): P;
	put: Put;
	level(at: P): number;
};
/** The house on the stage, with that place of its own frame in the middle, and whoever watches on the side of the street. */
function drawn(plan: StationPlan, middle: (house: House) => P): Drawn {
	const house = plan.houses[0];
	if (!house) throw new Error("a station without a house");
	const [a, b] = middle(house);
	const put = facing(house, [a, b]);
	const high = heightsOn(plan, put);
	return {
		house,
		at: (x, z) => [a - x, b - z],
		put,
		level: (at) => high(at) - GROUND,
	};
}
/** The two that sit on a bench: as whoever watches has it, from the left to the right. */
function seated(
	{ at, turn }: { at: P; turn: number },
	means: string,
): { marks: StagePlan["marks"]; seats: StagePlan["seats"]; middle: P } {
	const on = (along: number, out: number): P => [
		at[0] + Math.cos(turn) * along + Math.sin(turn) * out,
		at[1] - Math.sin(turn) * along + Math.cos(turn) * out,
	];
	const mark = (means: string, along: number, aside: number): Mark => ({
		means,
		at: on(along, FEET),
		spot: on(along + aside, FEET + 0.4),
	});
	const seat = (means: string, by: string, along: number) => ({
		means,
		by,
		kind: "chair" as const,
		at: on(along, SEAT.z),
		high: SEAT.high,
	});
	return {
		marks: {
			bench: mark(`Before the bench ${means}`, ONE, -0.38),
			"bench-beside": mark(
				"Before the same bench, within reach of whoever is at `bench`",
				OTHER,
				0.38,
			),
		},
		seats: {
			"bench-seat": seat("On the bench", "bench", ONE),
			"bench-seat-beside": seat(
				"On the bench, one seat further on",
				"bench-beside",
				OTHER,
			),
		},
		middle: on((ONE + OTHER) / 2, 0.13),
	};
}

/** What makes a house wider that is as wide as the platforms which end before it, one after the other. */
const WIDER = [
	{},
	{ size: "town" },
	{ wide: 6.5 },
	{ tracks: 4 },
	{ laid: "side" },
] as const;
type Housed = Pick<Played, "plan" | "instead">;
/** What may be asked, but that there is a house, that one stands in it, that there is a bench to wait on, and that one gets about there. */
const housed =
	(made: (housed: Housed) => Played | undefined) =>
	(given: Readonly<Record<string, unknown>>, seed: number): Played => {
		const { asked } = planned(given, seed);
		const instead: Played["instead"] = {};
		if (asked.crossing === "over") instead.crossing = "bridge";
		if (asked.size === "halt" || asked.size === "small") instead.size = "town";
		if (asked.long < 50) instead.long = 50;
		for (const more of WIDER) {
			Object.assign(instead, more);
			const plan = planned({ ...given, ...instead }, seed);
			const [house] = plan.houses;
			const own =
				house && benchesIn(house).length ? made({ plan, instead }) : undefined;
			if (own) return own;
		}
		throw new Error("a station whose house nobody gets about in");
	};

export const hallStage = housed(({ plan, instead }) => {
	const { house, at, put, level } = drawn(plan, ({ office, wide, deep }) => [
		(office + wide / 2) / 2,
		-deep / 2,
	]);
	const { wide, deep, high, thick, office, wait } = house;
	const { blocks: own, open, before } = within(house, plan.asked.seen);
	const long = deep - 2 * thick;
	const window = -thick - long * 0.27;
	const look = (means: string, from: P, to: P): Mark => ({
		means,
		at: at(...from),
		spot: at(from[0] + to[0], from[1] + to[1]),
	});
	const middle = Math.max(-deep * 0.5 - 0.35, 1.9 - deep);
	const { at: bench } = benchesIn(house)[0]!;
	const by = seated(
		{ at: at(bench[0], bench[2]), turn: 0 },
		"in the waiting room",
	);
	const marks: StagePlan["marks"] = {
		"inside-door": look(
			"Just inside the door to the street",
			[-1, 1.5 - deep],
			[0, 0.55],
		),
		"ticket-window": look(
			"At the window where tickets are sold",
			[office + 0.82, window],
			[-0.55, 0],
		),
		"before-gate": look(
			"Before the gates, where one goes through to the platforms",
			[open, before - 0.7],
			[0, 0.55],
		),
		"beyond-gate": look(
			"Beyond the gates, on the way to the platforms",
			[open, 0.62],
			[0, 0.55],
		),
		"hall-middle-beside": look(
			"There too, within reach of whoever is at `hall-middle`",
			[wait - 0.2, middle],
			[0, -0.55],
		),
		"hall-middle": look(
			"In the middle of the hall, facing whoever watches",
			[wait + 0.75, middle],
			[0, -0.55],
		),
		"hall-side": look(
			"In the waiting room, further from the gates",
			[wide / 2 - thick - 1.75, middle + 0.25],
			[-0.55, 0],
		),
		...by.marks,
	};
	const bounds: Rect = {
		x: [office - 0.1, wide / 2],
		z: [-deep, 1.6],
	};
	const local = straight(at);
	const inner = (rect: Rect): Rect => rectOut(local, rect);
	const blocks: Block[] = [
		...moved(local, own),
		// (Nobody goes round the house.)
		...[
			{ x: [office - 0.1, house.gate[0]], z: [0, 1.6] } as const,
			{ x: [house.gate[1], wide / 2], z: [0, 1.6] } as const,
		].map((it) => ({ ...inner(it), low: true as const })),
		...moved(put, standing(plan)),
	];
	const ground = inner(bounds);
	const free = freeAt(ground, blocks);
	const ways = waysIn(marks, ground, free);
	if (!ways) return undefined;
	const floor = level(marks["hall-middle"]!.at);
	const eyes = (up: number) =>
		Array.from({ length: 14 }, (_, k) => {
			const [x, z] = at(
				office + 0.5 + ((wide / 2 - thick - 0.9 - office) * k) / 13,
				0.3 + thick - deep,
			);
			return [x, floor + up, z] as const;
		});
	const face = (name: string) => {
		const { at, spot } = marks[name]!;
		return Math.atan2(spot[0] - at[0], spot[1] - at[1]);
	};
	const near = (names: readonly string[], front: number, aims?: number) =>
		close(names, marks, front, free, level, blocks, aims);
	return {
		plan,
		put,
		instead,
		stage: {
			marks: fallen(marks, free, level),
			places: {
				"bench-middle": {
					means: "On the bench, between those two seats",
					by: ["bench", "bench-beside"],
					at: by.middle,
					high: SEAT.high,
				},
			},
			seats: by.seats!,
			ways,
			narrow: true,
			reach: [
				["hall-middle", "hall-middle-beside"],
				["bench", "bench-beside"],
			],
			streams: {},
			shots: {
				wide: {
					means:
						"All of the hall: the gates, the ticket window and the benches",
					...whole([...eyes(1.6), ...eyes(1.9)], marks, level, blocks),
				},
				medium: {
					means: "Close to the two in the middle of the hall",
					...near(["hall-middle", "hall-middle-beside"], 0),
				},
				"at-the-gates": {
					means: "Whoever is before the gates, from the side",
					...near(["before-gate"], face("before-gate") - 0.9),
				},
				"at-the-ticket-window": {
					means: "Whoever is at the ticket window, from the side",
					...near(["ticket-window"], face("ticket-window") - 1.1),
				},
				"at-the-door": {
					means: "Whoever has come in by the door",
					...near(["inside-door"], face("inside-door") - 0.6),
				},
				"at-the-bench": {
					means: "Close to those at `bench` and beside them",
					...near(["bench", "bench-beside"], 0, 0.9),
				},
				above: {
					means: "All the marks from high up: who is where",
					...whole(eyes(Math.min(3, high - 0.35)), marks, level, blocks),
				},
			},
			opening: "wide",
		},
	};
});
/** From the house's own frame straight to the stage. */
const straight = (at: Drawn["at"]): Put => {
	const [x, z] = at(0, 0);
	return { x, z, turn: Math.PI };
};

export const frontStage = housed(({ plan, instead }) => {
	const steps = plan.flights.find(
		({ on, kind, asked }) =>
			on < 0 && kind === "stairs" && Number(asked.rise) < 2,
	);
	const own = steps && understood(stairsValues, steps.asked);
	const run = own ? treadsOf(own).at(-1)!.far : 0;
	const { house, at, put, level } = drawn(plan, ({ deep }) => [
		0,
		-deep - APRON - run - 2.4,
	]);
	const { deep, wide } = house;
	const foot = -deep - APRON - run;
	const look = (means: string, [x, z]: P, [dx, dz]: P): Mark => ({
		means,
		at: [x, z],
		spot: [x + dx, z + dz],
	});
	const [, porch] = at(0, -deep - 0.95);
	const [, low] = at(0, foot);
	const found = plan.fittings.find(
		({ kind, on }) => kind === "bench" && on < 0,
	);
	const [bx, bz] = found
		? ((): P => {
				const [a, b] = into(
					{ x: house.at[0], z: house.at[2], turn: house.turn },
					[found.x, found.z],
				);
				return at(a, b);
			})()
		: [wide / 2 - 1.5, porch];
	// (The one to the left of whoever watches.)
	const by = seated(
		{ at: [-Math.abs(bx), bz], turn: 0 },
		"beside the steps of the station",
	);
	const marks: StagePlan["marks"] = {
		forecourt: look("On the place before the station", [-0.5, 0.7], [0, 0.55]),
		"forecourt-beside": look(
			"There too, within reach of whoever is at `forecourt`",
			[0.45, 0.7],
			[0, 0.55],
		),
		"forecourt-left": look(
			"On the place before the station, some way to the left",
			[-4.1, 1.1],
			[0, 0.55],
		),
		"forecourt-right": look(
			"On the place before the station, some way to the right",
			[4.1, 1.1],
			[0, 0.55],
		),
		"steps-foot": look(
			"At the foot of the steps up to the station",
			[1.35, low + 0.75],
			[0, 0.55],
		),
		door: look(
			"Before the station's door, at the top of its steps",
			[-1.35, porch],
			[0, 0.55],
		),
		"door-beside": look(
			"There too, within reach of whoever is at `door`",
			[-0.4, porch],
			[0, 0.55],
		),
		...by.marks,
	};
	const local = straight(at);
	const half = (own?.wide ?? 0) / 2;
	const middle = at(0, 0)[0];
	const rail = (x: number): Block => ({
		x: [middle + x - 0.06, middle + x + 0.06],
		z: [porch - 0.95, low + 0.3],
		low: true,
	});
	const blocks: Block[] = [
		...moved(put, standing(plan)),
		{ ...rectOut(local, { x: [-wide / 2, wide / 2], z: [-deep, 0] }) },
		// (What the steps lead up to has edges to both sides.)
		...(own
			? [
					rail(-half),
					rail(half),
					...(own.wide > 4
						? [{ ...rail(0), z: [low - run, low + 0.3] as P }]
						: []),
					...[-1, 1].map((s): Block => ({
						x:
							s < 0 ? [middle - 8, middle - half] : [middle + half, middle + 8],
						z: [porch - 1, porch + 0.95],
						low: true,
					})),
				]
			: []),
	];
	const side = Math.max(8, Math.abs(bx) + 2.2);
	const ground: Rect = { x: [-side, side], z: [porch - 0.95, 4] };
	const free = freeAt(ground, blocks);
	const climbed: Rect | undefined = own && {
		x: [middle - half, middle + half],
		z: [low - run, low],
	};
	const roomy = waysIn(marks, ground, free, { wide: true, steps: climbed });
	const ways = roomy ?? waysIn(marks, ground, free, { steps: climbed });
	if (!ways) return undefined;
	const near = (names: readonly string[], aims?: number) =>
		close(
			names,
			marks,
			0,
			freeAt({ x: [-side - 1, side + 1], z: [porch - 1, 9] }, blocks),
			level,
			blocks,
			aims,
		);
	const far = [-2.5, -1.5, 0, 1.5, 2.5];
	return {
		plan,
		put,
		instead,
		stage: {
			marks: fallen(marks, free, level),
			places: {
				"bench-middle": {
					means: "On the bench, between those two seats",
					by: ["bench", "bench-beside"],
					at: by.middle,
					high: SEAT.high,
				},
			},
			seats: by.seats!,
			ways,
			...(!roomy && { narrow: true }),
			reach: [
				["forecourt", "forecourt-beside"],
				["door", "door-beside"],
				["bench", "bench-beside"],
			],
			streams: {},
			shots: {
				wide: {
					means: "The station's front, and all of the place before it",
					...holding(
						{ eye: [-1.6, 2.3, 9.6], to: [0, 2.35, -6], fov: 42 },
						marks,
						level,
					),
				},
				medium: {
					means: "Closer to the two in the middle of the place",
					...near(["forecourt", "forecourt-beside"]),
				},
				"at-the-door": {
					means: "Close to those at `door`",
					...near(["door", "door-beside"]),
				},
				"at-the-steps": {
					means: "Whoever is at the foot of the steps",
					...near(["steps-foot"]),
				},
				"at-the-bench": {
					means: "Close to those at `bench` and beside them",
					...near(["bench", "bench-beside"], 0.9),
				},
				above: {
					means: "All the marks from high up: who is where",
					...whole(
						far.map((x) => [x, 6.6, 9] as const),
						marks,
						level,
						blocks.map((it) => ({ ...it, low: true as const })),
						42,
					),
				},
			},
			opening: "wide",
		},
	};
});
