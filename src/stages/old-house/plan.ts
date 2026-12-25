/** Where one may stand, go and look from in an old farmhouse. One looks in from +z, where it has no wall. */
import type { StagePlan } from "../../play";

export const oldHouse: StagePlan = {
	version: 2,
	means:
		"The earthen floor of an old farmhouse, with a long table to work at, a stove, and a raised wooden floor behind",
	marks: {
		door: {
			means: "Just inside the door to the outside",
			at: [-3.1, -1.6],
			spot: [-2.6, -1.3],
		},
		table: {
			means: "Behind the middle of the long table, facing whoever watches",
			at: [0, -0.55],
			spot: [0, 0.05],
			high: 0.6,
		},
		beside: {
			means: "Behind the same table, within reach of whoever is at `table`",
			at: [0.95, -0.55],
			spot: [0.95, 0.05],
			high: 0.6,
		},
		stove: {
			means: "Before the earthen stove, where one cooks",
			at: [-1.9, -2.3],
			spot: [-1.9, -1.7],
		},
		step: {
			means: "At the edge of the raised wooden floor, on which things may lie",
			// (Half turned from whoever watches, so that what lies there is seen past them.)
			at: [2.35, -1.65],
			spot: [2.7, -2.18],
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
	],
	reach: [["table", "beside"]],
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
