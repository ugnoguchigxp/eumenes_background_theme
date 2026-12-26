/** How long people take to do something with a thing, and when in that time it becomes otherwise. */
import { BOWS, STRINGS } from "./archery";
import { BLOWS } from "./blows";
import { BITES, CHORES } from "./chores";
import { digLong } from "./digging";
import { DRESSES, PARTS } from "./dressing";
import { POCKETS } from "./pocketing";

/** Seconds that it takes to drink, to cut, to swing and to pour something, to press something, to draw a door, and to dress. */
export const USES = {
	drink: 4.4,
	cut: 5.6,
	swing: 2.8,
	pour: 5.8,
	"turn-on": 2.8,
	"turn-off": 2.8,
	open: 3.4,
	close: 3.4,
	slash: BLOWS.slash.long,
	parry: 2.1,
	drive: 4.8,
	toast: 4.6,
	// (At the least: whoever digs does so until nobody speaks any more.)
	dig: digLong(0),
	...BOWS,
	...CHORES,
	...DRESSES,
	...POCKETS,
};
/** From when to when, of all the time that a use takes, what it is done to or with becomes otherwise. */
export const TURNS: Readonly<
	Record<keyof typeof USES, readonly [number, number]>
> = {
	drink: [0.42, 0.62],
	cut: [0, 0],
	swing: [0, 0],
	pour: [0.4, 0.7],
	"turn-on": [0.44, 0.5],
	"turn-off": [0.44, 0.5],
	open: [0.36, 0.76],
	close: [0.3, 0.72],
	slash: [0, 0],
	parry: [0, 0],
	drive: [0, 0],
	"take-out": [0, 0],
	"put-away": [0, 0],
	toast: [0, 0],
	bend: [0, 0],
	string: [STRINGS[0] / BOWS.string, STRINGS[1] / BOWS.string],
	shoot: [0, 0],
	dig: [0, 0],
	...BITES,
	...PARTS,
};
/** What is only held up: to an ear, or to somebody or against them. */
const held = ["call", "show", "aim", "guard", "ready"] as const;
const heldUp: ReadonlySet<string> = new Set(held);
export const isHeldUp = (how: string): how is (typeof held)[number] =>
	heldUp.has(how);
/** What is done to somebody, or against them: they turn there; and for these they turn back after it. */
export const TOWARD: ReadonlySet<string> = new Set([
	"show",
	"aim",
	"guard",
	"ready",
	"slash",
	"parry",
	"toast",
]);
export const FOR_NOW: ReadonlySet<string> = new Set([
	"show",
	"aim",
	"guard",
	"toast",
]);
/** It stays there for as long as somebody is heard, and so long at the least; then it comes down again. */
export const HELD = 3.6;
export const LOWERS = 1.1;
