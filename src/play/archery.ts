/** What is done with a bow: how far it is bent, its string drawn and its arrow gone, by the seconds since somebody began. */
import { clamp, gently } from "../algorithms/vector";

/** Seconds that it takes to try to bend one that does not give, to string it, and to shoot with it. */
export const BOWS = { bend: 5, string: 5, shoot: 6.4 } as const;
export type Archery = keyof typeof BOWS;
export const archery = (how: string): how is Archery =>
	Object.hasOwn(BOWS, how);
/** From when to when one is bent to its string. */
export const STRINGS = [1.7, 2.6] as const;
/** From when to when an arrow is laid on, and the string is drawn; and when that is let go. */
export const LAYS = [1.1, 1.5] as const;
export const DRAWS = [1.65, 2.75] as const;
export const LOOSED = 3.7;
/** From when to when somebody strains at one for nothing. */
const STRAINS = [1.2, 3.7] as const;
/** Seconds in which a string is back, and in which one can still see the arrow. */
const BACK = 0.05;
const SEEN = 0.34;
/** How much of what it would take one gives to whoever strains at it. */
const GIVES = 0.12;

const part = (t: number, [from, to]: readonly [number, number]) =>
	gently(clamp((t - from) / (to - from), 0, 1));
/** How hard they are at it, 0 to 1: they let go at once, all out of breath. */
export const strained = (since: number) =>
	part(since, STRAINS) ** 0.7 * (1 - part(since, [STRAINS[1], 4]));

export type BowNow = {
	/** How far it is bent toward its string, of what it would take to string it. */
	gives: number;
	/** How far its string is drawn, 0 to 1. */
	pulled: number;
	/** There while an arrow is: how much of it has come out from behind the hand, 0 to 1, and seconds that it flies. */
	arrow?: { out: number; flies: number };
};
export function bowAt(how: Archery, since: number): BowNow {
	if (how === "string") return { gives: 0, pulled: 0 };
	if (how === "bend") {
		const much = strained(since);
		const shakes = 0.16 * Math.sin(2 * Math.PI * 6.3 * since);
		return { gives: GIVES * much * (1 + shakes), pulled: 0 };
	}
	const flies = Math.max(0, since - LOOSED);
	const pulled = part(since, DRAWS) * (1 - clamp(flies / BACK, 0, 1));
	return {
		gives: 0,
		pulled,
		...(since > LAYS[0] &&
			flies < SEEN && { arrow: { out: part(since, LAYS), flies } }),
	};
}
