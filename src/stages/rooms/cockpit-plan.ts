/**
 * Where one may stand, sit, go and look from in a cockpit (../../rooms/cockpit). The two who fly it sit facing whoever
 * watches, who looks in over the panel from where the nose would be; or one looks past them from the way in, at the sky.
 */
import { mended } from "../../algorithms/values";
import type { Spot, StagePlan, Way } from "../../play";
import {
	buildCockpit,
	type Cockpit,
	cockpitAsked,
	cockpitValues,
	CONSOLE,
	LEDGE,
	LOCKER,
} from "../../rooms/cockpit";
import { plansByName } from "../plans";

/** How far each of the two seats is from the middle, and how far behind where one stands before it. */
const [ASIDE, BEHIND] = [0.54, 0.5] as const;
const PILOTS = 0.75;
/** Where one lays something on the ledge from there. */
const ON_LEDGE = PILOTS + 0.63;

const marks = (half: number) =>
	({
		captain: {
			means:
				"Before the captain's seat, on the right; what lies there lies on the ledge over the panel",
			at: [ASIDE, PILOTS],
			spot: [ASIDE, ON_LEDGE],
			high: LEDGE(half)[1][1],
			tight: true,
		},
		"first-officer": {
			means: "The same on the left, within reach of `captain`",
			at: [-ASIDE, PILOTS],
			spot: [-ASIDE, ON_LEDGE],
			high: LEDGE(half)[1][1],
			tight: true,
		},
		"behind-the-seats": {
			means: "Behind the captain's seat, where one talks to whoever flies",
			at: [0.52, -0.62],
			spot: [0, -0.34],
			tight: true,
		},
		observer: {
			means: "Before the third seat, behind the first officer's",
			at: [-0.95, -0.78],
			spot: [-0.95, -0.24],
			tight: true,
		},
		"by-the-locker": {
			means: "At a cupboard by the door; what lies there lies on top of it",
			at: [half - 0.93, -1.4],
			spot: [half - 0.32, -1.4],
			high: LOCKER(half)[1][1],
			tight: true,
		},
		"inside-door": {
			means: "Just inside the door to the cabin",
			at: [-0.1, -1.76],
			spot: [-0.1, -1.2],
			tight: true,
		},
	}) as const satisfies StagePlan["marks"];
type Name = keyof ReturnType<typeof marks>;

/** What one goes by on the way to the two in front: into the way between their seats, and round the corner of one. */
const lanes: Partial<Record<Name, readonly Spot[]>> = {
	captain: [
		[-0.02, -0.12],
		[0, 0.48],
		[0.21, 0.68],
	],
	"first-officer": [
		[-0.02, -0.12],
		[0, 0.48],
		[-0.21, 0.68],
	],
};
const own: Readonly<Record<string, readonly Spot[]>> = {
	"captain first-officer": [
		[0.21, 0.68],
		[0, 0.61],
		[-0.21, 0.68],
	],
	"by-the-locker inside-door": [],
	"observer by-the-locker": [
		[-0.55, -0.84],
		[-0.04, -1.08],
	],
	"behind-the-seats observer": [],
	"behind-the-seats inside-door": [[0, -1.05]],
	"behind-the-seats by-the-locker": [],
	"observer inside-door": [
		[-0.55, -0.88],
		[-0.36, -1.16],
	],
};
/** From the locker one goes between whoever is at the door and whoever is behind the seats. */
const LOCKERS: readonly Spot[] = [
	[0.2, -1.19],
	[-0.04, -0.62],
];
const between = (a: Name, b: Name): readonly Spot[] => {
	const known = own[`${a} ${b}`];
	if (known) return known;
	// (The first of the two sits in front.)
	const lane = lanes[a]!.toReversed();
	return b === "by-the-locker" ? [...lane, ...LOCKERS.toReversed()] : lane;
};

/** What a panel of the usual stage is: `asked` has been put right. */
function staged(built: Cockpit): StagePlan {
	const { wide, cover } = built.own;
	const half = wide / 2;
	const at = marks(half);
	const names = Object.keys(at) as Name[];
	const ways = names.flatMap((a, i) =>
		names.slice(i + 1).map((b): Way => {
			const by = between(a, b);
			return { between: [a, b], ...(by.length && { by }) };
		}),
	);
	const seat = (
		means: string,
		by: Name,
		values: Readonly<Record<string, number | string>>,
	) => ({
		means,
		by: [by] as const,
		at: [at[by].at[0], at[by].at[1] - BEHIND] as const,
		yaw: Math.PI,
		prop: "drivingseat",
		values: { cover, ...values },
	});
	return {
		version: 1,
		means:
			"The cockpit of an aeroplane high over the clouds: two seats, each with a yoke, a panel under the windows, a third seat, and a door to the cabin. The aeroplane is not seen from outside",
		marks: at,
		places: {
			console: {
				means:
					"On the console between the two seats, within reach of both as they sit",
				by: ["captain", "first-officer"],
				at: [0, CONSOLE[0][2] + 0.11],
				high: CONSOLE[1][1],
				closed: true,
			},
		},
		fixtures: {
			"captains-seat": seat(
				"The captain's seat, with a yoke: whoever sits there may `drive`",
				"captain",
				{ wheel: "yoke", back: 0.56 },
			),
			"first-officers-seat": seat("The same beside it", "first-officer", {
				wheel: "yoke",
				back: 0.56,
			}),
			"observers-seat": seat("The third seat", "observer", {
				wheel: "none",
				back: 0.46,
			}),
		},
		ways,
		narrow: true,
		reach: [["captain", "first-officer"]],
		streams: {},
		shots: {
			wide: {
				means:
					"All of it from the panel: the faces of those who fly, and the door behind them",
				eye: [0, 1.62, 3.42],
				to: [0, 0.99, 0],
				fov: 44,
			},
			medium: {
				means: "Close to the two who fly, from before them",
				eye: [0, 1.5, 3.1],
				to: [0, 1.2, 0.4],
				fov: 36,
			},
			"from-the-door": {
				means:
					"From the way in: the backs of those who fly, and the sky before them",
				eye: [-0.28, 1.74, -3.1],
				to: [0.02, 1.14, 1.2],
				fov: 40,
			},
			"over-the-console": {
				means: "From behind the seats, down onto hands, yokes and the panel",
				eye: [0.02, 1.62, -0.55],
				to: [0, 0.68, 1.16],
				fov: 52,
			},
			"to-the-door": {
				means:
					"From between the seats back to the door, the third seat and the cupboard",
				eye: [0, 1.52, 0.36],
				to: [-0.02, 1.08, -1.7],
				fov: 54,
			},
			above: {
				means: "All the marks from high up",
				eye: [0, 7.2, 0.9],
				to: [0, 0, -0.42],
				fov: 36,
			},
		},
		opening: "wide",
		within: { walls: built.plan.outline, stands: [] },
	};
}

export type CockpitStage = { built: Cockpit; stage: StagePlan };
/** Those that have been asked for: a page asks for the same one again and again. */
const known = new Map<string, CockpitStage>();
const KEPT = 20;
/** The cockpit that is asked for, and the stage that it makes. What is not to be had is put right, or left out. */
export function cockpitFor(
	asked: Readonly<Record<string, unknown>> = {},
): CockpitStage {
	const own = cockpitAsked(mended(cockpitValues, asked));
	const key = JSON.stringify(own);
	const before = known.get(key);
	if (before) return before;
	const built = buildCockpit(own);
	const it = {
		built,
		stage: { ...staged(built), values: cockpitValues, as: stageAs },
	};
	if (known.size >= KEPT) known.delete(known.keys().next().value!);
	known.set(key, it);
	return it;
}
const stageAs = (asked: Readonly<Record<string, unknown>>) =>
	cockpitFor(asked).stage;

export const cockpitStages = plansByName(["cockpit"], () => cockpitFor().stage);
