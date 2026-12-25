/** How long people take to do something with a thing, and when in that time it becomes otherwise. */
import { BITES, CHORES } from "./chores";
import { DRESSES, PARTS } from "./dressing";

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
	...CHORES,
	...DRESSES,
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
	...BITES,
	...PARTS,
};
/** What is only held up: to an ear, or to somebody or against them, and then they turn there. */
export const TOWARD: ReadonlySet<string> = new Set(["show", "aim", "guard"]);
export const isHeldUp = (
	how: string,
): how is "call" | "show" | "aim" | "guard" =>
	how === "call" || TOWARD.has(how);
/** It stays there for as long as somebody is heard, and so long at the least; then it comes down again. */
export const HELD = 3.6;
export const LOWERS = 1.1;
