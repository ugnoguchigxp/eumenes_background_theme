/**
 * What may be asked of the inside of a vehicle: a table for each, for what one has the others have not. The style says what
 * is usual for all that is not asked for, as with a room (../values.ts).
 */
import {
	type Asked,
	understood,
	type Choice,
	type Range,
	type Values,
} from "../../algorithms/values";
import type { RoomStuff } from "../../parts/rooms/kinds";
import type { Vehicle } from "./kinds";

const stuffs = <const S extends readonly [RoomStuff, ...RoomStuff[]]>(of: S) =>
	of;
const number = (
	means: string,
	usual: number,
	[least, most]: readonly [number, number],
): Range => ({ means, usual, least, most });
const whole = (
	means: string,
	usual: number,
	[least, most]: readonly [number, number],
): Range => ({ means, usual, least, most, whole: true });

const covers = [
	"nap-blue",
	"cushion-red",
	"felt",
	"upholstery",
	"brown-leather",
	"mesh-dark",
] as const satisfies readonly RoomStuff[];
const walls = stuffs([
	"white-wall",
	"cream-wall",
	"blue-wall",
	"sage-wall",
	"slate-wall",
	"white-body",
	"grey-body",
	"beige-plastic",
	"timber-wall",
	"boarded-wall",
	"ribbed-wall",
	"walnut",
	"paint-green",
]);
const floors = stuffs([
	"carpet-floor",
	"painted-floor",
	"slab-floor",
	"dark-floor",
	"oak-floor",
	"checked-floor",
	"steel-ceiling",
]);
const ceilings = stuffs([
	"white-ceiling",
	"cedar-ceiling",
	"dark-ceiling",
	"steel-ceiling",
	"white-body",
]);
const metals = [
	"steel",
	"alu",
	"brass",
	"white-metal",
] as const satisfies readonly RoomStuff[];

/** How its seats are side by side, with an aisle at each stroke. */
export const layouts = [
	"1-1",
	"1-2",
	"2-1",
	"2-2",
	"2-3",
	"3-2",
	"3-3",
	"1-1-1",
	"1-2-1",
	"2-2-2",
	"2-3-2",
	"2-4-2",
	"3-3-3",
	"3-4-3",
] as const;

export const classes = ["first", "business", "economy"] as const;
export const planeValues = {
	style: {
		means:
			"the class, which says what is usual for all else here: first has rooms of its own with doors, business seats with walls round them that are let down to beds, economy rows close behind one another",
		usual: "economy",
		of: classes,
	},
	wide: number(
		"how wide it is where it is widest: 3.5 has one aisle, 5.5 two",
		5.5,
		[2.6, 6.2],
	),
	high: number("how high its ceiling is in the middle", 2.35, [2.05, 2.7]),
	rows: whole("how many rows there are", 7, [1, 14]),
	pitch: number("metres from one row to the next", 0.81, [0.71, 2.5]),
	layout: {
		means: "how many sit side by side, with an aisle at each stroke",
		usual: "3-3-3",
		of: layouts,
	},
	seat: {
		means:
			"what its seats are like: a slim one, a wide one that leans far back, a pod with walls round it, or a suite with high walls and a door",
		usual: "slim",
		of: ["slim", "wide", "pod", "suite"],
	},
	seatWide: number(
		"how wide a seat is; as wide as there is room for, if that is less",
		0.44,
		[0.41, 0.85],
	),
	facing: {
		means:
			"which way they sit, for whoever looks in: towards them, or away, with the screens in their backs in sight",
		usual: "towards",
		of: ["towards", "away"],
	},
	recline: number("how far the seats are let down, 0 to 1", 0, [0, 1]),
	table: {
		means: "whether the tables are out",
		usual: "in",
		of: ["in", "out"],
	},
	screen: number(
		"how wide its screens are, as far as there is room; 0: none in the backs of seats",
		0.24,
		[0, 0.8],
	),
	bedding: {
		means: "what lies on a seat with walls round it",
		usual: "pillow",
		of: ["none", "pillow", "quilt"],
	},
	linen: {
		means: "whether a cloth lies where the head is on the backs",
		usual: "yes",
		of: ["no", "yes"],
	},
	bins: {
		means:
			"where there are lockers overhead: both are those along the sides, and over the middle where that is between two aisles",
		usual: "both",
		of: ["none", "sides", "both"],
	},
	windowWide: number("how wide a window is", 0.28, [0.2, 0.42]),
	windowHigh: number("how high a window is", 0.44, [0.28, 0.52]),
	windowEach: number(
		"metres from the middle of one window to the next",
		0.56,
		[0.45, 1.2],
	),
	blinds: number(
		"how many of the blinds are down, 0 to 1; which ones, the seed says",
		0.15,
		[0, 1],
	),
	curtains: {
		means: "what is in the aisles at both ends",
		usual: "open",
		of: ["none", "open", "shut"],
	},
	mood: {
		means:
			"the colour of its light: white, warm as over dinner, that of dusk, or blue for the night",
		usual: "white",
		of: ["white", "warm", "dusk", "blue"],
	},
	cover: {
		means: "what its seats are covered with",
		usual: "nap-blue",
		of: covers,
	},
	shellStuff: {
		means: "what the backs of the seats are of, or the walls round them",
		usual: "grey-body",
		of: ["grey-body", "white-body", "beige-plastic", "dark-plastic"],
	},
	trimStuff: {
		means: "what shelves and edges are of, where seats have walls",
		usual: "walnut",
		of: ["walnut", "oak", "alu", "brass", "black-marble"],
	},
	curtainStuff: {
		means: "what its curtains are of",
		usual: "wool-ink",
		of: ["wool-ink", "wool-plum", "wool-green", "nap-blue", "felt", "linen"],
	},
	wallStuff: { means: "what its walls are of", usual: "white-body", of: walls },
	floorStuff: {
		means: "what is on its floor",
		usual: "carpet-floor",
		of: floors,
	},
} as const satisfies Values;

export const coaches = [
	"commuter",
	"suburban",
	"local",
	"express",
	"bullet",
	"green",
] as const;
export const coachValues = {
	style: {
		means:
			"the kind of train, which says what is usual for all else here: commuter has long seats along its walls, and straps; suburban some of these by the doors and seats that face each other between; local such with high backs, in wood, under fans; express and bullet have rows that lean back, and green wide ones",
		usual: "commuter",
		of: coaches,
	},
	wide: number("how wide it is inside", 2.8, [2.3, 3.4]),
	long: number("how long a piece of it is made", 14, [5, 20]),
	high: number("how high its ceiling is in the middle", 2.28, [2.1, 2.7]),
	roof: {
		means: "whether its ceiling is flat with round shoulders, or a vault",
		usual: "flat",
		of: ["flat", "round"],
	},
	seats: {
		means:
			"how one sits: on long seats along the walls, on boxes of two that face each other, in rows, on long ones by the doors with boxes between them, or not at all",
		usual: "long",
		of: ["long", "box", "rows", "mixed", "none"],
	},
	layout: {
		means:
			"how many sit side by side left and right of the aisle, in rows and boxes",
		usual: "2-2",
		of: ["1-1", "1-2", "2-1", "2-2", "2-3", "3-2"],
	},
	pitch: number(
		"metres from one row to the next, or from one box to the next",
		0.96,
		[0.78, 2.2],
	),
	facing: {
		means:
			"which way rows sit, for whoever looks in: towards them, away, or by twos towards each other",
		usual: "towards",
		of: ["towards", "away", "pairs"],
	},
	seatWide: number(
		"how wide a place is in a row; as wide as there is room for, if that is less",
		0.45,
		[0.41, 0.6],
	),
	recline: number("how far the backs of rows are let down, 0 to 1", 0, [0, 1]),
	table: {
		means: "the tables in the backs of rows",
		usual: "shut",
		of: ["none", "shut", "open"],
	},
	places: {
		means: "whether each has a place of their own in a long seat",
		usual: "each",
		of: ["one", "each"],
	},
	ends: {
		means: "what stands at the ends of long seats, by the doors",
		usual: "pipe",
		of: ["none", "pipe", "board", "glass", "arms"],
	},
	straps: {
		means: "where straps hang to hold on to",
		usual: "all",
		of: ["none", "doors", "seats", "all"],
	},
	strapEach: number("metres from one strap to the next", 0.4, [0.2, 1.2]),
	strapLow: number(
		"how high over the floor their handles hang",
		1.63,
		[1.5, 1.85],
	),
	ring: {
		means: "what the handles are like",
		usual: "triangle",
		of: ["round", "triangle", "drop"],
	},
	ringStuff: {
		means: "what the handles are of",
		usual: "white-plastic",
		of: ["white-plastic", "dark-plastic", "beige-plastic", "bag-yellow", "oak"],
	},
	bandStuff: {
		means: "what the straps are of",
		usual: "white-plastic",
		of: ["white-plastic", "dark-plastic", "tan", "beige-plastic"],
	},
	poles: {
		means: "where poles stand from floor to ceiling",
		usual: "doors",
		of: ["none", "doors", "seats", "all"],
	},
	racks: {
		means: "what the racks for luggage along the walls are like",
		usual: "bars",
		of: ["none", "net", "bars", "glass", "board"],
	},
	adverts: {
		means: "whether sheets of advertising hang from the ceiling",
		usual: "yes",
		of: ["no", "yes"],
	},
	fans: whole("how many fans turn under the ceiling", 0, [0, 6]),
	screens: {
		means: "whether there are screens over the doors",
		usual: "yes",
		of: ["no", "yes"],
	},
	doors: whole(
		"how many doors there are on each side, as far as there is room",
		3,
		[0, 5],
	),
	doorWide: number("how wide a door is", 1.3, [0.7, 2]),
	doorOpen: number(
		"how far the doors on the right are open, 0 to 1",
		0,
		[0, 1],
	),
	gangway: {
		means: "what is in the way to the next coach",
		usual: "door",
		of: ["door", "open", "none"],
	},
	windowWide: number(
		"how wide a window is, as far as there is room between doors",
		1.5,
		[0.35, 2.4],
	),
	windowHigh: number(
		"how high a window is, as far as there is room under the racks",
		0.86,
		[0.35, 1],
	),
	windowLow: number(
		"how high over the floor a window begins",
		0.84,
		[0.7, 1.1],
	),
	blinds: number("how far the blinds are down, 0 to 1", 0.12, [0, 1]),
	lights: {
		means:
			"what its lamps are like: long strips, round ones under covers, or hidden ones that shine on the ceiling",
		usual: "strips",
		of: ["strips", "covers", "cove"],
	},
	tint: {
		means: "the colour of their light",
		usual: "white",
		of: ["white", "warm"],
	},
	cover: {
		means: "what its seats are covered with",
		usual: "nap-blue",
		of: covers,
	},
	frameStuff: {
		means: "what the seats are of besides",
		usual: "grey-body",
		of: [
			"white-body",
			"grey-body",
			"beige-plastic",
			"paint-green",
			"oak",
			"walnut",
			"cedar",
		],
	},
	metalStuff: {
		means: "what poles, bars and racks are of",
		usual: "steel",
		of: metals,
	},
	wallStuff: { means: "what its walls are of", usual: "white-wall", of: walls },
	floorStuff: {
		means: "what its floor is of",
		usual: "slab-floor",
		of: floors,
	},
	ceilingStuff: {
		means: "what its ceiling is of",
		usual: "white-ceiling",
		of: ceilings,
	},
	doorStuff: {
		means: "what its doors are of",
		usual: "alu",
		of: ["alu", "white-body", "grey-body", "paint-green", "oak", "walnut"],
	},
} as const satisfies Values;

export const wagons = ["boxcar", "steel", "parcels"] as const;
export const wagonValues = {
	style: {
		means:
			"the kind of wagon, which says what is usual for all else here: boxcar is lined with boards, steel is of ribbed sheets, parcels a light one with shelves for what goes by post",
		usual: "boxcar",
		of: wagons,
	},
	wide: number("how wide it is inside", 2.6, [2, 3.1]),
	long: number("how long it is", 9, [4, 16]),
	high: number("how high its roof is in the middle", 2.55, [1.95, 3.1]),
	doors: {
		means: "on which sides it has a wide door that slides",
		usual: "both",
		of: ["none", "right", "both"],
	},
	doorWide: number("how wide that is", 1.8, [1, 3]),
	doorOpen: number(
		"how far the door on the right is open, 0 to 1",
		0.8,
		[0, 1],
	),
	load: {
		means:
			"what it is loaded with; on shelves there are small ones of that, and cartons where it is mixed",
		usual: "mixed",
		of: ["none", "crates", "cartons", "barrels", "mixed"],
	},
	fill: number("how full it is, 0 to 1", 0.5, [0, 1]),
	shelves: {
		means: "whether shelves run along its walls",
		usual: "no",
		of: ["no", "yes"],
	},
	rails: whole(
		"how many rails to lash the load to run along each wall",
		2,
		[0, 3],
	),
	ribs: number(
		"metres from one of the posts in its walls to the next; 0: none",
		1.1,
		[0, 2.5],
	),
	lamps: whole("how many lamps it has", 2, [0, 6]),
	wallStuff: {
		means: "what its walls are of",
		usual: "timber-wall",
		of: walls,
	},
	floorStuff: {
		means: "what its floor is of",
		usual: "dark-floor",
		of: floors,
	},
	ceilingStuff: {
		means: "what its roof is of",
		usual: "dark-ceiling",
		of: ceilings,
	},
	ribStuff: {
		means: "what its posts and the frames of its doors are of",
		usual: "iron",
		of: ["iron", "grey-body", "white-metal", "paint-green", "oak", "cedar"],
	},
	doorStuff: {
		means: "what its doors are of",
		usual: "timber-wall",
		of: [
			"timber-wall",
			"boarded-wall",
			"ribbed-wall",
			"zinc",
			"grey-body",
			"paint-green",
		],
	},
} as const satisfies Values;

export type PlaneValues = Asked<typeof planeValues>;
export type CoachValues = Asked<typeof coachValues>;
export type WagonValues = Asked<typeof wagonValues>;

const planeStyles: Readonly<
	Record<(typeof classes)[number], Partial<PlaneValues>>
> = {
	economy: {},
	business: {
		rows: 3,
		pitch: 2.02,
		layout: "1-2-1",
		seat: "pod",
		seatWide: 0.56,
		screen: 0.42,
		bins: "sides",
		curtains: "open",
		cover: "felt",
		shellStuff: "white-body",
		mood: "warm",
	},
	first: {
		high: 2.4,
		rows: 2,
		pitch: 2.3,
		layout: "1-1-1",
		seat: "suite",
		seatWide: 0.8,
		screen: 0.8,
		bins: "none",
		curtains: "shut",
		cover: "brown-leather",
		shellStuff: "beige-plastic",
		mood: "warm",
		wallStuff: "cream-wall",
	},
};
const coachStyles: Readonly<
	Record<(typeof coaches)[number], Partial<CoachValues>>
> = {
	commuter: {},
	suburban: {
		seats: "mixed",
		doors: 3,
		long: 18,
		pitch: 1.55,
		strapEach: 0.45,
		straps: "all",
		ring: "round",
		cover: "felt",
		screens: "no",
		wallStuff: "cream-wall",
	},
	local: {
		wide: 2.6,
		high: 2.5,
		roof: "round",
		seats: "box",
		pitch: 1.6,
		doors: 0,
		straps: "none",
		poles: "none",
		racks: "net",
		adverts: "no",
		fans: 2,
		screens: "no",
		windowWide: 1.0,
		windowHigh: 0.8,
		blinds: 0,
		lights: "covers",
		tint: "warm",
		cover: "cushion-red",
		frameStuff: "walnut",
		metalStuff: "brass",
		wallStuff: "timber-wall",
		floorStuff: "dark-floor",
		ringStuff: "oak",
		doorStuff: "walnut",
	},
	express: {
		wide: 2.75,
		high: 2.25,
		seats: "rows",
		long: 11,
		doors: 0,
		straps: "none",
		poles: "none",
		racks: "board",
		adverts: "no",
		screens: "no",
		windowWide: 1.6,
		windowHigh: 0.76,
		lights: "cove",
		cover: "cushion-red",
		wallStuff: "cream-wall",
		floorStuff: "carpet-floor",
	},
	bullet: {
		wide: 3.2,
		high: 2.2,
		seats: "rows",
		layout: "2-3",
		pitch: 1.04,
		long: 11,
		doors: 0,
		seatWide: 0.44,
		straps: "none",
		poles: "none",
		racks: "board",
		adverts: "no",
		screens: "no",
		windowWide: 0.7,
		windowHigh: 0.62,
		windowLow: 0.9,
		lights: "cove",
		cover: "nap-blue",
		metalStuff: "alu",
		wallStuff: "white-body",
		ceilingStuff: "white-body",
		floorStuff: "painted-floor",
	},
	green: {
		wide: 3.2,
		high: 2.2,
		seats: "rows",
		layout: "2-2",
		pitch: 1.16,
		long: 11,
		doors: 0,
		seatWide: 0.5,
		recline: 0.25,
		straps: "none",
		poles: "none",
		racks: "board",
		adverts: "no",
		screens: "no",
		windowWide: 0.75,
		windowHigh: 0.62,
		windowLow: 0.9,
		lights: "cove",
		tint: "warm",
		cover: "brown-leather",
		metalStuff: "brass",
		wallStuff: "cream-wall",
		floorStuff: "carpet-floor",
	},
};
const wagonStyles: Readonly<
	Record<(typeof wagons)[number], Partial<WagonValues>>
> = {
	boxcar: {},
	steel: {
		wide: 2.7,
		high: 2.7,
		long: 11,
		load: "crates",
		rails: 1,
		wallStuff: "ribbed-wall",
		floorStuff: "painted-floor",
		ceilingStuff: "steel-ceiling",
		ribStuff: "grey-body",
		doorStuff: "ribbed-wall",
	},
	parcels: {
		high: 2.4,
		load: "cartons",
		doorWide: 1.4,
		doorOpen: 0,
		shelves: "yes",
		rails: 0,
		ribs: 0,
		lamps: 4,
		wallStuff: "boarded-wall",
		floorStuff: "slab-floor",
		ceilingStuff: "white-ceiling",
		ribStuff: "white-metal",
		doorStuff: "grey-body",
	},
};

/** All that may be asked of each, and its styles. */
export const cabinValues = {
	plane: planeValues,
	coach: coachValues,
	wagon: wagonValues,
} as const satisfies Record<Vehicle, Values>;
export const cabinStyles: Readonly<
	Record<
		Vehicle,
		Readonly<Record<string, Readonly<Record<string, string | number>>>>
	>
> = {
	plane: planeStyles as Record<string, Record<string, string | number>>,
	coach: coachStyles as Record<string, Record<string, string | number>>,
	wagon: wagonStyles as Record<string, Record<string, string | number>>,
};
type Given = Readonly<Record<string, unknown>>;
/** What may be asked of one, with what is usual in a style of it. */
export const cabinValuesIn = (
	vehicle: Vehicle,
	style: string,
): Record<string, Range | Choice> =>
	Object.fromEntries(
		Object.entries(cabinValues[vehicle]).map(([name, own]) => [
			name,
			{
				...own,
				usual:
					(name === "style" ? style : cabinStyles[vehicle][style]?.[name]) ??
					own.usual,
			} as Range | Choice,
		]),
	);
/** All of its values: what is asked for, and what is usual in its style for the rest. */
export function cabinAsked<K extends Vehicle>(vehicle: K, asked: Given) {
	const values = cabinValues[vehicle] as (typeof cabinValues)[K];
	const { style } = understood(values, asked) as { style: string };
	const said = Object.fromEntries(
		Object.entries(asked).filter(([, given]) => given !== undefined),
	);
	return understood(values, {
		...cabinStyles[vehicle][style],
		...said,
	}) as Asked<(typeof cabinValues)[K]>;
}
