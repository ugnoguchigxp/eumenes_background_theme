/** Where one may stand, go and look from on the river's bank. The river flows towards +x, and lies on the side of +z. */
import type { StagePlan } from "../../play";

export const riverBank: StagePlan = {
	version: 4,
	means:
		"The shallow edge of a river below a grassy bank, where washing is done",
	marks: {
		bank: {
			means: "The top of the bank, at the end of the path from the village",
			at: [3.4, -6.2],
			spot: [3.4, -5.6],
		},
		"bank-beside": {
			means: "The top of the bank too, within reach of whoever is at `bank`",
			at: [2.45, -6.2],
			spot: [2.45, -5.6],
		},
		"washing-place": {
			means: "A flat stone at the water's edge, where washing is done",
			at: [1.4, -0.7],
			spot: [1.4, -0.1],
			water: { at: [1.4, 0.26], high: 0.13 },
		},
		shallows: {
			means: "Ankle-deep water, where what the river brings comes to rest",
			at: [-1.4, -0.35],
			spot: [-1.4, 0.25],
			afloat: true,
			tight: true,
		},
		upstream: {
			means: "The river before it reaches the bank; nobody can walk there",
			at: [-5.5, 1.2],
			spot: [-5, 1.5],
			afloat: true,
			tight: true,
		},
	},
	ways: [
		{
			between: ["bank", "washing-place"],
			by: [
				[3.1, -3.6],
				[2, -1.9],
			],
		},
		{ between: ["washing-place", "shallows"], by: [[0, -0.75]] },
		{ between: ["bank", "bank-beside"] },
		{
			between: ["bank-beside", "washing-place"],
			by: [
				[2.6, -3.7],
				[2, -1.9],
			],
		},
	],
	reach: [["bank", "bank-beside"]],
	streams: {
		"river-flow": {
			means: "The current, from upstream to the shallows",
			from: "upstream",
			to: "shallows",
			by: [
				[-3.6, 1.5],
				[-2.4, 0.8],
			],
			speed: 0.62,
		},
	},
	shots: {
		wide: {
			means: "All of the river's edge, with the bank behind it",
			eye: [2.9, 1.8, 8.4],
			to: [-0.35, 1, -0.8],
			fov: 38,
		},
		medium: {
			means: "Close to whoever is at the washing place or in the shallows",
			eye: [0.9, 1.35, 5.2],
			to: [0.05, 0.78, -0.5],
			fov: 32,
		},
		above: {
			means: "All the marks from high up: who is where",
			eye: [1.2, 9.8, 7.4],
			to: [-1, 0, -2.7],
			fov: 36,
		},
		"bank-close": {
			means: "Close to those who are at the top of the bank",
			eye: [1.9, 3.1, -0.6],
			to: [2.9, 2.6, -6],
			fov: 28,
		},
		"up-the-bank": {
			means:
				"From the top of the bank down to the river: whoever comes up the path is seen from before",
			eye: [6.6, 3.5, -9.6],
			to: [2.3, 1.7, -2.9],
			fov: 38,
		},
	},
	opening: "wide",
};
