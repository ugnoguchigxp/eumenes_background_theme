/** Where one may stand, go and look from in an old farmhouse. One looks in from +z, where it has no wall. */
import type { StagePlan } from "../../play";

export const oldHouse: StagePlan = {
	version: 4,
	means:
		"The earthen floor of an old farmhouse, with a long table to work at, a stove, and a raised wooden floor behind",
	marks: {
		door: {
			means: "Just inside the door to the outside",
			at: [-3.1, -1.6],
			spot: [-2.6, -1.3],
			tight: true,
		},
		table: {
			means: "Behind the middle of the long table, facing whoever watches",
			at: [0, -0.55],
			spot: [0, 0.05],
			high: 0.6,
			tight: true,
		},
		beside: {
			means: "Behind the same table, within reach of whoever is at `table`",
			at: [0.95, -0.55],
			spot: [0.95, 0.05],
			high: 0.6,
			tight: true,
		},
		stove: {
			means: "Before the earthen stove, where one cooks",
			at: [-1.9, -2.3],
			spot: [-1.9, -1.7],
			tight: true,
		},
		step: {
			means: "At the edge of the raised wooden floor, on which things may lie",
			// (Half turned from whoever watches, so that what lies there is seen past them.)
			at: [2.35, -1.65],
			spot: [2.7, -2.18],
			high: 0.4,
			tight: true,
		},
		"step-beside": {
			means: "At the same edge, within reach of whoever is at `step`",
			at: [3.4, -1.65],
			spot: [3.08, -2.2],
			high: 0.4,
			tight: true,
		},
	},
	seats: {
		"step-edge": {
			means: "The edge of the raised floor, facing whoever watches",
			by: "step",
			kind: "chair",
			at: [2.35, -2.03],
			high: 0.4,
		},
		"step-edge-beside": {
			means: "The same edge, next to that",
			by: "step-beside",
			kind: "chair",
			at: [3.4, -2.03],
			high: 0.4,
		},
	},
	// (Behind those who stand at the table. So does the one from `table` to `beside`: a straight one would be the
	// shortest to `beside` from the door too, and that would lead through whoever stands at the table.)
	ways: [
		{
			between: ["table", "beside"],
			by: [
				[0, -1.2],
				[0.95, -1.2],
			],
		},
		{ between: ["door", "table"], by: [[-1.2, -1]] },
		{ between: ["door", "stove"] },
		{
			between: ["door", "beside"],
			by: [
				[-1.2, -1.35],
				[0.45, -1.45],
			],
		},
		{
			between: ["door", "step"],
			by: [
				[-1.2, -1.4],
				[0.5, -1.45],
			],
		},
		{ between: ["stove", "table"], by: [[-1, -1.4]] },
		{
			between: ["stove", "beside"],
			by: [
				[-1, -1.4],
				[0.45, -1.45],
			],
		},
		{
			between: ["stove", "step"],
			by: [
				[-1, -1.45],
				[0.5, -1.45],
			],
		},
		{ between: ["table", "step"], by: [[0.5, -1.45]] },
		{ between: ["beside", "step"] },
		// (Before whoever is at `step`, and not too near to them.)
		...(
			[
				["door", [-1.2, -1.4], [0.5, -1.45], [1.5, -1.4]],
				["stove", [-1, -1.45], [0.5, -1.45], [1.5, -1.4]],
				["table", [0.5, -1.45], [1.5, -1.4]],
				["beside"],
			] as const
		).map(([from, ...by]) => ({
			between: [from, "step-beside"] as const,
			by: [...by, [1.9, -0.78], [2.85, -0.82]] as const,
		})),
		{ between: ["step", "step-beside"], by: [[2.85, -0.82]] },
	],
	narrow: true,
	reach: [
		["table", "beside"],
		["step", "step-beside"],
	],
	streams: {},
	shots: {
		wide: {
			means: "All of the room, with the raised floor behind",
			eye: [0.4, 1.7, 6.4],
			to: [0, 1, -1.2],
			fov: 40,
		},
		medium: {
			means: "Close to whoever is at the table",
			eye: [0.45, 1.45, 3.6],
			to: [0.45, 1, -0.4],
			fov: 34,
		},
		above: {
			means: "All the marks from high up: who is where",
			eye: [0.2, 6.6, 4.2],
			to: [0, 0, -1.2],
			fov: 40,
		},
	},
	opening: "wide",
};
