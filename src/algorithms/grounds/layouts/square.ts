/** A square with houses round it, open to whoever watches. */
import {
	avenue,
	corners,
	type Drawn,
	rowAt,
	ring,
	strewn,
	withWays,
} from "./kind";

const BENCH = { x: 2.75, z: -4.95 } as const;
const [LEFT, RIGHT] = [BENCH.x - 0.48, BENCH.x + 0.48] as const;
const [HALF, BACK] = [16, -25] as const;

const drawn: Drawn = {
	means: "A square of a town or a village, with room to walk all over it",
	marks: {
		centre: {
			means: "The middle of the square",
			at: [-0.48, 0],
			spot: [-0.48, 0.6],
		},
		"centre-beside": {
			means: "In the middle too, within reach of whoever is at `centre`",
			at: [0.48, 0],
			spot: [0.48, 0.6],
		},
		left: {
			means: "On the left side of the square",
			at: [-3.5, 0.5],
			spot: [-3.5, 1.1],
		},
		right: {
			means: "On the right side of the square",
			at: [3.5, 0.5],
			spot: [3.5, 1.1],
		},
		back: {
			means: "Further back, on the higher part of the square if it has one",
			at: [-2.6, -4.5],
			spot: [-2.6, -3.9],
		},
		"back-beside": {
			means: "Further back too, within reach of whoever is at `back`",
			at: [-1.64, -4.5],
			spot: [-1.64, -3.9],
		},
		bench: {
			means: "Before the bench at the back",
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
		["centre", "centre-beside"],
		["back", "back-beside"],
		["bench", "bench-beside"],
	],
	shots: {
		wide: {
			means: "All of the square that is played on, the houses and the sky",
			eye: [0, 1.7, 8.4],
			to: [0, 2.2, -2],
			fov: 42,
		},
		medium: {
			means: "Closer to those in the middle",
			eye: [0.5, 1.5, 4.8],
			to: [0, 1.2, 0],
			fov: 30,
		},
		"at-the-left": {
			means: "Close to who is on the left",
			eye: [-2.3, 1.5, 4.6],
			to: [-3.5, 1.2, 0.5],
			fov: 32,
		},
		"at-the-right": {
			means: "Close to who is on the right",
			eye: [2.3, 1.5, 4.6],
			to: [3.5, 1.2, 0.5],
			fov: 32,
		},
		"at-the-back": {
			means: "Close to those further back, the houses behind them",
			eye: [-2.9, 1.8, -0.4],
			to: [-2.12, 1.4, -4.5],
			fov: 34,
		},
		"at-the-bench": {
			means: "Close to those at the bench or on it",
			eye: [1.9, 1.7, -0.3],
			to: [BENCH.x, 1.25, BENCH.z + 0.3],
			fov: 34,
		},
		above: {
			means: "All the marks from high up: who is where",
			eye: [0, 7.6, 7.2],
			to: [0, 0.5, -2],
			fov: 48,
		},
	},
	stairs: {
		least: 0.12,
		most: 0.48,
		tread: 0.36,
		flights: [{ from: -2, share: 1 }],
		half: HALF - 1.5,
	},
	paved: (x, z) => Math.min(HALF + 1.5 - Math.abs(x), z - BACK + 1.5, 15 - z),
	rows: {
		back: { from: [-HALF + 0.5, BACK], to: [HALF - 0.5, BACK] },
		left: { from: [-HALF, 5], to: [-HALF, BACK - 1] },
		right: { from: [HALF, BACK - 1], to: [HALF, 5] },
	},
	edges: {
		back: { from: [-HALF, BACK + 1], to: [HALF, BACK + 1] },
		left: { from: [-HALF, 5], to: [-HALF, BACK + 1] },
		right: { from: [HALF, BACK + 1], to: [HALF, 5] },
	},
	room: { half: HALF - 1.2, back: BACK + 1.6, front: 5 },
	roam: [
		[-9, -9],
		[9, -9],
		[9, 13],
		[-9, 13],
	],
	stands: {
		avenue: avenue(8.8, 1.5, 4.8, 5),
		row: rowAt(-13, 4.6, 5),
		corners: corners(9.5, 0, -15),
		ring: ring([0, -8.5], 8.6, 8),
		grove: strewn([-9, -12], 4.8, 6, 7),
		scattered: strewn([0, -10], 13, 9.5, 9),
		single: [[6.2, -9.5]],
	},
	lamps: {
		row: rowAt(-9.4, 6.2, 4),
		avenue: avenue(6.9, -0.9, 4.8, 4),
		corners: corners(6.4, -1.2, -10.5),
	},
	centre: [-0.6, -9.6],
	benches: [
		{ at: [-6.2, -5.6], turn: 0.5 },
		{ at: [-4.6, -11.2], turn: 0.25 },
		{ at: [4.6, -11.2], turn: -0.25 },
		{ at: [7.2, -5.4], turn: -0.6 },
		{ at: [-10.5, -8], turn: 1.2 },
		{ at: [10.5, -8], turn: -1.2 },
	],
	bins: [
		[4.3, -5],
		[-7.4, -5.2],
		[-5.9, -11.4],
		[8.4, -5.1],
		[10.6, -10],
		[-10.6, -10],
	],
	planters: [
		[1.1, -5.4],
		[5.2, -5.2],
		[-4.7, -5.8],
		[-12.5, -4],
		[12.5, -4],
		[2.6, -14.5],
	],
	bollards: [-6.5, -3.9, -1.3, 1.3, 3.9, 6.5].map((x) => [x, -15.6]),
	tables: [
		[7.8, -8.6],
		[-7.8, -8.4],
		[9.6, -11.6],
		[-9.8, -11.8],
		[6.2, -12.8],
		[-6.4, -13.4],
	],
};
export const square = withWays(drawn, [[-1.55, -3.5]]);
