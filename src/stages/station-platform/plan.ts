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
		open: true,
	},
	waiting: {
		means: "On the platform, where one waits for the train",
		at: [-2.6, ROW],
		spot: [-2.6, BEFORE],
		open: true,
	},
	"waiting-beside": {
		means: "On the platform too, within reach of whoever is at `waiting`",
		at: [-1.65, ROW],
		spot: [-1.65, BEFORE],
		open: true,
	},
	"train-door": {
		means: "On the platform, where a train's door would open",
		at: [1.65, ROW],
		spot: [1.65, BEFORE],
		open: true,
	},
	"train-door-beside": {
		means: "On the platform too, within reach of whoever is at `train-door`",
		at: [2.6, ROW],
		spot: [2.6, BEFORE],
		open: true,
	},
	"platform-right": {
		means: "On the platform, some way along it to the right",
		at: [4.9, ROW],
		spot: [4.9, BEFORE],
		open: true,
	},
} satisfies StagePlan["marks"];

/** The bench by the fence in the middle has four seats: two that are not next to each other are sat on. */
export const BENCH = { x: 0, z: -8.15 } as const;
const [LEFT, RIGHT] = [BENCH.x - 0.82, BENCH.x + 0.26] as const;
const AT_BENCH = -7.76;
const byBench = {
	bench: {
		means: "Before the bench by the fence, behind all the others",
		at: [LEFT, AT_BENCH],
		// (Beside the feet of whoever sits there, and off the way to them.)
		spot: [LEFT - 0.38, AT_BENCH + 0.4],
	},
	"bench-beside": {
		means: "Before the same bench, within reach of whoever is at `bench`",
		at: [RIGHT, AT_BENCH],
		spot: [RIGHT + 0.38, AT_BENCH + 0.4],
	},
} satisfies StagePlan["marks"];
/** Behind those who wait at the platform's edge. */
const BEHIND = -6.4;
const toBench = Object.entries(byBench).flatMap(
	([
		bench,
		{
			at: [x],
		},
	]) =>
		Object.entries(marks).map(([name, { at }]) => ({
			between: [bench, name] as const,
			by: [
				[x, BEHIND],
				[at[0], BEHIND],
			] as const,
		})),
);

export const stationPlatform: StagePlan = {
	version: 5,
	means:
		"The platform of a small station by the sea, under the open sky; no train is there or comes",
	marks: { ...marks, ...byBench },
	places: {
		"bench-middle": {
			means: "On the bench, between those two seats",
			by: ["bench", "bench-beside"],
			at: [(LEFT + RIGHT) / 2, BENCH.z + 0.13],
			high: 0.49,
		},
	},
	seats: {
		"bench-seat": {
			means: "On the bench",
			by: "bench",
			kind: "chair",
			at: [LEFT, BENCH.z],
			high: 0.49,
		},
		"bench-seat-beside": {
			means: "On the bench, one seat further on",
			by: "bench-beside",
			kind: "chair",
			at: [RIGHT, BENCH.z],
			high: 0.49,
		},
	},
	ways: [
		...lane(marks, -4.6),
		...toBench,
		{
			between: ["bench", "bench-beside"],
			by: [[(LEFT + RIGHT) / 2, AT_BENCH + 0.2]],
		},
	],
	reach: [
		["waiting", "waiting-beside"],
		["train-door", "train-door-beside"],
		["bench", "bench-beside"],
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
		"at-the-bench": {
			means: "Close to those at `bench` and beside them",
			eye: [0.5, TOP + 1.35, -3.9],
			to: [(LEFT + RIGHT) / 2, TOP + 0.85, AT_BENCH],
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
