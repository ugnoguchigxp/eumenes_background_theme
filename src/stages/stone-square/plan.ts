/**
 * Where one may stand, go and look from on the square of an old town of stone. The street comes along x, with its
 * houses on the side of -z and the rails of a tram in its cobbles; on the side of +z the square lies open, between a
 * glasshouse towards -x and a tower full of engines towards +x, and behind it all goes a viaduct.
 */
import type { StagePlan } from "../../play";
import { lane } from "../lane";

/** They stand on the slabs along the square's edge; one walks before them, on this side of the street lamps. */
const marks = {
	glasshouse: {
		means: "By the low wall of the glasshouse's garden, at its way in",
		at: [-5.4, 4.5],
		spot: [-5.4, 3.9],
		open: true,
	},
	meeting: {
		means: "Where people meet, at the corner of the glasshouse's wall",
		at: [-1, 4.5],
		spot: [-1, 3.9],
		open: true,
	},
	"meeting-beside": {
		means: "At the corner too, within reach of whoever is at `meeting`",
		at: [-1.95, 4.5],
		spot: [-1.95, 3.9],
		open: true,
	},
	square: {
		means: "Where the square opens towards the arches of the viaduct",
		at: [2, 4.5],
		spot: [2, 3.9],
		open: true,
	},
	"square-beside": {
		means: "There too, within reach of whoever is at `square`",
		at: [2.95, 4.5],
		spot: [2.95, 3.9],
		open: true,
	},
	tower: {
		means: "Further along the square, on the way to the tower",
		at: [6, 4.5],
		spot: [6, 3.9],
		open: true,
	},
} satisfies StagePlan["marks"];

export const stoneSquare: StagePlan = {
	version: 4,
	means:
		"The square of an old town of stone: cobbles and tram rails, street lamps, a glasshouse, a tower and the arches of a viaduct",
	marks,
	ways: lane(marks, 3.7),
	reach: [
		["meeting", "meeting-beside"],
		["square", "square-beside"],
	],
	streams: {},
	shots: {
		wide: {
			means:
				"The square from the houses across the street, with all who are there",
			eye: [0.3, 1.8, -4],
			to: [0.3, 1.4, 4.5],
			fov: 46,
		},
		medium: {
			means:
				"Close to those at the corner of the wall and before the open square",
			eye: [0.5, 1.5, -1.2],
			to: [0.5, 1.2, 4.5],
			fov: 36,
		},
		"at-the-meeting": {
			means: "Close to those at the corner, the glasshouse behind them",
			eye: [-0.6, 1.5, 0.5],
			to: [-1.45, 1.15, 4.5],
			fov: 34,
		},
		"on-the-square": {
			means: "Close to those before the open square, the viaduct behind them",
			eye: [1.6, 1.5, 0.5],
			to: [2.45, 1.15, 4.5],
			fov: 34,
		},
		"along-the-street": {
			means: "Along the row of them, down the street to its gates",
			eye: [-9, 1.7, 1],
			to: [0, 1.3, 4],
			fov: 40,
		},
		above: {
			means: "All the marks from high up: who is where",
			eye: [0.3, 6.2, -3.4],
			to: [0.3, 0.6, 4.2],
			fov: 52,
		},
	},
	opening: "wide",
};
