/**
 * Where one may stand, go and look from on the platform of a small station. It goes along x, and is seen from over the
 * rails, which lie before it on the side of +z; behind it are a fence, a shelter and the land beyond. Heights count from
 * the ground below the line, and places across it from the line itself: the platform is 9.05 m high.
 */
import type { StagePlan } from "../../play";
import { lane } from "../lane";

/** How high the platform is. */
const TOP = 9.05;
/** Across the line: where one stands, and where things are put down before one. */
const [ROW, BEFORE] = [-5.5, -4.95];

const marks = {
	"platform-left": {
		means: "On the platform, some way along it to the left",
		at: [-4.9, ROW],
		spot: [-4.9, BEFORE],
	},
	waiting: {
		means: "On the platform, where one waits for the train",
		at: [-2.6, ROW],
		spot: [-2.6, BEFORE],
	},
	"waiting-beside": {
		means: "On the platform too, within reach of whoever is at `waiting`",
		at: [-1.65, ROW],
		spot: [-1.65, BEFORE],
	},
	"train-door": {
		means: "On the platform, where a train's door would open",
		at: [1.65, ROW],
		spot: [1.65, BEFORE],
	},
	"train-door-beside": {
		means: "On the platform too, within reach of whoever is at `train-door`",
		at: [2.6, ROW],
		spot: [2.6, BEFORE],
	},
	"platform-right": {
		means: "On the platform, some way along it to the right",
		at: [4.9, ROW],
		spot: [4.9, BEFORE],
	},
} satisfies StagePlan["marks"];

export const stationPlatform: StagePlan = {
	version: 2,
	means:
		"The platform of a small station by the sea, under the open sky; no train is there or comes",
	marks,
	ways: lane(marks, -4.6),
	reach: [
		["waiting", "waiting-beside"],
		["train-door", "train-door-beside"],
	],
	streams: {},
	shots: {
		wide: {
			means: "All of the platform that is played on, from over the rails",
			eye: [0, TOP + 1.9, 5.2],
			to: [0, TOP + 1.45, ROW],
			fov: 35,
		},
		medium: {
			means: "Closer to those who wait in the middle",
			eye: [0, TOP + 1.55, 1.4],
			to: [0, TOP + 1.05, ROW],
			fov: 34,
		},
		"at-waiting": {
			means: "Close to those at `waiting`",
			eye: [-1.4, TOP + 1.5, -1.6],
			to: [-2.15, TOP + 1.12, ROW],
			fov: 34,
		},
		"at-the-train-door": {
			means: "Close to those at `train-door`",
			eye: [1.4, TOP + 1.5, -1.6],
			to: [2.15, TOP + 1.12, ROW],
			fov: 34,
		},
		"along-the-platform": {
			means: "Down the platform and the rails, from its left",
			eye: [-10.4, TOP + 1.7, -2.3],
			to: [0, TOP + 1, ROW + 0.4],
			fov: 40,
		},
		above: {
			means: "All the marks from high up: who is where",
			eye: [0, TOP + 3.7, 5.2],
			to: [0, TOP + 0.3, ROW],
			fov: 37,
		},
	},
	opening: "wide",
};
