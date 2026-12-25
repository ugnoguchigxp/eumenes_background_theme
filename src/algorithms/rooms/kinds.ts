/**
 * What a room is, in numbers and names: the few values that one is asked for by, and the plan that comes of them, in
 * which each window has its own place. Metres; x to the right and z towards whoever looks in. What a stuff is, whoever
 * draws the room knows: here it is a name.
 */

/** A place on the ground. */
export type P = readonly [x: number, z: number];

export const shapes = [
	"box",
	"L",
	"T",
	"bay",
	"hexagon",
	"octagon",
	"round",
] as const;
/** What an opening ends in above. `round` is a whole circle, or one that the floor cuts off. */
export const heads = ["flat", "arch", "round", "pointed", "horseshoe"] as const;
export type Head = (typeof heads)[number];
/** The kinds of windows, and how much of the light that falls on one comes through. */
export const windows = {
	sash: 0.8,
	casement: 0.85,
	sliding: 0.9,
	grid: 0.8,
	fixed: 1,
	shoji: 0.5,
	lattice: 0.6,
	screen: 0.45,
} as const;
export type WindowKind = keyof typeof windows;
/** The same for doors; `none` is an opening without one. Through those that let none in one comes to a hall, and else out of doors. */
export const doors = {
	panelled: 0,
	flush: 0,
	plank: 0,
	double: 0,
	slide: 0,
	glazed: 0.6,
	lattice: 0.3,
	none: 0,
} as const;
export type DoorKind = keyof typeof doors;
/** Wide doors that go up out of the way, as for a car, to out of doors: one that rolls up, and one in panels that run back under the ceiling. */
export const gates = ["shutter", "sectional"] as const;
export type GateKind = (typeof gates)[number];
export const ceilings = ["flat", "shed", "gable"] as const;
export const pillarKinds = [
	"square",
	"round",
	"column",
	"drum",
	"slender",
	"h-beam",
] as const;
export type PillarKind = (typeof pillarKinds)[number];
/** The kinds of lamps, each with how far it hangs down from the ceiling, and how wide it is. */
export const lampKinds = {
	chandelier: [0.75, 0.75],
	pendant: [0.95, 0.4],
	tube: [0.4, 1.24],
	flush: [0.07, 0.46],
	paper: [0.7, 0.5],
	lantern: [0.95, 0.42],
	pierced: [0.95, 0.36],
	candles: [0.9, 0.9],
	highbay: [0.62, 0.46],
} as const;
export type LampKind = keyof typeof lampKinds;

export type Opening<Stuff extends string = string> = {
	is: "window" | "door" | "gate";
	kind: WindowKind | DoorKind | GateKind;
	/** Metres from the wall's left end, as one in the room sees it, to its middle. */
	at: number;
	wide: number;
	high: number;
	/** How high it begins: a door and a gate at the floor. */
	low: number;
	head: Head;
	/** 0 shut, 1 open. */
	open?: number;
	/** What its frame and its leaves are of, if not of the room's trim. */
	stuff?: Stuff;
	/** How many panes it has across and up, if not as many as are usual at its size. */
	panes?: P;
};
export type Wall<Stuff extends string = string> = {
	openings: readonly Opening<Stuff>[];
	/** What it is of, if not of what the others are. */
	stuff?: Stuff;
	/** One looks in through it: it is not drawn, and lets light in. */
	away?: true;
	/** It is a piece of a curve: where it meets another such no corner is seen. */
	smooth?: true;
};
export type Pillar<Stuff extends string = string> = {
	at: P;
	kind: PillarKind;
	wide: number;
	stuff: Stuff;
};
export type Lamp = {
	kind: LampKind;
	at: P;
	/** How far down from the ceiling its lower end is. */
	drop: number;
	/** Radians to the left, as seen from above. */
	turn?: number;
};
export type Ceiling<Stuff extends string = string> = {
	kind: (typeof ceilings)[number];
	/** How much higher it is at its highest. */
	rise: number;
	/** The way it rises, or the way across its ridge, in degrees from +x to +z. */
	way: number;
	beams?: {
		stuff: Stuff;
		each: number;
		size: readonly [wide: number, high: number];
		/** They are of steel, with a flange above and below a web so thick. */
		web?: number;
		/** Thinner ones lie across them, right under the roof. */
		over?: { each: number; size: readonly [wide: number, high: number] };
	};
};
export type Finish<Stuff extends string = string> = {
	wall: Stuff;
	floor: Stuff;
	ceiling: Stuff;
	/** What the boards at the foot of the walls and round the openings are of. */
	trim: Stuff;
	/** How high the boards at the foot of the walls are; none, if 0. */
	skirting: number;
	/** How wide the boards round the openings are; none, if 0. */
	casing: number;
	/** The lower part of the walls is of another stuff, up to so high. */
	dado?: { stuff: Stuff; high: number };
	/** A moulding goes round under a level ceiling. */
	crown?: true;
	/** Posts stand in the walls, so far from one another, and rails go from one to the next. */
	posts?: { stuff: Stuff; each: number };
};
export const suns = ["front", "left", "right", "none"] as const;
export type RoomPlan<Stuff extends string = string> = {
	/** Its corners, going round so that the room is on the right hand on a map with +z down. */
	outline: readonly P[];
	/** How high the walls are, under a ceiling that rises where that is lowest. */
	high: number;
	/** How thick the walls are. */
	thick: number;
	ceiling: Ceiling<Stuff>;
	/** The first from the first corner to the second, and so on. */
	walls: readonly Wall<Stuff>[];
	pillars: readonly Pillar<Stuff>[];
	lamps: readonly Lamp[];
	finish: Finish<Stuff>;
	/** Where the sun comes in from; with `none` it does not. */
	sun: (typeof suns)[number];
	/** What was asked for and has no room there, in words. */
	told: readonly string[];
};

/** What a room is asked for by. */
export type Asked<Stuff extends string = string> = {
	shape: (typeof shapes)[number];
	wide: number;
	deep: number;
	high: number;
	ceiling: Ceiling["kind"];
	rise: number;
	beams?: Ceiling<Stuff>["beams"];
	windows: number;
	window: WindowKind;
	windowWide: number;
	windowHigh: number;
	windowLow: number;
	head: Head;
	windowStuff?: Stuff;
	doors: number;
	door: DoorKind;
	doorWide: number;
	doorHigh: number;
	doorHead: Head;
	doorOpen: number;
	doorStuff?: Stuff;
	gates: number;
	gate: GateKind;
	gateWide: number;
	gateHigh: number;
	gateOpen: number;
	gateStuff?: Stuff;
	pillars: number;
	pillar: PillarKind;
	pillarWide: number;
	pillarStuff: Stuff;
	lamps: number;
	lamp: LampKind;
	finish: Finish<Stuff>;
	sun: RoomPlan["sun"];
};
/** How far each number may go. */
export const ranges = {
	wide: [3, 12],
	deep: [3, 10],
	high: [2.1, 5],
	rise: [0.3, 2.5],
	windows: [0, 12],
	windowWide: [0.4, 2.6],
	windowHigh: [0.4, 2.6],
	windowLow: [0, 3.4],
	doors: [0, 3],
	doorWide: [0.7, 2.6],
	doorHigh: [1.8, 2.8],
	doorOpen: [0, 1],
	gates: [0, 3],
	gateWide: [1.8, 5],
	gateHigh: [2, 4],
	gateOpen: [0, 1],
	pillars: [0, 8],
	pillarWide: [0.12, 0.6],
	lamps: [0, 8],
} as const satisfies Partial<
	Record<keyof Asked, readonly [least: number, most: number]>
>;
