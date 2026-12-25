/** A quay: the paving ends at the water's edge, and the town goes on round the bay. */
import { corners, type Drawn, rowAt, ring, strewn, withWays } from "./kind";

const BENCH = { x: 3, z: -3.35 } as const;
const [LEFT, RIGHT] = [BENCH.x - 0.48, BENCH.x + 0.48] as const;
/** Where the paving ends at the water; and the arm of the quay on the left. */
const [EDGE, ARM, END] = [-5.6, -9.5, -40] as const;
const drawn: Drawn = {
	means:
		"A quay by the water: a place to walk on, its edge, and beyond it nothing but the water and the other shore",
	marks: {
		promenade: {
			means: "In the middle of the quay",
			at: [-0.48, 0.2],
			spot: [-0.48, 0.8],
		},
		"promenade-beside": {
			means: "In the middle too, within reach of whoever is at `promenade`",
			at: [0.48, 0.2],
			spot: [0.48, 0.8],
		},
		left: {
			means: "On the quay to the left, on the way to the houses",
			at: [-3.6, 0.7],
			spot: [-3.6, 1.3],
		},
		right: {
			means: "On the quay to the right",
			at: [3.6, 0.7],
			spot: [3.6, 1.3],
		},
		"by-the-water": {
			means: "At the edge of the quay, the water behind them",
			at: [-2.5, -3.9],
			spot: [-2.5, -3.3],
			tight: true,
		},
		"by-the-water-beside": {
			means: "At the edge too, within reach of whoever is at `by-the-water`",
			at: [-1.54, -3.9],
			spot: [-1.54, -3.3],
			tight: true,
		},
		bench: {
			means: "Before the bench by the water",
			at: [LEFT, BENCH.z + 0.39],
			spot: [LEFT - 0.38, BENCH.z + 0.79],
			tight: true,
		},
		"bench-beside": {
			means: "Before the same bench, within reach of whoever is at `bench`",
			at: [RIGHT, BENCH.z + 0.39],
			spot: [RIGHT + 0.38, BENCH.z + 0.79],
			tight: true,
		},
	},
	seats: {
		"bench-seat": {
			means: "On the bench",
			by: "bench",
			kind: "chair",
			at: [LEFT, BENCH.z],
			high: 0.45,
		},
		"bench-seat-beside": {
			means: "On the bench, the seat next to it",
			by: "bench-beside",
			kind: "chair",
			at: [RIGHT, BENCH.z],
			high: 0.45,
		},
	},
	bench: { at: [BENCH.x, BENCH.z], turn: 0 },
	reach: [
		["promenade", "promenade-beside"],
		["by-the-water", "by-the-water-beside"],
		["bench", "bench-beside"],
	],
	shots: {
		wide: {
			means: "The quay with all who are there, the water and the sky",
			eye: [0, 1.75, 8.6],
			to: [0, 2.1, -2],
			fov: 42,
		},
		medium: {
			means: "Closer to those in the middle of the quay",
			eye: [0.5, 1.5, 5],
			to: [0, 1.2, 0.2],
			fov: 30,
		},
		"at-the-left": {
			means:
				"Close to who is on the left, the houses round the bay behind them",
			eye: [-2.2, 1.5, 4.8],
			to: [-3.6, 1.2, 0.7],
			fov: 32,
		},
		"at-the-right": {
			means: "Close to who is on the right, the open water behind them",
			eye: [2.4, 1.5, 4.8],
			to: [3.6, 1.2, 0.7],
			fov: 32,
		},
		"at-the-water": {
			means: "Close to those at the edge, the water behind them",
			eye: [-1.5, 1.6, 0.4],
			to: [-2.02, 1.2, -3.9],
			fov: 34,
		},
		"at-the-bench": {
			means: "Close to those at the bench or on it",
			eye: [2, 1.55, 1.2],
			to: [BENCH.x, 1.05, BENCH.z + 0.3],
			fov: 34,
		},
		above: {
			means: "All the marks from high up: who is where",
			eye: [0, 7.6, 7.8],
			to: [0, 0.4, -1.4],
			fov: 48,
		},
	},
	paved: (x, z) =>
		Math.max(
			Math.min(15 - z, z - EDGE + 0.6, 40 - Math.abs(x)),
			Math.min(ARM + 0.6 - x, x + 17, z - END, 15 - z),
		),
	quay: { z: EDGE, from: ARM, to: 200 },
	rows: {
		left: { from: [-13.6, -9], to: [-13.6, END] },
		right: { from: [16, -4.4], to: [16, 14] },
	},
	edges: {
		water: { from: [ARM, EDGE + 0.25], to: [40, EDGE + 0.25] },
	},
	room: { half: 13, back: EDGE + 0.9, front: 6 },
	stands: {
		avenue: [
			[-7.6, -4],
			[7.6, -4],
			[-7.6, 0.6],
			[7.6, 0.6],
			[-10.9, -10],
			[-10.9, -15],
			[-10.9, -20],
			[-10.9, -25],
		],
		row: rowAt(-4.2, 4.4, 4).map(([x, z]) => [x * 1.55, z] as const),
		corners: corners(8.4, 0.6, -4),
		ring: ring([0, 0], 8.8, 8),
		grove: strewn([-9.4, -1.6], 2.6, 3.2, 5),
		scattered: strewn([0, -1], 11.5, 4, 9),
		single: [[7, -3.6]],
	},
	lamps: {
		row: [
			[-5.6, -4.9],
			[5.9, -4.9],
			[-9.9, -8],
			[-9.9, -14],
			[-9.9, -20],
			[-9.9, -26],
		],
		avenue: [
			[-5.8, -4.6],
			[5.9, -4.6],
			[-6.2, -0.6],
			[6.2, -0.6],
			[-9.9, -10],
			[-9.9, -17],
		],
		corners: corners(6, -0.6, -4.6),
	},
	centre: [-6.6, -2.8],
	benches: [
		{ at: [-5, -4.4], turn: 0.1 },
		{ at: [6.6, -3.2], turn: -0.3 },
		{ at: [-8.2, -1.6], turn: 0.8 },
		{ at: [8.6, -1], turn: -0.9 },
		{ at: [-10.6, -5.6], turn: 0.9 },
		{ at: [10.4, -3.4], turn: -0.5 },
	],
	bins: [
		[4.6, -3.4],
		[-6.3, -4.3],
		[8, -3.1],
		[-9.2, -0.4],
		[9.4, 0.4],
		[-11.4, -4.4],
	],
	planters: [
		[1.3, -4.6],
		[5.5, -3.5],
		[-3.9, -4.7],
		[-7.2, -4.7],
		[8.6, -4.7],
		[10.6, -4.7],
	],
	bollards: [-4.4, -0.4, 1.9, 4.6, 7, 9.4].map((x) => [x, EDGE + 0.45]),
	tables: [
		[7.2, -1.4],
		[-7.2, -0.8],
		[9.4, -2.6],
		[-9.6, -3],
		[8.8, 1],
		[-9.4, 1.2],
	],
};
export const quay = withWays(drawn);
