/** A park: a gravel path over the grass, round a small open place. */
import { corners, type Drawn, ring, rowAt, strewn, withWays } from "./kind";

const BENCH = { x: 2.9, z: -3.6 } as const;
const [LEFT, RIGHT] = [BENCH.x - 0.48, BENCH.x + 0.48] as const;
/** The middle line of the path that goes across, and of the one towards the back. */
const across = (x: number) => 0.4 + 0.5 * Math.sin(x / 7);
const away = (z: number) => -0.6 - 0.9 * Math.sin((z + 3) / 8);
const drawn: Drawn = {
	means:
		"A park: a path over the grass that widens to a small open place, with a bench, trees and flowers",
	marks: {
		"on-the-path": {
			means: "In the middle, on the path",
			at: [-0.48, 0.2],
			spot: [-0.48, 0.8],
		},
		"on-the-path-beside": {
			means: "On the path too, within reach of whoever is at `on-the-path`",
			at: [0.48, 0.2],
			spot: [0.48, 0.8],
		},
		"on-the-path-left": {
			means: "Where the path comes from the left",
			at: [-3.7, 0.4],
			spot: [-3.7, 1],
		},
		"on-the-path-right": {
			means: "Where the path goes off to the right",
			at: [3.7, 0.6],
			spot: [3.7, 1.2],
		},
		further: {
			means: "Further back, where the path goes off between the trees",
			at: [-2.3, -4.2],
			spot: [-2.3, -3.6],
		},
		"further-beside": {
			means: "Further back too, within reach of whoever is at `further`",
			at: [-1.34, -4.2],
			spot: [-1.34, -3.6],
		},
		bench: {
			means: "Before the bench",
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
		["on-the-path", "on-the-path-beside"],
		["further", "further-beside"],
		["bench", "bench-beside"],
	],
	shots: {
		wide: {
			means: "The park with all who are there, the trees and the sky",
			eye: [0, 1.7, 8.6],
			to: [0, 2.1, -2],
			fov: 42,
		},
		medium: {
			means: "Closer to those in the middle",
			eye: [0.5, 1.5, 5],
			to: [0, 1.2, 0.2],
			fov: 30,
		},
		"at-the-left": {
			means: "Close to who is on the left",
			eye: [-2.4, 1.5, 4.6],
			to: [-3.7, 1.2, 0.4],
			fov: 32,
		},
		"at-the-right": {
			means: "Close to who is on the right",
			eye: [2.4, 1.5, 4.8],
			to: [3.7, 1.2, 0.6],
			fov: 32,
		},
		"further-back": {
			means: "Close to those further back, the trees behind them",
			eye: [-2.6, 1.55, 0.1],
			to: [-1.82, 1.2, -4.2],
			fov: 34,
		},
		"at-the-bench": {
			means: "Close to those at the bench or on it",
			eye: [1.9, 1.5, 0.9],
			to: [BENCH.x, 1.05, BENCH.z + 0.3],
			fov: 34,
		},
		above: {
			means: "All the marks from high up: who is where",
			eye: [0, 7.6, 7.8],
			to: [0, 0.4, -1.5],
			fov: 48,
		},
	},
	paved: (x, z) =>
		Math.max(
			6.2 - Math.hypot(x / 1.05, (z + 1.6) / 0.9),
			1.3 - Math.abs(z - across(x)),
			z < -2 && z > -60 ? 1.1 - Math.abs(x - away(z)) : -99,
		),
	rows: {
		back: { from: [-21, -39], to: [21, -39] },
		left: { from: [-24, -6], to: [-24, -38] },
		right: { from: [24, -38], to: [24, -6] },
	},
	edges: {
		back: { from: [-22, -31], to: [22, -31] },
	},
	room: { half: 19, back: -30, front: 5 },
	stands: {
		avenue: [0, 1, 2, 3, 4].flatMap((k) =>
			[-1, 1].map((side) => {
				const z = -7.6 - 5 * k;
				return [away(z) + side * 3.4, z] as const;
			}),
		),
		row: rowAt(-12, 5, 6),
		corners: corners(9.6, -2.6, -14),
		ring: ring([0, -7], 11, 9),
		grove: strewn([-10, -11], 6, 7, 9),
		scattered: strewn([0, -12], 17, 12, 13),
		single: [[6.6, -8.2]],
	},
	lamps: {
		row: [0, 1, 2, 3].map((k) => [away(-7 - 6 * k) + 1.7, -7 - 6 * k] as const),
		avenue: [
			[-6.6, -1.4],
			[6.6, -1.4],
			[-4.4, -6.2],
			[4.4, -6.4],
			[-2.4, -12.5],
			[1.4, -18.5],
		],
		corners: corners(6.5, -1, -6.2),
	},
	centre: [1.6, -9.6],
	benches: [
		{ at: [-5.4, -4.2], turn: 0.7 },
		{ at: [5.9, -3.4], turn: -0.8 },
		{ at: [-3.4, -8.8], turn: 1.2 },
		{ at: [-7.4, -1.4], turn: 0.9 },
		{ at: [7.6, -1.2], turn: -0.9 },
		{ at: [-2.9, -14.6], turn: 1.4 },
	],
	bins: [
		[4.5, -3.7],
		[-6.6, -3.4],
		[7, -2.4],
		[-3.2, -10.2],
		[8.6, 0.2],
		[-8.6, -0.2],
	],
	planters: [
		[1.3, -4.4],
		[-3.7, -5.4],
		[4.6, -5.2],
		[-6, -6.2],
		[7.2, -4.4],
		[-8, -4.4],
	],
	bollards: [-6.2, 6.4, -8.4, 8.6, -10.6, 10.8].map((x) => [
		x,
		across(x) - 1.7,
	]),
	tables: [
		[8.2, -6.6],
		[-8.2, -7],
		[10.8, -4.6],
		[-10.8, -4.8],
		[5.6, -10.4],
		[-6, -11],
	],
};
export const park = withWays(drawn);
