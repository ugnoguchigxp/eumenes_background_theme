/**
 * A court closed in by houses on all four sides, with a stable in its corner, and a tent of canvas put up in such a one.
 * Both are played round a horse, that stands in the middle and is walked round: it is seen from any side.
 */
import { type Drawn, type Layout, type Spot, withWays } from "./kind";

/** Where the horse stands, and which way it looks: to the front, and to the right of whoever watches. */
const [RING, LOOKS] = [[0.9, -0.4], 0.65] as const;
const [C, S] = [Math.cos(LOOKS), Math.sin(LOOKS)];
/** A place as the horse has it: so far to its left, and so far ahead. */
const by = (left: number, ahead: number): Spot => [
	RING[0] + left * C + ahead * S,
	RING[1] - left * S + ahead * C,
];
/** Where something alive stands that looks so: nobody else does. */
const stood = (means: string, [x, z]: Spot, yaw: number) => ({
	means,
	at: [x - Math.sin(yaw), z - Math.cos(yaw)] as const,
	spot: [x, z] as const,
	alone: true as const,
});
const HEAD = by(0, 1.35);
const FOOT = by(-0.16, 0.62);
/** The card on its easel stands there, turned to the horse. */
const EASEL = by(0.25, 2.75);

const round = {
	marks: {
		ring: stood(
			"In the middle: for a horse, turned half to those who watch",
			RING,
			LOOKS,
		),
		"by-the-horse": {
			means:
				"At its right shoulder, by the foot it strikes with: whoever asks it",
			at: by(-1.02, 0.5),
			spot: FOOT,
		},
		"by-the-horse-beside": {
			means: "A step behind that, within reach",
			at: by(-1.8, 0.15),
			spot: by(-0.9, 0.9),
		},
		"facing-the-horse": {
			means: "Before its head, to its left: whoever looks at it",
			at: by(0.95, 2.95),
			spot: HEAD,
		},
		"before-the-horse": {
			means: "At its feet: what it is shown lies there",
			at: by(-1.25, 2.2),
			spot: by(-0.35, 1.75),
		},
		easel: {
			means: "What stands before it, turned to it alone",
			at: by(0.25, 2.1),
			spot: by(0.25, 1.5),
			alone: true as const,
		},
		"behind-the-easel": {
			means: "Behind that: one does not see what is on it",
			at: by(0.3, 3.7),
			spot: by(0.25, 2.9),
		},
		"behind-the-easel-beside": {
			means: "Next to them",
			at: by(1.75, 3.35),
			spot: by(0.8, 2.9),
		},
	},
	reach: [["by-the-horse", "by-the-horse-beside"]] as const,
	/** (What stands there is about as long and as wide as that.) */
	keeps: [
		...[-1.05, -0.55, 0, 0.55, 1.05, 1.5].map((ahead) => ({
			at: by(0, ahead),
			round: ahead > 1.2 ? 0.5 : 0.66,
		})),
		{ at: EASEL, round: 0.4 },
	],
	turns: [
		by(-1.5, -2),
		by(1.5, -2),
		by(1.5, 0),
		by(1.4, 2.2),
		by(-1.4, 2.4),
		by(-2.6, -0.8),
		by(-2.6, 1.4),
	],
} as const;
/** What is seen low down past the horse: its foot, and the face of whoever asks; and the card, as the horse has it. */
const close = {
	"the-hat": {
		means:
			"Low before the horse: its foot, and the hat of whoever is at its shoulder",
		eye: [by(0.12, 2.35)[0], 0.32, by(0.12, 2.35)[1]],
		to: [by(-0.62, 0.6)[0], 0.9, by(-0.62, 0.6)[1]],
		fov: 56,
		alone: true,
	},
	"the-brim": {
		means: "From there, that hat and the face alone",
		eye: [by(0.12, 2.35)[0], 0.32, by(0.12, 2.35)[1]],
		to: [by(-0.62, 0.6)[0], 1.55, by(-0.62, 0.6)[1]],
		fov: 24,
		alone: true,
	},
	"the-card": {
		means: "Past its foot to what stands before it",
		eye: [by(-0.86, -0.25)[0], 0.62, by(-0.86, -0.25)[1]],
		to: [by(0.12, 2.6)[0], 1.02, by(0.12, 2.6)[1]],
		fov: 40,
		alone: true,
	},
} as const;

const STABLE: Spot = [-4.7, -7.1];
const toRing = Math.atan2(RING[0] - STABLE[0], RING[1] - STABLE[1]);
const [HALF, BACK, FRONT] = [11, -11, 12] as const;

const yard: Drawn = {
	means:
		"A court between high houses, closed in on all four sides, with cobbles and a stable in its corner: a horse stands in the middle",
	marks: {
		...round.marks,
		left: {
			means: "On the left, among those who watch",
			at: [-2.7, 1.5],
			spot: [-2, 1],
		},
		"left-beside": {
			means: "Next to that",
			at: [-3.5, 1],
			spot: [-2.75, 0.62],
		},
		right: {
			means: "On the right, among those who watch",
			at: [4.7, -0.7],
			spot: [3.95, -0.45],
		},
		"right-beside": {
			means: "Next to that",
			at: [5.45, -0.1],
			spot: [4.65, 0.02],
		},
		gate: {
			means: "At the back on the right, where one goes out to the street",
			at: [5.6, -8.2],
			spot: [5, -7.4],
		},
		"stable-door": {
			means: "Before the stable in the corner at the back",
			at: [-2.7, -5.5],
			spot: [-3.4, -6],
		},
		stable: stood(
			"In the stable's door, for a horse that looks out",
			STABLE,
			toRing,
		),
		"into-the-stable": stood(
			"The same, for a horse that is led back in",
			[-4.5, -6.6],
			toRing + Math.PI,
		),
	},
	seats: {},
	reach: [...round.reach, ["left", "left-beside"], ["right", "right-beside"]],
	keeps: round.keeps,
	turns: round.turns,
	shots: {
		wide: {
			means: "All who are in the court, and the houses round it",
			eye: [0.3, 1.75, 8.6],
			to: [0.75, 1.75, -1],
			fov: 40,
		},
		medium: {
			means: "Closer to the horse",
			eye: [0.8, 1.45, 5.9],
			to: [0.95, 1.2, 0],
			fov: 32,
		},
		...close,
		"from-the-left": {
			means: "From the left, over to those on the right",
			eye: [-5.6, 1.6, 5.2],
			to: [1.6, 1.2, -0.2],
			fov: 40,
		},
		"from-the-right": {
			means: "From the right, over to those on the left",
			eye: [7.6, 1.6, 4.6],
			to: [0, 1.2, 0.2],
			fov: 40,
		},
		"from-the-back": {
			means: "From behind the horse, to those who look at it",
			eye: [-3.4, 1.7, -4.9],
			to: [1.8, 1.15, 0.8],
			fov: 40,
		},
		"from-the-gate": {
			means: "From the gate, to those before the horse",
			eye: [6.6, 1.7, -5.6],
			to: [0.9, 1.2, 0.6],
			fov: 40,
		},
		"at-the-stable": {
			means: "Close to the stable",
			eye: [0.4, 1.5, -0.9],
			to: [-4, 1.3, -6.6],
			fov: 40,
		},
		above: {
			means: "All the marks from high up: who is where",
			eye: [0.4, 9.6, 8.4],
			to: [0.4, 0.5, -2.4],
			fov: 56,
		},
	},
	paved: (x, z) =>
		Math.min(HALF + 1 - Math.abs(x), z - BACK + 1, FRONT + 1 - z),
	rows: {
		back: { from: [-HALF, BACK], to: [HALF, BACK] },
		left: { from: [-HALF, FRONT], to: [-HALF, BACK] },
		right: { from: [HALF, BACK], to: [HALF, FRONT] },
		front: { from: [HALF, FRONT], to: [-HALF, FRONT] },
	},
	within: [
		[-HALF + 0.6, BACK + 1.2],
		[HALF - 0.6, BACK + 1.2],
		[HALF - 0.6, FRONT - 0.8],
		[-HALF + 0.6, FRONT - 0.8],
	],
	treads: [
		[HALF - 0.6, BACK + 1.6],
		[HALF - 0.6, FRONT - 0.6],
		[-HALF + 0.6, FRONT - 0.6],
		[-HALF + 0.6, -7],
		[-5.35, -7],
		[-5.35, BACK + 0.6],
		[-4.05, BACK + 0.6],
		[-4.05, -7],
		[-2.5, -7],
		[-2.5, BACK + 1.6],
	],
	stable: {
		from: [-10.4, BACK + 0.1],
		to: [-2.9, -7.4],
		high: 2.9,
		door: [-5.7, -3.7],
	},
	edges: {
		back: { from: [-HALF, BACK + 1], to: [HALF, BACK + 1] },
		left: { from: [-HALF, 5], to: [-HALF, BACK + 1] },
		right: { from: [HALF, BACK + 1], to: [HALF, 5] },
	},
	room: { half: HALF - 0.8, back: BACK + 1.2, front: 10 },
	stands: {
		avenue: [],
		row: [],
		corners: [],
		ring: [],
		grove: [],
		scattered: [],
		single: [[8.6, -7.4]],
	},
	lamps: {
		row: [[-8.6, -3.4]],
		avenue: [
			[-8.8, 0.4],
			[8.8, 0.4],
		],
		corners: [
			[-8.8, -3.2],
			[8.8, -3.6],
			[8.8, 7.4],
			[-8.8, 7.4],
		],
	},
	centre: [8.2, 3.2],
	benches: [
		{ at: [-9.4, 1.6], turn: Math.PI / 2 },
		{ at: [9.6, -6], turn: -Math.PI / 2 },
	],
	bins: [
		[2.2, -9.2],
		[9.4, 2.8],
	],
	planters: [
		[0.4, -9.4],
		[3.4, -9.4],
		[9.6, -1.2],
		[-9.6, 3.6],
	],
	bollards: [],
	tables: [[8.4, -1.4]],
};

const [WIDE, DEEP, AHEAD] = [5.7, -5.4, 7.2] as const;
const canvas: Drawn = {
	means:
		"In a large tent of canvas that has been put up in such a court, open at the back on the right: nobody looks in, and a horse stands in the middle",
	marks: {
		...round.marks,
		left: {
			means: "On the left, by the canvas",
			at: [-2.7, 1.5],
			spot: [-2, 1],
		},
		gate: {
			means: "At the opening of the tent, at the back on the right",
			at: [4.75, -3.5],
			spot: [4.2, -2.8],
		},
		"far-side": stood(
			"In the opening, for a horse that comes in",
			[2.9, -5.3],
			-0.12,
		),
	},
	seats: {},
	reach: round.reach,
	keeps: round.keeps,
	turns: round.turns,
	shots: {
		wide: {
			means: "All who are in the tent",
			eye: [-0.9, 1.7, 6.5],
			to: [1.2, 1.45, -0.8],
			fov: 46,
		},
		medium: {
			means: "Closer to the horse",
			eye: [0.4, 1.45, 5.6],
			to: [1.1, 1.2, 0],
			fov: 34,
		},
		...close,
		"from-the-left": {
			means: "From the left, over to those before the horse",
			eye: [-4.9, 1.6, 3.6],
			to: [1.8, 1.2, 0.4],
			fov: 40,
		},
		"from-the-right": {
			means: "From the right, over to whoever is at its shoulder",
			eye: [5.1, 1.6, 5.4],
			to: [0.4, 1.2, 0.4],
			fov: 40,
		},
		"from-the-back": {
			means: "From behind the horse, to those who look at it",
			eye: [-3.2, 1.7, -4.3],
			to: [1.9, 1.15, 1],
			fov: 40,
		},
		above: {
			means: "All the marks from under the roof: who is where",
			eye: [0.4, 3.4, 6.6],
			to: [1.2, 0.2, -0.6],
			fov: 64,
		},
	},
	// (As far as to the houses that are seen through its opening.)
	paved: (x, z) => Math.min(16 - Math.abs(x), z + 17, FRONT + 1 - z),
	rows: { back: { from: [-14, -15], to: [14, -15] } },
	within: [
		[-WIDE + 0.15, DEEP + 0.15],
		[WIDE - 0.15, DEEP + 0.15],
		[WIDE - 0.15, AHEAD - 0.15],
		[-WIDE + 0.15, AHEAD - 0.15],
	],
	treads: [
		[WIDE - 0.45, AHEAD - 0.45],
		[-WIDE + 0.45, AHEAD - 0.45],
		[-WIDE + 0.45, DEEP + 0.4],
		[1.9, DEEP + 0.4],
		[1.9, DEEP - 0.5],
		[-10, DEEP - 0.5],
		[-10, -13.4],
		[10, -13.4],
		[10, DEEP - 0.5],
		[4, DEEP - 0.5],
		[4, DEEP + 0.4],
		[WIDE - 0.45, DEEP + 0.4],
	],
	tent: {
		half: WIDE,
		back: DEEP,
		front: AHEAD,
		wall: 2.7,
		ridge: 4.7,
		door: [1.5, 4.4],
	},
	edges: {},
	room: { half: WIDE - 0.5, back: DEEP + 0.4, front: AHEAD - 0.4 },
	stands: yard.stands,
	lamps: { row: [], avenue: [], corners: [] },
	centre: [-4.4, -3.4],
	benches: [{ at: [-4.6, 0.6], turn: Math.PI / 2 }],
	bins: [],
	planters: [],
	bollards: [],
	tables: [[-4.2, -2.8]],
};
export const court: Layout = withWays(yard);
export const tent: Layout = withWays(canvas);
