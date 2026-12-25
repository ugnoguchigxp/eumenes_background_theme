/**
 * Where one may stand, go and look from by a temple's pond. The path comes from the gate along x and goes on over the
 * water on a low bridge of stone; beyond it, on the side of +z, lie the island with its pine and the waterfall.
 */
import type { StagePlan } from "../../play";
import { lane } from "../lane";

const marks = {
	path: {
		means: "The path from the garden's gate, some way before the pond",
		at: [-5.9, 0.3],
		spot: [-5.9, -0.3],
		open: true,
	},
	"path-end": {
		means: "The end of the path, right before the bridge",
		at: [-2, 0.35],
		spot: [-2, -0.25],
		open: true,
	},
	"path-end-beside": {
		means: "The end of the path too, within reach of whoever is at `path-end`",
		at: [-2.95, 0.35],
		spot: [-2.95, -0.25],
		open: true,
	},
	bridge: {
		means: "On the bridge, a few steps out over the water",
		at: [1.2, 0.4],
		spot: [1.2, -0.2],
		tight: true,
	},
	"bridge-beside": {
		means: "On the bridge too, within reach of whoever is at `bridge`",
		at: [2.15, 0.4],
		spot: [2.15, -0.2],
		tight: true,
	},
	"bridge-far": {
		means: "Further out on the bridge, towards the other bank",
		at: [6.3, 0.1],
		spot: [6.3, -0.45],
		tight: true,
	},
} satisfies StagePlan["marks"];

export const gardenPond: StagePlan = {
	version: 4,
	means:
		"The pond of a temple's garden: a path of laid stones that leads onto a low bridge of stone slabs",
	marks,
	ways: lane(marks, -0.5),
	reach: [
		["path-end", "path-end-beside"],
		["bridge", "bridge-beside"],
	],
	streams: {},
	shots: {
		wide: {
			means: "The end of the path, the bridge and the pond behind them",
			eye: [0.3, 1.9, -11],
			to: [0.2, 1, 0],
			fov: 41,
		},
		medium: {
			means: "Close to those at the end of the path and on the bridge",
			eye: [-0.3, 1.5, -6],
			to: [-0.3, 1, 0],
			fov: 34,
		},
		"at-the-path-end": {
			means: "Close to those at the end of the path",
			eye: [-1.6, 1.5, -3.7],
			to: [-2.45, 1.1, 0.35],
			fov: 34,
		},
		"on-the-bridge": {
			means: "Close to those on the bridge, the island behind them",
			eye: [0.8, 1.5, -3.7],
			to: [1.65, 1.1, 0.4],
			fov: 34,
		},
		above: {
			means: "All the marks from high up: who is where",
			eye: [0.6, 10, -9],
			to: [0.4, 0, 0.6],
			fov: 40,
		},
	},
	opening: "wide",
};
