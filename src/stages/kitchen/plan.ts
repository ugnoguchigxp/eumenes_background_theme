/** Where one may stand, go and look from in a kitchen of today. One looks in from +z, through the wall that is there. */
import type { Spot, StagePlan, Way } from "../../play";

/** How high the counter, the bars of the stove that stands on it, and the table are. */
export const [COUNTER, BARS, TABLE] = [0.85, 0.92, 0.72] as const;

const marks = {
	door: {
		means: "Just inside the door to the hall, beside the switch of the light",
		at: [-1.76, -0.18],
		spot: [-1.18, -0.25],
	},
	sink: {
		means:
			"Before the sink, under the window; what lies there lies on bars over it",
		at: [-0.55, -1.09],
		spot: [-0.55, -1.6],
		high: COUNTER,
	},
	cooker: {
		means:
			"Before the stove, where one cooks; what lies there stands over its fire",
		at: [0.81, -1.08],
		spot: [0.81, -1.65],
		high: BARS,
	},
	"by-the-fridge": {
		means: "Before the fridge",
		at: [1.48, -0.6],
		spot: [1.48, -1.1],
	},
	dining: {
		means: "Behind the dining table, facing whoever watches",
		at: [0, 0.12],
		spot: [0, 0.69],
		high: TABLE,
	},
	"dining-beside": {
		means: "Behind the same table, within reach of whoever is at `dining`",
		at: [0.92, 0.12],
		spot: [0.68, 0.67],
		high: TABLE,
	},
	"dining-end": {
		means: "At the left end of the same table, from the side",
		at: [-0.9, 0.92],
		spot: [-0.4, 0.92],
		high: TABLE,
	},
} as const satisfies StagePlan["marks"];
type Name = keyof typeof marks;

/** What one goes by from each: between the counter and those at the table. */
const lanes: Readonly<Record<Name, readonly Spot[]>> = {
	door: [[-1.2, -0.48]],
	sink: [[-0.5, -0.5]],
	cooker: [[0.75, -0.5]],
	"by-the-fridge": [],
	dining: [[0, -0.48]],
	"dining-beside": [[0.86, -0.48]],
	"dining-end": [
		[-1.1, 0.22],
		[-0.75, -0.42],
	],
};
const names = Object.keys(marks) as Name[];
const ways = names.flatMap((a, i) =>
	names.slice(i + 1).map((b): Way => ({
		between: [a, b],
		// (Straight on from the door to the end of the table.)
		by:
			a === "door" && b === "dining-end"
				? []
				: [...lanes[a], ...lanes[b].toReversed()],
	})),
);

export const kitchen: StagePlan = {
	version: 1,
	means:
		"The kitchen of a small house of today: a counter with a sink and a stove under a window, a fridge, and a dining table",
	marks,
	places: {
		"counter-left": {
			means: "On the counter, to the right of the sink",
			by: ["sink"],
			at: [-0.24, -1.5],
			high: COUNTER,
			closed: true,
		},
		"counter-right": {
			means: "On the counter, to the left of the stove",
			by: ["cooker"],
			at: [0.45, -1.5],
			high: COUNTER,
			closed: true,
		},
		"table-middle": {
			means: "On the table, between `dining` and `dining-beside`",
			by: ["dining", "dining-beside"],
			at: [0.42, 0.62],
			high: TABLE,
		},
		"table-corner": {
			means: "On the table, between `dining` and `dining-end`",
			by: ["dining-end", "dining"],
			at: [-0.3, 0.62],
			high: TABLE,
		},
	},
	fixtures: {
		tap: {
			means: "The tap over the sink",
			by: ["sink"],
			at: [-0.78, -1.934],
			high: COUNTER,
			closed: true,
			yaw: Math.PI,
			prop: "tap",
		},
		fire: {
			means: "The fire of the stove, under what stands on it",
			by: ["cooker"],
			at: [0.95, -1.56],
			high: COUNTER,
			closed: true,
			yaw: Math.PI,
			prop: "hob",
		},
		icebox: {
			means: "The fridge, with food in it",
			by: ["by-the-fridge"],
			at: [1.6, -1.68],
			yaw: Math.PI,
			prop: "fridge",
		},
		light: {
			means: "The light under the ceiling, by its switch at the door",
			by: ["door"],
			at: [-2.2, 0.12],
			high: 1.1,
			yaw: -Math.PI / 2,
			prop: "toggle",
			on: ["evening", "night"],
		},
	},
	ways,
	reach: [["dining", "dining-beside"]],
	streams: {},
	shots: {
		wide: {
			means: "All of the room",
			eye: [0, 1.45, 5.2],
			to: [0, 0.95, -1],
			fov: 40,
		},
		medium: {
			means: "Close to whoever is behind the table",
			eye: [0.4, 1.4, 3.62],
			to: [0.4, 1.02, 0.12],
			fov: 34,
		},
		counter: {
			means:
				"Along the counter, from the side: what is done at the sink and the stove",
			eye: [-1.95, 1.5, -1.0],
			to: [0.3, 0.98, -1.35],
			fov: 42,
		},
		stovetop: {
			means: "Down onto the stove: what stands on it, its fire, and hands",
			eye: [-0.02, 1.36, -1.2],
			to: [0.86, 0.95, -1.56],
			fov: 40,
		},
		tabletop: {
			means: "Down onto the table: what lies there, and hands",
			eye: [0.15, 1.75, 2.32],
			to: [0.12, 0.72, 0.62],
			fov: 40,
		},
		"into-the-fridge": {
			means: "Past whoever is at the fridge: what is in it, once it is open",
			eye: [0.3, 1.55, 0.5],
			to: [1.55, 1.08, -1.5],
			fov: 36,
		},
		above: {
			means: "All the marks from high up: who is where",
			eye: [0, 5.6, 3],
			to: [0, 0, -0.35],
			fov: 42,
		},
	},
	opening: "wide",
};
