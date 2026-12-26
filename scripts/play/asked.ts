/** What is wrong with what a script asks of a person. The makers of people drop in silence what they do not know. */
import type { Wrong } from "../../src/play";
import { understood } from "./acting/people";

/** How somebody may stand who is to do something with both hands: with a stick, or a hand in a pocket, they could not. */
export const ready = ["plain", "left", "right", "open"];

/** Every value in something asked, by the way that leads to it; what is empty is a value itself. */
const leaves = (it: unknown, way = ""): [way: string, value: unknown][] => {
	const inside = it && typeof it === "object" ? Object.entries(it) : [];
	if (!way || inside.length)
		return inside.flatMap(([name, value]) =>
			leaves(value, way ? `${way}.${name}` : name),
		);
	return [[way, it]];
};

export function misasked(person: Readonly<Record<string, unknown>>): Wrong[] {
	const had = new Map(leaves(understood(person)));
	const cannot = (way: string, value: unknown, may?: string[]) => ({
		why: `cannot have ${way} ${JSON.stringify(value)}`,
		...(may && { may }),
	});
	return leaves(person).flatMap(([way, value]) => {
		if (way === "pose" && !ready.includes(String(value)))
			return [cannot(way, value, ready)];
		// (What is empty is another object each time.)
		if (JSON.stringify(had.get(way)) === JSON.stringify(value)) return [];
		// (Of a number that goes too far, the furthest that will do.)
		return [
			cannot(way, value, had.has(way) ? [String(had.get(way))] : undefined),
		];
	});
}

/** Whether somebody is asked for as larger than people are: what is made for people is not made for them. */
export const large = (person: Readonly<Record<string, unknown>>) =>
	(understood(person).times ?? 1) > 1;
