/**
 * What may be asked of a room, and the styles: a style says what is usual for all that is not asked for, so that one word
 * makes a room of a kind, and any other value changes that one thing in it.
 */
import {
	ceilings,
	doors,
	gates,
	heads,
	lampKinds,
	pillarKinds,
	ranges,
	shapes,
	suns,
	windows,
} from "../algorithms/rooms";
import {
	type Asked,
	type Choice,
	type Range,
	understood,
	type Values,
} from "../algorithms/values";
import type { RoomStuff } from "../parts/rooms/kinds";

const keys = <K extends string>(of: Readonly<Record<K, unknown>>) =>
	Object.keys(of) as [K, ...K[]];
const number = (
	name: keyof typeof ranges,
	means: string,
	usual: number,
): Range => ({ means, usual, least: ranges[name][0], most: ranges[name][1] });
const stuffs = <const S extends readonly [RoomStuff, ...RoomStuff[]]>(of: S) =>
	of;
export const wallStuffs = stuffs([
	"cream-wall",
	"white-wall",
	"sage-wall",
	"blue-wall",
	"slate-wall",
	"red-wall",
	"loam-wall",
	"striped-wall",
	"boarded-wall",
	"timber-wall",
	"brick-wall",
	"grey-brick-wall",
	"stone-wall",
	"tiled-wall",
	"star-tiles",
	"ribbed-wall",
	"block-wall",
	"concrete-wall",
]);
const floorStuffs = stuffs([
	"oak-floor",
	"dark-floor",
	"herring-floor",
	"slab-floor",
	"checked-floor",
	"grey-pavers",
	"clay-pavers",
	"star-tiles",
	"tatami-floor",
	"carpet-floor",
	"painted-floor",
]);
const ceilingStuffs = stuffs([
	"white-ceiling",
	"cedar-ceiling",
	"dark-ceiling",
	"steel-ceiling",
]);
/** What boards, frames and leaves are of. */
const joinery = [
	"white-paint",
	"oak",
	"walnut",
	"cedar",
	"black-steel",
	"lacquer",
	"vermilion",
	"paint-green",
	"paint-blue",
	"iron",
	"grey-body",
] as const satisfies readonly RoomStuff[];
export const gateStuffs = [
	"grey-body",
	"white-paint",
	"alu",
	"zinc",
	"black-steel",
	"paint-green",
	"paint-blue",
] as const satisfies readonly RoomStuff[];
const pillarStuffs = [
	"white-paint",
	"plaster",
	"concrete",
	"granite",
	"oak",
	"walnut",
	"cedar",
	"vermilion",
	"lacquer",
	"iron",
	"grey-body",
] as const satisfies readonly RoomStuff[];

export const styleNames = [
	"western",
	"japanese",
	"chinese",
	"middle-eastern",
	"medieval",
	"loft",
	"garage",
	"warehouse",
] as const;
export type StyleName = (typeof styleNames)[number];

export const roomValues = {
	style: {
		means:
			"the kind of house, which says what is usual for all else here: japanese has tatami, shoji and sliding doors; chinese lattices, a moon gate and red pillars; middle-eastern horseshoe arches, pierced screens and tiles; medieval stone and candles; loft brick and steel; garage a wide door for a car, walls of blocks and a floor of concrete; warehouse a high hall of steel with a shutter",
		usual: "western",
		of: styleNames,
	},
	shape: {
		means: "its outline from above; bay: a box with a bay at the back",
		usual: "box",
		of: shapes,
	},
	wide: number("wide", "how wide it is", 6),
	deep: number("deep", "how deep it is", 5),
	high: number("high", "how high its walls are", 2.7),
	ceiling: {
		means: "shed goes up towards the back, gable to a ridge",
		usual: "flat",
		of: ceilings,
	},
	rise: number("rise", "how much higher a ceiling that rises gets", 1.2),
	beams: {
		means:
			"what lies under the ceiling: battens are thin and close together, heavy ones far apart, steel ones have flanges and bear thinner ones",
		usual: "none",
		of: ["none", "battens", "beams", "heavy", "steel"],
	},
	windows: number("windows", "how many windows, as far as there is room", 2),
	window: {
		means:
			"what its windows are like: grid has many small panes, shoji paper on laths, a screen is of pierced wood",
		usual: "sash",
		of: keys(windows),
	},
	windowHead: {
		means: "what they end in above; round: a circle",
		usual: "flat",
		of: heads,
	},
	windowWide: number("windowWide", "how wide a window is", 1.1),
	windowHigh: number("windowHigh", "how high a window is", 1.45),
	windowLow: number(
		"windowLow",
		"how high over the floor a window begins",
		0.8,
	),
	doors: number("doors", "how many doors", 1),
	door: {
		means:
			"what its doors are like; slide: sliding panels, none: an opening without a door",
		usual: "panelled",
		of: keys(doors),
	},
	doorHead: {
		means: "what they end in above; round: a moon gate",
		usual: "flat",
		of: heads,
	},
	doorWide: number("doorWide", "how wide a door is", 0.88),
	doorHigh: number("doorHigh", "how high a door is", 2.04),
	doorOpen: number("doorOpen", "how far the doors stand open, 0 to 1", 0),
	gates: number(
		"gates",
		"how many wide doors that go up, as for a car: it has them besides its doors",
		0,
	),
	gate: {
		means:
			"what these are like: a shutter rolls up into a box, a sectional one is of panels that run back under the ceiling",
		usual: "shutter",
		of: gates,
	},
	gateWide: number("gateWide", "how wide such a one is", 2.7),
	gateHigh: number(
		"gateHigh",
		"how high it is, with the 0.3 m that it goes up into",
		2.5,
	),
	gateOpen: number(
		"gateOpen",
		"how far they are up, 0 to 1: daylight comes in under them",
		0,
	),
	pillars: number("pillars", "how many pillars stand along the walls", 0),
	pillar: {
		means:
			"what its pillars are like: a column has a foot and a head, a drum is of wood on a stone, an h-beam of steel",
		usual: "column",
		of: pillarKinds,
	},
	pillarWide: number("pillarWide", "how thick a pillar is", 0.26),
	lamps: number("lamps", "how many lamps hang from the ceiling", 1),
	lamp: {
		means:
			"what its lamps are like: flush is close to the ceiling, paper a ball, lantern Chinese, pierced of brass with holes, candles on an iron ring, highbay a bell of metal high up in a hall",
		usual: "chandelier",
		of: keys(lampKinds),
	},
	wallStuff: {
		means: "what its walls look like",
		usual: "cream-wall",
		of: wallStuffs,
	},
	dado: {
		means: "what the lower part of the walls is of",
		usual: "none",
		of: ["none", ...wallStuffs],
	},
	dadoHigh: {
		means: "how high that lower part goes",
		usual: 0.95,
		least: 0.4,
		most: 1.6,
	},
	floorStuff: {
		means: "what its floor is of",
		usual: "herring-floor",
		of: floorStuffs,
	},
	ceilingStuff: {
		means: "what its ceiling is of",
		usual: "white-ceiling",
		of: ceilingStuffs,
	},
	trimStuff: {
		means:
			"what the boards at the foot of the walls and round the openings are of, and the beams",
		usual: "white-paint",
		of: joinery,
	},
	windowStuff: {
		means: "what the frames of its windows are of",
		usual: "white-paint",
		of: joinery,
	},
	doorStuff: {
		means: "what its doors are of",
		usual: "white-paint",
		of: joinery,
	},
	gateStuff: {
		means: "what the wide doors that go up are of",
		usual: "grey-body",
		of: gateStuffs,
	},
	pillarStuff: {
		means: "what its pillars are of",
		usual: "white-paint",
		of: pillarStuffs,
	},
	skirting: {
		means: "how high the boards at the foot of the walls are; 0: none",
		usual: 0.13,
		least: 0,
		most: 0.3,
	},
	casing: {
		means: "how wide the boards round windows and doors are; 0: none",
		usual: 0.085,
		least: 0,
		most: 0.16,
	},
	crown: {
		means: "whether a moulding goes round under a flat ceiling",
		usual: "yes",
		of: ["no", "yes"],
	},
	posts: {
		means:
			"metres from one post in the walls to the next, as in a house of timber; 0: none",
		usual: 0,
		least: 0,
		most: 2.4,
	},
	sun: {
		means:
			"where the sun comes in from; front: over the shoulder of whoever looks in, none: a room without daylight",
		usual: "front",
		of: suns,
	},
} as const satisfies Values;
export type RoomValues = Asked<typeof roomValues>;
/** What is asked for: any of them. */
type RoomAsked = Partial<RoomValues>;

/** What is usual in each style, where that is not as in a western one. */
export const styles: Readonly<Record<StyleName, RoomAsked>> = {
	western: {},
	japanese: {
		wide: 5.46,
		deep: 4.55,
		high: 2.42,
		beams: "battens",
		windows: 2,
		window: "shoji",
		windowWide: 1.7,
		windowHigh: 1.36,
		windowLow: 0.42,
		door: "slide",
		doorWide: 1.7,
		doorHigh: 1.8,
		pillar: "square",
		pillarWide: 0.14,
		lamp: "paper",
		wallStuff: "loam-wall",
		floorStuff: "tatami-floor",
		ceilingStuff: "cedar-ceiling",
		trimStuff: "cedar",
		windowStuff: "cedar",
		doorStuff: "cedar",
		pillarStuff: "cedar",
		skirting: 0,
		casing: 0,
		crown: "no",
		posts: 1.82,
	},
	chinese: {
		wide: 6.6,
		high: 3.2,
		beams: "beams",
		window: "lattice",
		windowWide: 1.3,
		windowHigh: 1.6,
		windowLow: 0.85,
		door: "none",
		doorHead: "round",
		doorWide: 2.2,
		pillars: 4,
		pillar: "drum",
		pillarWide: 0.24,
		lamps: 2,
		lamp: "lantern",
		wallStuff: "white-wall",
		dado: "grey-brick-wall",
		dadoHigh: 0.8,
		floorStuff: "grey-pavers",
		ceilingStuff: "dark-ceiling",
		trimStuff: "walnut",
		windowStuff: "vermilion",
		doorStuff: "walnut",
		pillarStuff: "vermilion",
		skirting: 0,
		casing: 0.07,
		crown: "no",
	},
	"middle-eastern": {
		wide: 6.6,
		high: 3.4,
		beams: "beams",
		windows: 3,
		window: "screen",
		windowHead: "horseshoe",
		windowWide: 1,
		windowHigh: 1.7,
		windowLow: 0.9,
		door: "double",
		doorHead: "horseshoe",
		doorWide: 1.5,
		doorHigh: 2.5,
		pillar: "slender",
		pillarWide: 0.18,
		lamps: 3,
		lamp: "pierced",
		wallStuff: "white-wall",
		dado: "star-tiles",
		dadoHigh: 1.05,
		floorStuff: "clay-pavers",
		ceilingStuff: "dark-ceiling",
		trimStuff: "walnut",
		windowStuff: "walnut",
		doorStuff: "walnut",
		pillarStuff: "white-paint",
		skirting: 0,
		casing: 0,
		crown: "no",
	},
	medieval: {
		wide: 7,
		high: 3.1,
		ceiling: "gable",
		rise: 1.8,
		beams: "heavy",
		window: "grid",
		windowHead: "pointed",
		windowWide: 0.9,
		windowHigh: 1.8,
		windowLow: 1,
		door: "plank",
		doorHead: "arch",
		doorWide: 1.15,
		doorHigh: 2.2,
		pillar: "round",
		pillarWide: 0.4,
		lamps: 2,
		lamp: "candles",
		wallStuff: "stone-wall",
		floorStuff: "slab-floor",
		ceilingStuff: "dark-ceiling",
		trimStuff: "walnut",
		windowStuff: "iron",
		doorStuff: "walnut",
		pillarStuff: "granite",
		skirting: 0,
		casing: 0,
		crown: "no",
	},
	loft: {
		wide: 7.4,
		high: 3.6,
		beams: "heavy",
		windows: 3,
		window: "grid",
		windowWide: 1.9,
		windowHigh: 2.1,
		windowLow: 0.7,
		door: "flush",
		doorStuff: "black-steel",
		pillar: "round",
		lamps: 3,
		lamp: "pendant",
		wallStuff: "brick-wall",
		floorStuff: "slab-floor",
		trimStuff: "black-steel",
		windowStuff: "black-steel",
		pillarStuff: "iron",
		skirting: 0,
		casing: 0,
		crown: "no",
	},
	garage: {
		wide: 6,
		deep: 5.6,
		high: 2.8,
		windows: 2,
		window: "sliding",
		windowWide: 1.2,
		windowHigh: 0.7,
		windowLow: 1.3,
		door: "flush",
		gates: 1,
		gate: "sectional",
		gateStuff: "white-paint",
		pillar: "square",
		lamps: 2,
		lamp: "tube",
		wallStuff: "white-wall",
		dado: "block-wall",
		dadoHigh: 1.2,
		floorStuff: "slab-floor",
		trimStuff: "grey-body",
		windowStuff: "grey-body",
		doorStuff: "grey-body",
		pillarStuff: "concrete",
		skirting: 0,
		casing: 0.05,
		crown: "no",
	},
	warehouse: {
		wide: 11,
		deep: 8.6,
		high: 4.6,
		ceiling: "gable",
		rise: 1.3,
		beams: "steel",
		windows: 4,
		window: "fixed",
		windowWide: 2,
		windowHigh: 0.8,
		windowLow: 3.2,
		door: "flush",
		gates: 1,
		gateWide: 3.6,
		gateHigh: 3.5,
		pillar: "h-beam",
		pillarWide: 0.25,
		lamps: 6,
		lamp: "highbay",
		wallStuff: "ribbed-wall",
		dado: "block-wall",
		dadoHigh: 1.2,
		floorStuff: "painted-floor",
		ceilingStuff: "steel-ceiling",
		trimStuff: "grey-body",
		windowStuff: "grey-body",
		doorStuff: "grey-body",
		pillarStuff: "grey-body",
		skirting: 0,
		casing: 0.05,
		crown: "no",
		posts: 2.4,
	},
};

/** All the values of a room: what is asked for, and what is usual in its style for all the rest. The first that is not to be had stops it. */
export function roomAsked(
	asked: Readonly<Record<string, unknown>> = {},
): RoomValues {
	const { style } = understood(
		{ style: roomValues.style },
		asked.style === undefined ? {} : { style: asked.style },
	);
	const said = Object.fromEntries(
		Object.entries(asked).filter(([, value]) => value !== undefined),
	);
	return understood(roomValues, { ...styles[style], ...said });
}
/** The table as it stands for one style: for a page to offer. */
export const valuesIn = (style: StyleName): Values =>
	Object.fromEntries(
		Object.entries(roomValues).map(([name, own]) => {
			const usual =
				name === "style" ? style : styles[style][name as keyof RoomAsked];
			return [
				name,
				(usual === undefined ? own : { ...own, usual }) as Range | Choice,
			];
		}),
	);
