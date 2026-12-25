/**
 * Where one may stand, go and look from at the foot of a waterfall. The fall, its rock and its pool lie on the side of
 * +z; the brook comes out of the pool, and goes in the middle of the stage under the path, which runs along x.
 */
import type { StagePlan } from "../../play";
import { lane } from "../lane";

const path = {
	"fall-path": {
		means: "The path before the pool, on one side of a plank bridge",
		at: [-4.3, 0.75],
		spot: [-4.3, 0.2],
		open: true,
	},
	"fall-path-beside": {
		means: "The path there, within reach of whoever is at `fall-path`",
		at: [-5.25, 0.75],
		spot: [-5.25, 0.2],
		open: true,
	},
	"fall-path-across": {
		means: "The path beyond the bridge",
		at: [4.6, 0.75],
		spot: [4.6, 0.2],
		open: true,
	},
} satisfies StagePlan["marks"];
const grass = {
	"pool-shore": {
		means: "The grass before the pool, behind those on the path",
		at: [-3.3, 4.5],
		spot: [-3.3, 4],
		tight: true,
	},
	"pool-shore-across": {
		means: "The same beyond the brook",
		at: [3.3, 4.5],
		spot: [3.3, 4],
		tight: true,
	},
} satisfies StagePlan["marks"];
const marks = { ...path, ...grass };
/** Beside these and between them. */
const places = {
	"pool-side": {
		means: "The grass further from the brook",
		by: ["pool-shore"],
		at: [-6.6, 4],
	},
	"pool-edge": {
		means: "The water's edge between the two",
		by: ["pool-shore"],
		at: [-5, 5.3],
	},
	"pool-corner": {
		means: "The water's edge at the end",
		by: ["pool-shore"],
		at: [-7.9, 5.3],
	},
	"pool-side-across": {
		means: "As `pool-side`, beyond the brook",
		by: ["pool-shore-across"],
		at: [6.6, 4],
	},
	"pool-edge-across": {
		means: "As `pool-edge`, beyond the brook",
		by: ["pool-shore-across"],
		at: [5, 5.3],
	},
	"pool-corner-across": {
		means: "As `pool-corner`, beyond the brook",
		by: ["pool-shore-across"],
		at: [7.9, 5.3],
	},
} satisfies StagePlan["places"];

/** From the path one goes straight back to the grass on the same side of the brook. */
const back = Object.entries(path).flatMap(([a, { at }]) =>
	Object.entries(grass)
		.filter(([, one]) => one.at[0] * at[0] > 0)
		.map(([b]) => ({
			between: [a, b] as const,
			by: [[at[0], 2.3] as const],
		})),
);
/** The path alone goes over it. */
const over = lane(marks, -0.1).filter(
	({ between: [a, b] }) =>
		!back.some(({ between }) => between.includes(a) && between.includes(b)),
);

export const waterfallBasin: StagePlan = {
	version: 2,
	means:
		"The foot of a high waterfall between rocks and cedars in the mountains; its pool, and grass on both sides of the brook with room for something huge at every mark and place",
	marks,
	places,
	ways: [...back, ...over],
	reach: [["fall-path", "fall-path-beside"]],
	streams: {},
	shots: {
		wide: {
			means: "All of it, with the fall in the middle",
			eye: [0, 1.9, -8],
			to: [0, 2.1, 2],
			fov: 42,
		},
		medium: {
			means:
				"Those on the path and on the grass behind it, the fall beyond them",
			eye: [-6.4, 1.6, -4.4],
			to: [-3.9, 1.4, 2],
			fov: 34,
		},
		"low-by-the-pool": {
			means:
				"From near the ground at one end of the grass: what is on it, one behind the other, before the fall",
			eye: [-9.2, 0.8, 1.3],
			to: [-4.6, 1.1, 4.8],
			fov: 60,
		},
		"close-to-the-pool": {
			means: "From near the ground, close to what is at `pool-shore`",
			eye: [-1.9, 0.6, 2.2],
			to: [-5.4, 0.95, 4.9],
			fov: 64,
		},
		"on-the-fall-path": {
			means: "Close to those on the path",
			eye: [-6.3, 1.5, -2.7],
			to: [-4.65, 1.15, 0.85],
			fov: 34,
		},
		"low-on-the-fall-path": {
			means:
				"Whoever is on the path from head to foot, and what lies there before them",
			eye: [-6.3, 1.05, -4.1],
			to: [-4.3, 0.95, 0.5],
			fov: 34,
		},
		"ground-of-the-fall-path": {
			means: "Close to what lies on the path before whoever is there",
			eye: [-5.9, 0.85, -2.1],
			to: [-4.2, 0.36, 0.62],
			fov: 30,
		},
		"across-the-brook": {
			means: "The same beyond the brook",
			eye: [6.4, 1.6, -4.4],
			to: [3.9, 1.4, 2],
			fov: 34,
		},
		above: {
			means: "From high up: who is where",
			eye: [0, 11, -7.5],
			to: [0, 0, 1.4],
			fov: 46,
		},
	},
	opening: "wide",
};
