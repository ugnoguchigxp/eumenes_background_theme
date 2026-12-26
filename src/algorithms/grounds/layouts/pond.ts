/** The edge of a pond: a path along it, a jetty out over the water, and at the far end a bridge over its narrow place. */
import { corners, type Drawn, ring, strewn, withWays } from "./kind";

const BENCH = { x: -5.7, z: -0.95 } as const;
const [LEFT, RIGHT] = [BENCH.x - 0.48, BENCH.x + 0.48] as const;
/** The jetty: from one side to the other, and from where it leaves the bank to its end. */
const JETTY = {
	from: 1.25,
	to: 3.95,
	begins: -1.75,
	ends: -6.6,
} as const;
const MIDDLE = (JETTY.from + JETTY.to) / 2;
const drawn: Drawn = {
	means:
		"The bank of a pond: a path along the water, a bench, and a jetty that goes out over it",
	marks: {
		bank: {
			means: "In the middle of the path, the water behind them",
			at: [-0.48, 0.6],
			spot: [-0.48, 1.2],
		},
		"bank-beside": {
			means: "On the path too, within reach of whoever is at `bank`",
			at: [0.48, 0.6],
			spot: [0.48, 1.2],
		},
		"bank-left": {
			means: "Where the path comes from the left",
			at: [-4, 1.5],
			spot: [-4, 2.1],
		},
		"bank-right": {
			means: "Where the path goes off to the right",
			at: [4.5, 0.8],
			spot: [4.5, 1.4],
		},
		"by-the-water": {
			means: "At the edge of the pond, the water right behind them",
			at: [-2.6, -1.5],
			spot: [-2.6, -0.9],
			tight: true,
		},
		"by-the-water-beside": {
			means: "At the edge too, within reach of whoever is at `by-the-water`",
			at: [-1.64, -1.5],
			spot: [-1.64, -0.9],
			tight: true,
		},
		jetty: {
			means: "Out on the jetty, water all round them",
			at: [MIDDLE - 0.48, -5.3],
			spot: [MIDDLE - 0.48, -4.7],
			tight: true,
		},
		"jetty-beside": {
			means: "On the jetty too, within reach of whoever is at `jetty`",
			at: [MIDDLE + 0.48, -5.3],
			spot: [MIDDLE + 0.48, -4.7],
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
		["bank", "bank-beside"],
		["by-the-water", "by-the-water-beside"],
		["jetty", "jetty-beside"],
		["bench", "bench-beside"],
	],
	shots: {
		wide: {
			means:
				"The bank with all who are there, the pond, its far side and the sky",
			eye: [0, 2.2, 10],
			to: [0, 1.5, -3],
			fov: 42,
		},
		medium: {
			means: "Closer to those in the middle of the path",
			eye: [0.5, 1.5, 5.4],
			to: [0, 1.2, 0.6],
			fov: 30,
		},
		"at-the-left": {
			means: "Close to who is on the left",
			eye: [-2.7, 1.5, 5.6],
			to: [-4, 1.2, 1.5],
			fov: 32,
		},
		"at-the-right": {
			means: "Close to who is on the right, the pond behind them",
			eye: [3.4, 1.5, 5],
			to: [4.5, 1.2, 0.8],
			fov: 32,
		},
		"at-the-water": {
			means: "Close to those at the edge, the water behind them",
			eye: [-1.3, 1.6, 2.8],
			to: [-2.12, 1.2, -1.5],
			fov: 34,
		},
		"on-the-jetty": {
			means: "Close to those on the jetty, nothing but water behind them",
			eye: [1.6, 1.65, -0.9],
			to: [MIDDLE, 1.2, -5.3],
			fov: 32,
		},
		"at-the-bench": {
			means: "Close to those at the bench or on it",
			eye: [-6, 1.5, 3.8],
			to: [BENCH.x, 1.05, BENCH.z + 0.3],
			fov: 32,
		},
		above: {
			means: "All the marks from high up: who is where",
			eye: [0, 9.6, 7.6],
			to: [0, 0.2, -2],
			fov: 48,
		},
	},
	paved: (x, z) => 1.75 - Math.abs(z - 1 - 0.35 * Math.sin(x / 6)),
	water: {
		is: "pond",
		least: 12,
		most: 30,
		usual: 18,
		level: -0.42,
		bed: -1.5,
		slope: 0.95,
		wet: (x, z) =>
			z < -1.95 &&
			!(x > JETTY.from + 0.2 && x < JETTY.to - 0.2 && z > JETTY.ends + 0.1),
		// (Off the edges of the jetty, so that two get by each other where it begins.)
		turns: [-1.2, -2.3].flatMap((z) =>
			[-0.4, 0, 0.4].map((x) => [MIDDLE + x, z] as const),
		),
		jetty: JETTY,
		moorings: [
			{ at: [JETTY.from - 0.85, -4.7], turn: 0.05 },
			{ at: [JETTY.to + 0.9, -4.9], turn: Math.PI - 0.04 },
			{ at: [-5.4, -3], turn: 0 },
			{ at: [7.4, -4], turn: 0 },
			{ at: [-3.5, -16], turn: 0 },
			{ at: [6, -18], turn: 0 },
		],
	},
	woods: 17,
	rows: {
		back: { from: [-23, -43], to: [23, -43] },
		left: { from: [-25, -7], to: [-25, -42] },
		right: { from: [25, -42], to: [25, -7] },
	},
	edges: {
		back: { from: [-23, -38], to: [23, -38] },
	},
	room: { half: 21, back: -38, front: 6 },
	stands: {
		avenue: [0, 1, 2, 3, 4].flatMap((k) =>
			corners(11 + 1.2 * k, -3 - 6 * k, -3 - 6 * k).slice(0, 2),
		),
		row: [-18, -12, -6, 0, 6, 12, 18].map((x) => [x, -30] as const),
		corners: corners(10.6, -1.6, -22),
		// (But none over the bench: its branches would hang before the faces there.)
		ring: [...ring([0.4, -12], 17, 11).slice(0, -1), [-9.3, -2.6]],
		grove: strewn([10.4, -17], 6, 7, 9),
		scattered: strewn([0, -16], 20, 17, 16),
		single: [[7.6, -2.4]],
	},
	lamps: {
		row: [-9.4, -6.6, 6.4, 9.4].map((x) => [x, -0.9] as const),
		avenue: [
			[-7.4, -0.8],
			[6.4, -0.8],
			[-10.6, -1.4],
			[9.8, -1.4],
			[-12.4, -6],
			[12.6, -6],
		],
		corners: corners(7.2, -0.8, -26),
	},
	centre: [7.4, -1.6],
	benches: [
		{ at: [6.4, -0.9], turn: -0.2 },
		{ at: [-8.2, -0.7], turn: 0.3 },
		{ at: [9, -0.8], turn: -0.4 },
		{ at: [-10.8, 0.4], turn: 0.7 },
		{ at: [11.4, 0], turn: -0.7 },
		{ at: [8.4, 3.4], turn: -1.4 },
	],
	bins: [
		[5.4, -1.1],
		[-7, -0.9],
		[7.9, -1],
		[-9.6, -0.6],
		[10.2, -0.6],
		[-11.8, 2.6],
	],
	planters: [
		[0.7, -1.5],
		[4.5, -1.5],
		[-3.7, -1.1],
		[6, 3],
		[-6.9, 3.2],
		[8.4, -0.9],
	],
	bollards: [-7.4, -6.7, 5.1, 5.9, 6.7, 7.5].map((x) => [x, -1.3]),
	tables: [
		[7.6, 0.6],
		[-7.8, 1.6],
		[9.6, 1.4],
		[-9.8, 2.6],
		[11.2, -1],
		[-11.6, -1.4],
	],
};
export const pond = withWays(drawn);
