/** A street between two rows of houses, seen along it. */
import { avenue, corners, type Drawn, ring, strewn, withWays } from "./kind";

const [HALF, BACK] = [6.2, -47] as const;
const drawn: Drawn = {
	means: "A street between two rows of houses, seen along it to its end",
	marks: {
		"mid-street": {
			means: "In the middle of the street",
			at: [-0.48, 0],
			spot: [-0.48, 0.6],
		},
		"mid-street-beside": {
			means: "In the middle too, within reach of whoever is at `mid-street`",
			at: [0.48, 0],
			spot: [0.48, 0.6],
		},
		"left-side": {
			means: "On the left side of the street, before the houses",
			at: [-3.5, 0.3],
			spot: [-3.5, 0.9],
		},
		"right-side": {
			means: "On the right side of the street, before the houses",
			at: [3.5, 0.3],
			spot: [3.5, 0.9],
		},
		further: {
			means: "Further along the street",
			at: [1.4, -4.2],
			spot: [1.4, -3.6],
		},
		"further-beside": {
			means: "Further along too, within reach of whoever is at `further`",
			at: [2.36, -4.2],
			spot: [2.36, -3.6],
		},
		"down-the-street": {
			means: "Far down the street, where one comes from or goes to",
			at: [-1.9, -9],
			spot: [-1.9, -8.4],
		},
	},
	seats: {},
	reach: [
		["mid-street", "mid-street-beside"],
		["further", "further-beside"],
	],
	shots: {
		wide: {
			means: "The street with all who are there, down to its end",
			eye: [0.2, 1.75, 8.4],
			to: [0, 2.2, -2],
			fov: 42,
		},
		medium: {
			means: "Closer to those in the middle of the street",
			eye: [-0.5, 1.5, 4.8],
			to: [0, 1.2, 0],
			fov: 30,
		},
		"at-the-left": {
			means: "Close to who is on the left side, the houses behind them",
			eye: [-1.9, 1.5, 4.4],
			to: [-3.5, 1.2, 0.3],
			fov: 32,
		},
		"at-the-right": {
			means: "Close to who is on the right side, the houses behind them",
			eye: [1.9, 1.5, 4.4],
			to: [3.5, 1.2, 0.3],
			fov: 32,
		},
		"further-along": {
			means: "Close to those further along the street",
			eye: [1.25, 1.55, 0.2],
			to: [1.88, 1.2, -4.2],
			fov: 34,
		},
		above: {
			means: "All the marks from high up: who is where",
			eye: [0, 8, 7.2],
			to: [0, 0.3, -2.8],
			fov: 50,
		},
	},
	ends: 6 - BACK,
	paved: (x, z) => Math.min(HALF + 1.5 - Math.abs(x), z - BACK + 6, 22 - z),
	rows: {
		left: { from: [-HALF, 13], to: [-HALF, BACK] },
		right: { from: [HALF, BACK], to: [HALF, 13] },
		back: { from: [-13, BACK - 6], to: [13, BACK - 6] },
	},
	edges: {
		left: { from: [-HALF, 13], to: [-HALF, -40] },
		right: { from: [HALF, -40], to: [HALF, 13] },
	},
	room: { half: HALF - 0.5, back: -40, front: 5 },
	stands: {
		avenue: avenue(5, -3.4, 6.4, 6),
		row: Array.from({ length: 6 }, (_, k) => [-5, -3.4 - 6.4 * k] as const),
		corners: corners(5, -6, -24),
		ring: ring([0, -20], 4.8, 6),
		grove: strewn([-4.6, -14], 1, 7, 5),
		scattered: strewn([0, -18], 5, 14, 9),
		single: [[-4.9, -7.4]],
	},
	lamps: {
		row: Array.from({ length: 6 }, (_, k) => [4.9, -0.8 - 6.4 * k] as const),
		avenue: avenue(4.95, -0.4, 6.4, 4),
		corners: corners(4.9, -2.4, -16),
	},
	centre: [0.4, -15.5],
	benches: [
		{ at: [-5, -5.2], turn: Math.PI / 2 },
		{ at: [5, -6.6], turn: -Math.PI / 2 },
		{ at: [-5, -11.4], turn: Math.PI / 2 },
		{ at: [5, -13], turn: -Math.PI / 2 },
		{ at: [-5, -18], turn: Math.PI / 2 },
		{ at: [5, -19.4], turn: -Math.PI / 2 },
	],
	bins: [
		[5.2, -4.8],
		[-5.2, -6.8],
		[5.2, -11.2],
		[-5.2, -13.2],
		[5.2, -17.6],
		[-5.2, -19.6],
	],
	planters: [
		[-5.3, -1.6],
		[5.3, -2.6],
		[-5.3, -9.6],
		[5.3, -8.9],
		[-5.3, -15.8],
		[5.3, -15.2],
	],
	bollards: [-4.2, -2.5, 2.5, 4.2, -0.8, 0.9].map((x) => [x, -21]),
	tables: [
		[4.3, -10],
		[-4.3, -8.4],
		[4.3, -14.6],
		[-4.3, -15],
		[4.3, -21.4],
		[-4.3, -22],
	],
};
export const street = withWays(drawn);
