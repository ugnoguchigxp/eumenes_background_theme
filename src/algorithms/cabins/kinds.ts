/**
 * What the inside of a vehicle is, in numbers and names: a section that is the same from end to end, with holes in it for
 * windows and doors, between two walls. Metres; x to the right, y up from the floor, and z towards whoever looks in; its
 * middle is at 0. What a stuff is, whoever draws it knows: here it is a name.
 */

/** A place in the section: so far from the middle, and so high. */
export type XY = readonly [x: number, y: number];
/** One flat strip of the section, from where the one before it ends. */
export type Band<Stuff extends string = string> = {
	to: XY;
	stuff: Stuff;
	/** No edge is seen between it and the one before. */
	smooth?: true;
	/** It is of doors side by side, each so long: a line is seen between them. */
	lids?: number;
};
/** One half of the section, on the right: the other is its mirror image. */
export type Section<Stuff extends string = string> = {
	from: XY;
	/** Up the wall and over to the middle of the ceiling: none ends lower than it begins. */
	bands: readonly Band<Stuff>[];
	/** Which of them has the windows in it. */
	glazed?: number;
};
/** Something as long as the vehicle that hangs from its ceiling: half of its section, from the middle outwards and up. */
export type Hanging<Stuff extends string = string> = Omit<
	Section<Stuff>,
	"glazed"
>;

export type Windows<Stuff extends string = string> = {
	/** Where their middles are. */
	at: readonly { z: number; blind: number }[];
	wide: number;
	low: number;
	high: number;
	/** How round their corners are. */
	round: number;
	/** How far back in the wall the glass is, and how much smaller the hole is there. */
	deep: number;
	taper: number;
	/** How wide the frame round each is, and what it is of. */
	rim: number;
	frame: Stuff;
	blind: Stuff;
};
export type SideDoor<Stuff extends string = string> = {
	at: number;
	wide: number;
	high: number;
	/** How many leaves it slides apart in: a single one goes towards the back. */
	leaves: 1 | 2;
	/** How far it is open on each side, 0 to 1: on a side that is not here there is none. */
	open: { left?: number; right?: number };
	stuff: Stuff;
	/** From where to where up there is a window in each leaf. */
	glass?: readonly [low: number, high: number];
};
/** What is in a way through an end wall: a curtain, a door that slides, or nothing. */
export const wayIns = ["curtain", "slide", "none"] as const;
export type WayIn = {
	/** How far from the middle its own is. */
	at: number;
	wide: number;
	is: (typeof wayIns)[number];
	open: number;
};
/** The wall at an end. */
export type End<Stuff extends string = string> = {
	stuff: Stuff;
	/** All of them are so high. */
	high: number;
	ways: readonly WayIn[];
	/** What is in them is of this. */
	filled: Stuff;
};
export type ShellPlan<Stuff extends string = string> = {
	long: number;
	section: Section<Stuff>;
	hanging?: Hanging<Stuff>;
	windows: Windows<Stuff>;
	doors: readonly SideDoor<Stuff>[];
	/** The one at the back first, and then the one that one looks in through. */
	ends: readonly [End<Stuff>, End<Stuff>];
	floor: Stuff;
	/** What the lines between lids are of. */
	line: Stuff;
};
