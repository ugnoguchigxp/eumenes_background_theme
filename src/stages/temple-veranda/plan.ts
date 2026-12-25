/**
 * Where one may stand, go and look from on the veranda of a temple's hall. It goes along x under the eaves: behind it,
 * at -z, are the hall's sliding doors of paper, before it at +z a dry garden lies 0.8 m lower. Its posts stand 5.2 m
 * apart, and the middle of the stage is half way between two of them.
 */
import type { StagePlan } from "../../play";
import { lane } from "../lane";

const marks = {
	far: {
		means: "Along the veranda, beyond the next post",
		at: [-4.7, -0.4],
		spot: [-4.7, 0.2],
	},
	middle: {
		means: "Before the doors in the middle of the hall",
		at: [-0.5, -0.4],
		spot: [-0.5, 0.2],
	},
	"middle-beside": {
		means: "Before the doors too, within reach of whoever is at `middle`",
		at: [-1.45, -0.4],
		spot: [-1.45, 0.2],
	},
	"step-stone": {
		means: "Above the stone by which one steps down to the garden",
		at: [1.4, -0.4],
		spot: [1.4, 0.2],
	},
	near: {
		means: "On the other side, past the post there",
		at: [3.9, -0.4],
		spot: [3.9, 0.2],
	},
	"near-beside": {
		means: "There too, within reach of whoever is at `near`",
		at: [4.85, -0.4],
		spot: [4.85, 0.2],
	},
} satisfies StagePlan["marks"];

export const templeVeranda: StagePlan = {
	version: 3,
	means:
		"The veranda of a temple's hall: boards under wide eaves, doors of paper behind them, a garden of raked sand before them",
	marks,
	ways: lane(marks, 0.4),
	reach: [
		["middle", "middle-beside"],
		["near", "near-beside"],
	],
	streams: {},
	shots: {
		wide: {
			means: "The hall and its veranda, from out in the garden",
			eye: [0, 1.4, 9.4],
			to: [0, 1.15, 0],
			fov: 42,
		},
		medium: {
			means: "Close to those before the doors in the middle",
			eye: [0, 1.5, 6],
			to: [0, 1.05, -0.4],
			fov: 34,
		},
		"at-the-doors": {
			means: "Close to those at `middle` and beside them",
			eye: [-0.2, 1.5, 3.7],
			to: [-0.95, 1.1, -0.4],
			fov: 34,
		},
		"at-the-post": {
			means: "Close to those at `near` and beside them",
			eye: [4.9, 1.5, 3.7],
			to: [4.4, 1.1, -0.4],
			fov: 34,
		},
		"to-the-garden": {
			means: "Along the veranda from its end, the garden at its side",
			eye: [-7.2, 1.7, -0.9],
			to: [0, 0.9, 1.1],
			fov: 42,
		},
		above: {
			means: "All the marks from as high as the eaves let one look in",
			eye: [0, 3.4, 7.4],
			to: [0, 0.7, -0.3],
			fov: 48,
		},
	},
	opening: "wide",
};
