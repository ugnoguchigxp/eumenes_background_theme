import { keyaki, oak } from "./broadleaves";
import { furrowed, Kind, type Species } from "./kinds";

/** The trees of Europe's Atlantic coast, for places that lie there. */

/** Pedunculate oak in the open: a short thick trunk, and heavy crooked limbs that go out level under a broad crown. */
export const pedunculateOak: Species = {
	...oak,
	kind: Kind.pedunculateOak,
	seed: 67,
	habit: {
		...oak.habit,
		height: 11,
		crown: {
			base: 0.2,
			wide: 0.52,
			outline: [0.62, 0.96, 1, 0.9, 0.7, 0.34],
			skin: 0.6,
		},
		leader: { until: 0.34, forks: 4, spread: 42, wander: 0.18 },
		internode: { long: 0.45 },
		limbs: [
			{ angle: [48, 72], rise: 0.01, level: 0.05, light: 0.28, wander: 0.3 },
			{ angle: [46, 56], rise: 0.02, level: 0, light: 0.36, wander: 0.3 },
			{ angle: [46, 54], rise: 0.02, level: 0, light: 0.4, wander: 0.26 },
		],
		girth: 0.026,
		tip: 0.007,
	},
	falling: { outer: 0.6, top: 0.5, chance: 0.7 },
	year: { flush: [0.55, 1.0], turn: [2.35, 3.0], fall: [2.65, 3.24] },
	look: {
		fresh: [0.42, 0.45, 0.25],
		leaf: [0.255, 0.32, 0.18],
		turn: [
			[0.5, 0.45, 0.24],
			[0.52, 0.38, 0.2],
			[0.4, 0.29, 0.19],
		],
		through: 0.5,
		glows: 25,
		bark: {
			...furrowed,
			dark: [0.215, 0.205, 0.185],
			pale: [0.42, 0.4, 0.355],
			grain: [19, 2.6],
			foot: 0.3,
		},
	},
	spray: {
		leaves: 760,
		leaf: [0.075, 0.115],
		wide: 0.6,
		shape: "lobed",
		stalk: [0.003, 0.008],
		far: { cover: 0.36, light: 0.62 },
	},
};

/** Common ash: a tall pale trunk under a high open dome of rising limbs, late in leaf and soon bare. */
export const ash: Species = {
	...keyaki,
	kind: Kind.ash,
	seed: 83,
	habit: {
		...keyaki.habit,
		height: 14.5,
		crown: {
			base: 0.34,
			wide: 0.32,
			outline: [0.4, 0.78, 0.98, 1, 0.82, 0.4],
			skin: 0.62,
		},
		leader: { until: 0.5, forks: 3, spread: 26, wander: 0.08 },
		internode: { long: 0.5 },
		buds: { per: 2, turn: 90, sprout: 0.7 },
		limbs: [
			{ angle: [34, 50], rise: 0.05, level: 0, light: 0.24, wander: 0.12 },
			{ angle: [38, 46], rise: 0.04, level: 0, light: 0.34, wander: 0.14 },
			{ angle: [40, 48], rise: 0.02, level: 0, light: 0.4, wander: 0.14 },
		],
		girth: 0.017,
		tip: 0.0075,
	},
	year: { flush: [0.65, 1.1], turn: [2.2, 2.6], fall: [2.3, 2.8] },
	look: {
		fresh: [0.44, 0.48, 0.29],
		leaf: [0.285, 0.345, 0.205],
		turn: [
			[0.45, 0.46, 0.26],
			[0.55, 0.51, 0.29],
			[0.45, 0.4, 0.26],
		],
		through: 0.58,
		glows: 25,
		bark: {
			...furrowed,
			dark: [0.29, 0.285, 0.265],
			pale: [0.5, 0.485, 0.445],
			grain: [23, 3],
			foot: 0.2,
		},
	},
};
