/**
 * Where one stands, goes and looks from on a platform. It is seen from over the rails, which lie before it on the side of +z. One
 * stands before the first row of columns, and the station is shifted along for these not to stand in anybody's way.
 */
import {
	type Fitting,
	GROUND,
	planned,
	SEAT,
	type StationPlan,
} from "../../algorithms/station";
import type { StagePlan } from "../../play";
import {
	close,
	fallen,
	freeAt,
	type Mark,
	moved,
	standing,
	waysIn,
	type Block,
} from "./places";
import { type Put, heightsOn } from "./put";

/** Metres behind the platform's edge: where one stands, and where things are put down before one. */
const [ROW, BEFORE] = [-1.55, -1];
const along = (means: string, x: number): Mark => ({
	means,
	at: [x, ROW],
	spot: [x, BEFORE],
});
const row = {
	"platform-left": along(
		"On the platform, some way along it to the left",
		-4.9,
	),
	waiting: along("On the platform, where one waits for the train", -2.6),
	"waiting-beside": along(
		"On the platform too, within reach of whoever is at `waiting`",
		-1.65,
	),
	"train-door": along("On the platform, where a train's door would open", 1.65),
	"train-door-beside": along(
		"On the platform too, within reach of whoever is at `train-door`",
		2.6,
	),
	"platform-right": along(
		"On the platform, some way along it to the right",
		4.9,
	),
} satisfies StagePlan["marks"];
/** So much room each of them has to all sides, at the least. */
const ROOM = 0.34;
/** Two seats of a bench that are not next to each other are sat on. */
const [ONE, OTHER] = [SEAT.at[0], SEAT.at[2]] as const;
/** From the middle of a bench to the feet of whoever sits there. */
const FEET = 0.43;

export type Played = {
	plan: StationPlan;
	put: Put;
	stage: Omit<StagePlan, "version" | "means" | "values" | "as">;
	/** What is made otherwise than it was asked for, and how it is. */
	instead: Record<string, string | number>;
};

/** The platform that has rails before it, on the side of those who watch: there may be another one beyond these, where they are. */
const playedOn = ({ platforms }: StationPlan) =>
	platforms.findIndex(({ rails }) => rails.front);

/** What of a platform is played on, if that much of it has its middle there: and whether each has room who stands in a row. */
function shifted(plan: StationPlan, blocks: readonly Block[], shift: number) {
	const put: Put = { x: -shift, z: 0, turn: 0 };
	const { back, high } = plan.platforms[playedOn(plan)]!;
	const ground = { x: [-6.7, 6.7], z: [back + 0.05, -0.5] } as const;
	const own = moved(put, blocks);
	const free = freeAt(ground, own);
	const roomy = Object.values(row).every(({ at }) => free(at) >= ROOM);
	return { put, back, high, ground, blocks: own, free, roomy };
}
/** The marks by a bench there, if one gets to all of them. */
function byBench(
	plan: StationPlan,
	{ x, z }: Fitting,
	shift: number,
	{ put, back, high, ground, blocks, free }: ReturnType<typeof shifted>,
) {
	const [left, right] = [x - shift + ONE, x - shift + OTHER];
	const by = (means: string, at: number, aside: number): Mark => ({
		means,
		at: [at, z + FEET],
		// (Beside the feet of whoever sits there, and off the way to them.)
		spot: [at + aside, z + FEET + 0.4],
	});
	const marks = {
		...row,
		bench: by("Before the bench, behind all the others", left, -0.38),
		"bench-beside": by(
			"Before the same bench, within reach of whoever is at `bench`",
			right,
			0.38,
		),
	};
	const roomy = waysIn(marks, ground, free, { wide: true });
	const ways = roomy ?? waysIn(marks, ground, free);
	if (!ways) return undefined;
	const heights = heightsOn(plan, put);
	const level = (at: readonly [number, number]) => heights(at) - high;
	const top = high - GROUND;
	const seat = (means: string, name: string, at: number) => ({
		means,
		by: name,
		kind: "chair" as const,
		at: [at, z + SEAT.z] as const,
		high: SEAT.high,
	});
	const stage: Played["stage"] = {
		marks: fallen(marks, free, level),
		places: {
			"bench-middle": {
				means: "On the bench, between those two seats",
				by: ["bench", "bench-beside"],
				at: [(left + right) / 2, z + 0.13],
				high: SEAT.high,
			},
		},
		seats: {
			"bench-seat": seat("On the bench", "bench", left),
			"bench-seat-beside": seat(
				"On the bench, one seat further on",
				"bench-beside",
				right,
			),
		},
		ways,
		...(!roomy && { narrow: true }),
		reach: [
			["waiting", "waiting-beside"],
			["train-door", "train-door-beside"],
			["bench", "bench-beside"],
		],
		streams: {},
		shots: {
			wide: {
				means: "All of the platform that is played on, from over the rails",
				eye: [0, top + 1.9, 8.4],
				to: [0, top + 1.45, ROW],
				fov: 38,
			},
			medium: {
				means: "Closer to those who wait in the middle",
				eye: [0, top + 1.55, 5.35],
				to: [0, top + 1.05, ROW],
				fov: 34,
			},
			"at-waiting": {
				means: "Close to those at `waiting`",
				eye: [-1.4, top + 1.5, 2.35],
				to: [-2.15, top + 1.12, ROW],
				fov: 34,
			},
			"at-the-train-door": {
				means: "Close to those at `train-door`",
				eye: [1.4, top + 1.5, 2.35],
				to: [2.15, top + 1.12, ROW],
				fov: 34,
			},
			"at-the-bench": {
				means: "Close to those at `bench` and beside them",
				...close(
					["bench", "bench-beside"],
					marks,
					0,
					freeAt({ x: ground.x, z: [back, 3] }, blocks),
					() => top,
					blocks,
					0.9,
				),
			},
			"along-the-platform": {
				means: "Down the platform and the rails, from its left",
				eye: [-10.4, top + 1.7, 1.5],
				to: [0, top + 1, ROW + 0.4],
				fov: 40,
			},
			above: {
				means: "All the marks from high up: who is where",
				eye: [0, top + 3.7, 6.3],
				to: [0, top + 0.2, ROW - 0.9],
				fov: 45,
			},
		},
		opening: "wide",
	};
	return { put, stage };
}

/** So wide a platform has its first columns behind those who stand on it: beside rails on one side, and between two. */
const WIDE = { side: 6.5, facing: 6.5, island: 9, terminus: 9 } as const;
/** What gives way, one after the other, where people do not find a place among all of it. */
const LESS: readonly Readonly<Record<string, string | number>>[] = [
	{},
	{ kiosk: 0, vending: 0 },
	{ kiosk: 0, vending: 0, stairs: 1, stairWay: "right" },
	{ kiosk: 0, vending: 0, exit: "level", crossing: "boards" },
	{ kiosk: 0, vending: 0, exit: "level", crossing: "boards", covered: 0 },
];
const TRIES = 8;
export function platformStage(
	given: Readonly<Record<string, unknown>>,
	seed: number,
): Played {
	const first = planned(given, seed).asked;
	const least = {
		wide: Math.max(first.wide, WIDE[first.laid]),
		benches: Math.max(first.benches, 1),
	};
	for (const less of LESS) {
		const plan = planned({ ...given, ...least, ...less }, seed);
		// (The benches in the middle first, and those that stand in the middle of what is seen.)
		const tries = plan.fittings
			.filter(
				({ kind, on, turn }) =>
					kind === "bench" && on === playedOn(plan) && !turn,
			)
			.flatMap((bench) =>
				Array.from({ length: 37 }, (_, k) => {
					const off = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.1;
					return {
						bench,
						shift: bench.x + off,
						bad: Math.abs(off) + Math.abs(bench.x) * 0.1,
					};
				}),
			)
			.toSorted((a, b) => a.bad - b.bad);
		const blocks = standing(plan);
		let asked = 0;
		for (const { bench, shift } of tries) {
			const here = shifted(plan, blocks, shift);
			if (!here.roomy) continue;
			// (It takes long to find that there is no way, and where the first have none the others seldom do.)
			if (++asked > TRIES) break;
			const found = byBench(plan, bench, shift, here);
			if (found)
				return {
					plan,
					...found,
					instead: { ...lesser(least, first), ...less },
				};
		}
	}
	throw new Error("a platform where nobody has a place to stand");
}
const lesser = <T extends Record<string, string | number>>(
	now: T,
	was: Readonly<Record<keyof T, string | number>>,
) => Object.fromEntries(Object.entries(now).filter(([k, v]) => was[k] !== v));
