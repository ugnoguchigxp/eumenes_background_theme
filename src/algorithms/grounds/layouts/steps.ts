/** A broad flight of steps up to a terrace, with a landing half way: a stage under the open sky. */
import {
	avenue,
	corners,
	type Drawn,
	rowAt,
	ring,
	strewn,
	withWays,
} from "./kind";

const [HALF, BACK] = [17, -32] as const;
const drawn: Drawn = {
	means:
		"Broad steps up to a terrace, with a landing half way: those above are seen over those below, as on a stage",
	marks: {
		foot: {
			means: "At the foot of the steps",
			at: [-0.48, 1.5],
			spot: [-0.48, 2.1],
		},
		"foot-beside": {
			means: "At the foot too, within reach of whoever is at `foot`",
			at: [0.48, 1.5],
			spot: [0.48, 2.1],
		},
		"foot-left": {
			means: "At the foot of the steps, to the left",
			at: [-3.4, 1.6],
			spot: [-3.4, 2.2],
		},
		"foot-right": {
			means: "At the foot of the steps, to the right",
			at: [3.4, 1.6],
			spot: [3.4, 2.2],
		},
		landing: {
			means: "On the landing half way up, higher than those at the foot",
			at: [-2.5, -3.65],
			spot: [-2.5, -3.05],
		},
		"landing-beside": {
			means: "On the landing too, within reach of whoever is at `landing`",
			at: [-1.54, -3.65],
			spot: [-1.54, -3.05],
		},
		top: {
			means: "At the top of the steps, over all the others",
			at: [0.9, -8.2],
			spot: [0.9, -7.6],
		},
		"top-beside": {
			means: "At the top too, within reach of whoever is at `top`",
			at: [1.86, -8.2],
			spot: [1.86, -7.6],
		},
	},
	seats: {},
	reach: [
		["foot", "foot-beside"],
		["landing", "landing-beside"],
		["top", "top-beside"],
	],
	shots: {
		wide: {
			means: "The steps with all who are on them, up to the terrace",
			eye: [0, 2, 9.8],
			to: [0, 2.8, -2],
			fov: 42,
		},
		medium: {
			means: "Closer to those at the foot of the steps",
			eye: [0.5, 1.5, 6.3],
			to: [0, 1.25, 1.5],
			fov: 30,
		},
		"on-the-landing": {
			means: "Close to those on the landing, from a little below",
			eye: [-1.4, 1.9, 0.6],
			to: [-2.02, 2, -3.5],
			fov: 34,
		},
		"at-the-top": {
			means: "Close to those at the top, from below them",
			eye: [0.7, 2.3, -3.9],
			to: [1.38, 2.75, -8.2],
			fov: 34,
		},
		"at-the-left": {
			means: "Close to who is at the foot to the left",
			eye: [-2.2, 1.5, 5.6],
			to: [-3.4, 1.2, 1.6],
			fov: 32,
		},
		"at-the-right": {
			means: "Close to who is at the foot to the right",
			eye: [2.2, 1.5, 5.6],
			to: [3.4, 1.2, 1.6],
			fov: 32,
		},
		above: {
			means: "All the marks from high up: who is where",
			eye: [0, 9.5, 8.6],
			to: [0, 0.9, -3],
			fov: 50,
		},
	},
	stairs: {
		least: 1.44,
		most: 1.44,
		tread: 0.36,
		flights: [
			{ from: -0.5, share: 0.5 },
			{ from: -5, share: 0.5 },
		],
		half: 8,
	},
	ends: 1.5 - BACK,
	paved: (x, z) => Math.min(HALF + 1.5 - Math.abs(x), z - BACK + 1.5, 16 - z),
	rows: {
		back: { from: [-HALF + 0.5, BACK], to: [HALF - 0.5, BACK] },
		left: { from: [-HALF, -8.4], to: [-HALF, BACK - 1] },
		right: { from: [HALF, BACK - 1], to: [HALF, -8.4] },
	},
	edges: {
		back: { from: [-HALF, BACK + 1], to: [HALF, BACK + 1] },
		left: { from: [-HALF, -8.4], to: [-HALF, BACK + 1] },
		right: { from: [HALF, BACK + 1], to: [HALF, -8.4] },
	},
	room: { half: HALF - 1.2, back: BACK + 1.6, front: 7 },
	stands: {
		avenue: avenue(9.6, 1.4, 5.4, 5),
		row: rowAt(-17.5, 5, 5),
		corners: corners(9.6, -8.6, -19),
		ring: ring([0, -16.5], 8.4, 7),
		grove: strewn([-10.6, -14], 3.4, 6, 6),
		scattered: strewn([0, -15.5], 12, 9, 9),
		single: [[7.4, -13.5]],
	},
	lamps: {
		row: rowAt(-12.6, 6, 4),
		avenue: [
			[-8.7, 0.6],
			[8.7, 0.6],
			[-8.7, -4],
			[8.7, -4],
			[-6.6, -8.6],
			[6.6, -8.6],
		],
		corners: corners(8.7, 0.6, -8.4),
	},
	centre: [-1.6, -15.6],
	benches: [
		{ at: [-5.2, -10.2], turn: 0.3 },
		{ at: [5.6, -10.4], turn: -0.3 },
		{ at: [-10.4, -11], turn: 0.9 },
		{ at: [10.4, -11], turn: -0.9 },
		{ at: [-6.4, -16], turn: 0.4 },
		{ at: [6.4, -16], turn: -0.4 },
	],
	bins: [
		[-6.6, -9.9],
		[7, -10.1],
		[-11.6, -9.6],
		[11.6, -9.6],
		[-8, -16.4],
		[8, -16.4],
	],
	planters: [
		[-7.4, -7.5],
		[7.4, -7.5],
		[-7.4, 0.5],
		[7.4, 0.5],
		[-3.8, -10.8],
		[4.2, -11],
	],
	bollards: [-6, -3.6, -1.2, 1.2, 3.6, 6].map((x) => [x, -20.5]),
	tables: [
		[8.4, -13],
		[-8.4, -13.2],
		[10.8, -16],
		[-10.8, -16.4],
		[5.4, -19],
		[-5.4, -19.2],
	],
};
export const steps = withWays(drawn, [
	[0.3, -2.8],
	[-4.45, -7.35],
]);
