/**
 * What may be asked of a railway station. Two values tell how old it is: `built`, when what lasts was put up (roofs, bridges, the
 * house, the platform's edge), and `seen`, when one stands there: what is renewed every twenty years (signs, lamps, paving, lifts)
 * is of that time. All that is not asked for is as such a station had it (./styles.ts).
 */
import type { WordedValues } from "../values";

export const lands = ["japan", "west"] as const;
export type Land = (typeof lands)[number];
export const eras = ["1900", "1950", "1980", "now"] as const;
export type Era = (typeof eras)[number];

export const roofs = [
	"none",
	"gable",
	"lean",
	"butterfly",
	"flat",
	"upswept",
	"barrel",
	"saw",
	"hall",
] as const;
export const bearers = [
	"iron",
	"timber",
	"rail",
	"concrete",
	"steel",
	"tube",
] as const;
export const edges = ["none", "dagger", "scale", "glass", "fascia"] as const;
export const covers = [
	"tile",
	"slate",
	"corrugated",
	"folded",
	"glass",
	"membrane",
] as const;
/** Colours of paint, all of them with grey in them. */
export const paints = {
	bare: [0.4, 0.4, 0.39],
	cream: [0.66, 0.62, 0.52],
	white: [0.7, 0.7, 0.68],
	grey: [0.5, 0.52, 0.53],
	dark: [0.24, 0.25, 0.26],
	green: [0.3, 0.38, 0.33],
	brown: [0.37, 0.29, 0.23],
	red: [0.5, 0.29, 0.26],
	blue: [0.31, 0.39, 0.47],
} as const;

export const station = {
	land: {
		means:
			"whose stations it is like: those of Japan, or of the West, most of all of Britain",
		usual: "japan",
		of: lands,
	},
	built: {
		means:
			"when it was put up: about 1900, about 1950, about 1980 or now. Its roofs, its bridges, its house and the edge of its platforms are of that time",
		usual: "now",
		of: eras,
	},
	seen: {
		means:
			"when one sees it, never before it was built: its signs, lamps, paving, lifts and machines are of that time",
		usual: "now",
		of: eras,
	},
	size: {
		means:
			"how large it is: a halt without staff, a small station, one of a town, or a great one",
		usual: "town",
		of: ["halt", "small", "town", "great"],
	},
	laid: {
		means:
			"how its platforms lie: one beside the rails, two that face each other, islands between the rails, or rails that end at a cross platform",
		usual: "side",
		of: ["side", "facing", "island", "terminus"],
	},
	tracks: {
		means: "how many tracks there are",
		usual: 2,
		least: 1,
		most: 6,
		whole: true,
	},
	long: {
		means: "how many metres long its platforms are",
		usual: 90,
		least: 20,
		most: 200,
	},
	wide: { means: "how wide each platform is", usual: 6.5, least: 3, most: 14 },
	high: {
		means:
			"how high the platforms are over the rails: about 0.55 on the continent of Europe, 0.92 in Britain, up to 1.1 in Japan",
		usual: 1.1,
		least: 0.3,
		most: 1.25,
	},
	roof: {
		means:
			"how the roof over a platform goes: none, two slopes (gable), one (lean), two that fall to the middle (butterfly), flat, one that rises to the rails (upswept), round (barrel), many small ones side by side (saw), or one great roof over the rails too (hall)",
		usual: "flat",
		of: roofs,
	},
	bears: {
		means:
			"what holds the roof up: columns of cast iron, posts of wood with braces, old rails that were bent, concrete that grows wider to the top, beams of steel, or thin tubes that branch",
		usual: "steel",
		of: bearers,
	},
	rows: {
		means:
			"how its columns stand: in one row, in two, or along a wall behind that shuts the platform off",
		usual: "one",
		of: ["one", "two", "wall"],
	},
	edge: {
		means:
			"what hangs from the roof's edge: nothing, boards cut to points, small scales, panes of glass, or a flat board",
		usual: "fascia",
		of: edges,
	},
	cover: {
		means: "what the roof is covered with",
		usual: "folded",
		of: covers,
	},
	covered: {
		means: "how much of a platform's length has a roof, from 0 to 1",
		usual: 0.7,
		least: 0,
		most: 1,
	},
	exit: {
		means:
			"which way one leaves a platform: on the level, up, down, or up at one place and down at another",
		usual: "up",
		of: ["level", "up", "down", "both"],
	},
	stairs: {
		means: "how many flights of stairs go from each platform",
		usual: 1,
		least: 1,
		most: 3,
		whole: true,
	},
	stairWay: {
		means:
			"which way one goes on the stairs, seen from before the platform: to the left, to the right, or two flights back to back",
		usual: "right",
		of: ["left", "right", "back-to-back"],
	},
	escalators: {
		means: "which way its escalators run, if it has any",
		usual: "none",
		of: ["none", "up", "down", "both"],
	},
	lifts: {
		means: "how many lifts for passengers go from each platform",
		usual: 1,
		least: 0,
		most: 2,
		whole: true,
	},
	ramp: {
		means: "whether a slope goes up to the platform for wheels, 0 or 1",
		usual: 0,
		least: 0,
		most: 1,
		whole: true,
	},
	crossing: {
		means:
			"how one gets over the rails: not at all, on boards between them, over a footbridge, through a passage under them, or through a hall that stands over them",
		usual: "bridge",
		of: ["none", "boards", "bridge", "passage", "over"],
	},
	house: {
		means:
			"what the station's house is of: none, wood, brick, concrete, panels, or glass",
		usual: "glass",
		of: ["none", "wood", "brick", "concrete", "panel", "glass"],
	},
	lamp: {
		means:
			"what lights it: lamps of oil or gas, bulbs under shades, tubes, or flat bright strips",
		usual: "strip",
		of: ["none", "gas", "shade", "tube", "strip"],
	},
	signs: {
		means:
			"what its signs are: boards painted by hand, plates of enamel, boxes with a light in them, or thin ones with a band of colour",
		usual: "band",
		of: ["none", "brush", "enamel", "box", "band"],
	},
	nameBoards: {
		means:
			"how the boards with the station's name are put up: on feet of their own, hung from the roof wherever there is one, or both",
		usual: "standing",
		of: ["standing", "hung", "both"],
	},
	clock: {
		means: "how many clocks hang on each platform",
		usual: 1,
		least: 0,
		most: 2,
		whole: true,
	},
	benches: {
		means: "how many benches stand on each platform",
		usual: 3,
		least: 0,
		most: 10,
		whole: true,
	},
	kiosk: {
		means: "whether each platform has a small shop, 0 or 1",
		usual: 0,
		least: 0,
		most: 1,
		whole: true,
	},
	vending: {
		means: "how many machines that sell drinks stand on each platform",
		usual: 1,
		least: 0,
		most: 4,
		whole: true,
	},
	platformDoors: {
		means:
			"what keeps one from the rails where no train is: nothing, gates as high as a waist, or a wall of glass up to the roof",
		usual: "none",
		of: ["none", "gates", "wall"],
	},
	paint: {
		means: "the colour of its iron, its steel and its painted wood",
		usual: "white",
		of: Object.keys(paints) as (keyof typeof paints)[],
	},
	wear: {
		means:
			"how much weather and use one sees on it, from 0, as new, to 1: rust, stains and grass between the stones",
		usual: 0.3,
		least: 0,
		most: 1,
	},
	name: {
		means:
			"the station's name, on its signs: any words; without any there are marks that nobody can read",
		usual: "",
		longest: 24,
	},
	reading: {
		means:
			"what stands smaller under the name on the boards of a platform: how it is read, or the same in other letters",
		usual: "",
		longest: 40,
	},
	before: {
		means:
			"the name of the station before it, on the same boards: the next one to the left of whoever looks over the rails at the platform",
		usual: "",
		longest: 24,
	},
	after: {
		means: "the name of the next station to the right",
		usual: "",
		longest: 24,
	},
} as const satisfies WordedValues;
