/** A river that comes from the back, a bridge over it from the one bank to the other, and whoever watches is over the water before it. */
import { HALF } from "../../bridge";
import { corners, type Drawn, type Spot, withWays } from "./kind";

const BENCH = { x: 6.7, z: -4.9 } as const;
const [LEFT, RIGHT] = [BENCH.x - 0.48, BENCH.x + 0.48] as const;
/** So far from its middle the banks are level, however broad it is; there one steps onto the bridge, and off it. */
const [LEVEL, FOOT] = [5.2, 5.35] as const;
/** There one goes past those who stand on it: behind them, and before them. */
const PASS = [-1.24, 0.44] as const;
/** Where houses begin, how far back one walks, and the last of the houses: further on the river may bend to where they would be. */
const [ROW, BACK, LAST] = [11.4, -46, -37] as const;
const along = (x: number, from: number, apart: number, many: number): Spot[] =>
	Array.from({ length: many }, (_, k) => [x, from - k * apart] as const);
const both = (list: readonly Spot[]) =>
	list.flatMap(([x, z]): Spot[] => [
		[-x, z],
		[x, z],
	]);
const drawn: Drawn = {
	means:
		"A river between two banks, with a bridge over it from the left to the right: from over the water before it one sees who is on the bridge and on either bank",
	marks: {
		"mid-bridge": {
			means: "In the middle of the bridge",
			at: [-0.48, -0.4],
			spot: [-0.48, 0.2],
		},
		"mid-bridge-beside": {
			means:
				"In the middle of the bridge too, within reach of whoever is at `mid-bridge`",
			at: [0.48, -0.4],
			spot: [0.48, 0.2],
		},
		"left-bank": {
			means: "On the left bank, before one gets to the bridge",
			at: [-7.16, 0.5],
			spot: [-7.16, 1.1],
		},
		"left-bank-beside": {
			means:
				"Right at the left end of the bridge, within reach of whoever is at `left-bank`",
			at: [-6.2, 0.5],
			spot: [-6.2, 1.1],
		},
		"right-bank": {
			means: "On the right bank, at that end of the bridge",
			at: [6.2, 0.5],
			spot: [6.2, 1.1],
		},
		"right-bank-beside": {
			means:
				"On the right bank too, a little further from the bridge, within reach of whoever is at `right-bank`",
			at: [7.16, 0.5],
			spot: [7.16, 1.1],
		},
		"up-the-river": {
			means: "Further back on the left bank, on the way along the river",
			at: [-7.3, -5.2],
			spot: [-7.3, -4.6],
		},
		"up-the-river-beside": {
			means:
				"Further back on the left bank too, by the water, within reach of whoever is at `up-the-river`",
			at: [-6.34, -5.2],
			spot: [-6.34, -4.6],
		},
		bench: {
			means: "Before the bench on the right bank",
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
		["mid-bridge", "mid-bridge-beside"],
		["left-bank", "left-bank-beside"],
		["right-bank", "right-bank-beside"],
		["up-the-river", "up-the-river-beside"],
		["bench", "bench-beside"],
	],
	shots: {
		wide: {
			means:
				"The bridge from over the water, with all who are on it and on both banks, the river and the sky",
			eye: [2.6, 2.7, 13.4],
			to: [0, 1.5, -1],
			fov: 40,
			rides: 0.3,
		},
		medium: {
			means: "Closer to those on the bridge, the river behind them",
			eye: [1.7, 1.75, 5.4],
			to: [0, 1.2, -0.4],
			fov: 24,
			rides: 1,
		},
		"at-the-left": {
			means: "Close to who is on the left bank, the houses behind them",
			eye: [-4.86, 1.55, 5.3],
			to: [-6.68, 1.2, 0.5],
			fov: 28,
		},
		"at-the-right": {
			means: "Close to who is on the right bank, the houses behind them",
			eye: [4.86, 1.55, 5.3],
			to: [6.68, 1.2, 0.5],
			fov: 28,
		},
		"up-the-river": {
			means: "Close to those further back on the left bank, by the river",
			eye: [-8.7, 1.6, -0.9],
			to: [-6.82, 1.2, -5.2],
			fov: 30,
		},
		"at-the-bench": {
			means: "Close to those at the bench or on it, the river behind them",
			eye: [8.1, 1.5, -0.5],
			to: [BENCH.x, 1.05, BENCH.z + 0.3],
			fov: 34,
		},
		"low-over-the-water": {
			means:
				"The bridge from close over the water: what is under it, its image in the water, and ships that go through",
			eye: [2.1, 0.25, 9.4],
			to: [0, 0.75, -1],
			fov: 40,
			rides: 0.4,
		},
		above: {
			means: "All the marks from high up: who is where",
			eye: [0, 10.8, 10.4],
			to: [0, 0.2, -1.7],
			fov: 48,
		},
	},
	paved: (x, z) => Math.min(ROW - 0.8 - Math.abs(x), 14 - z, z - BACK),
	water: {
		is: "river",
		least: 4,
		most: 7,
		usual: 6,
		level: -1.15,
		bed: -2.3,
		slope: 1.65,
		// (On the bridge itself one stands dry, but nobody lies there.)
		wet: (x, z) => Math.abs(x) < LEVEL && Math.abs(z) > HALF - 0.4,
		// (Straight over it, past those who stand on it, and as they stand.)
		turns: [...PASS, -0.4].flatMap((z) => [
			...both([[FOOT, z]]),
			...both([[1.02, z]]),
		]),
		rises: [1.1, LEVEL],
		lever: { by: "left-bank-beside", at: [-5.76, 0.98] },
		moorings: [
			{ at: [-3.6, 6.7], turn: 0 },
			{ at: [-3.6, -6.4], turn: 0 },
			{ at: [3.6, -8.6], turn: 0 },
			{ at: [-3.6, -13], turn: 0 },
			{ at: [3.6, -15.4], turn: 0 },
			{ at: [-3.6, -19.6], turn: 0 },
			{ at: [3.6, -22.4], turn: 0 },
		],
		lane: 1.1,
	},
	berths: {
		upriver: {
			means:
				"On the water far up the river, for a boat alone: its bow is towards those who watch",
			at: [0, -26],
			spot: [0, -25.4],
			afloat: true,
		},
		downriver: {
			means:
				"On the water past the bridge and past those who watch, for a boat alone",
			at: [0, 17],
			spot: [0, 17.6],
			afloat: true,
			unseen: true,
		},
		"downriver-outbound": {
			means:
				"On the water behind those who watch, for a boat alone: its bow is towards the bridge",
			at: [0, 18],
			spot: [0, 17.4],
			afloat: true,
			unseen: true,
		},
		"upriver-outbound": {
			means:
				"On the water far up the river, for a boat alone that has gone away from those who watch",
			at: [0, -26.4],
			spot: [0, -27],
			afloat: true,
		},
	},
	streams: {
		"towards-us": {
			means:
				"Down the river, under the bridge and out of the picture past those who watch",
			from: "upriver",
			to: "downriver",
			speed: 1.5,
		},
		"away-from-us": {
			means: "Up the river, under the bridge and off into the distance",
			from: "downriver-outbound",
			to: "upriver-outbound",
			speed: 1.5,
		},
	},
	rows: {
		left: { from: [-ROW, -4.5], to: [-ROW, LAST] },
		right: { from: [ROW, LAST], to: [ROW, -4.5] },
	},
	// (What goes along its banks follows the water: ../plan.ts.)
	edges: {},
	room: { half: 10.4, back: BACK, front: 9 },
	stands: {
		avenue: both(along(8.7, -9, 5.2, 7)),
		row: along(8.7, -9, 5.2, 7),
		corners: corners(9, 4.2, -9.4),
		ring: both(along(8.4, -8.4, 4.4, 5)),
		grove: [
			[-9.2, -9],
			[-7.6, -11.6],
			[-9.8, -13.2],
			[-7.8, -15.4],
			[-9.4, -17.6],
			[-7.4, -19.4],
		],
		scattered: [
			[-9.4, -8.6],
			[9.2, -10.4],
			[-7.6, -14.8],
			[7.8, -17],
			[-9, -21.6],
			[9.4, -24.4],
			[-7.8, -29],
			[8, -31.6],
			[9.6, 3.6],
		],
		single: [[-9.3, -9.2]],
	},
	lamps: {
		row: along(-5.9, -8.6, 6.2, 5),
		avenue: both(along(5.9, -8.6, 7, 4)),
		corners: corners(8.4, 2.6, -8.2),
	},
	centre: [-9.2, -8.2],
	benches: [
		{ at: [-9.4, -3.4], turn: 0.9 },
		{ at: [9.4, -2.6], turn: -0.9 },
		{ at: [-9.6, 2.6], turn: 1.2 },
		{ at: [6.6, -10.8], turn: -0.5 },
		{ at: [-6.6, -12], turn: 0.5 },
		{ at: [9.6, 2.4], turn: -1.2 },
	],
	bins: [
		[8.6, -5.2],
		[-9.4, -1],
		[9.5, 0.4],
		[-6.4, -10],
		[6.4, -13.2],
		[-9.6, 4.6],
	],
	planters: [
		[-8.7, -1.9],
		[8.6, -1.9],
		[-9.8, 0.6],
		[9.8, -0.9],
		[-8.9, 3.6],
		[8.9, 3.8],
	],
	bollards: [-9.6, -7.4, -13.2].flatMap((z) => both([[5.75, z]])),
	tables: [
		[9.3, -7.4],
		[-9.4, -6.2],
		[9.4, -11],
		[-9.4, -11.4],
		[9.2, -14.6],
		[-9.2, -15],
	],
};
export const river = withWays(drawn);
