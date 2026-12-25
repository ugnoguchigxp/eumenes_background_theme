/** What an event has to do with: what it keeps busy, and what it is done to. */
import type { Event, Use } from "./script";
import type { said } from "./wrong";

/** What each use is done to, if to anything; what one cuts has to be said. */
export const ON: Partial<Record<Use, "person" | "thing">> = {
	show: "person",
	cut: "thing",
	swing: "thing",
	pour: "thing",
};
/** What has to be said in "on", and cannot be left out. */
export const needsOn = (how: Use) => how === "cut" || how === "pour";
/**
 * What is done to a thing where it stands, with a hand that is free, and how much of its second state it is in then.
 * All other things that are used are held.
 */
export const WORKS: Readonly<Partial<Record<Use, 0 | 1>>> = {
	"turn-on": 1,
	"turn-off": 0,
	open: 1,
	close: 0,
};
type Used = Extract<Event, { do: "use" }>;
/** The thing that is cut or struck, or poured into. */
const struck = (event: Event) =>
	event.do === "use" && ON[event.how] === "thing" ? event.on : undefined;
/** Of what is in a cup, so much is left after one has drunk of it. */
const LEFT = 0.6;
/** What a use makes of a thing: how much of its second state it is in then, by how much it `was`. */
export function made(
	{ what, how, on }: Used,
	was: (what: string) => number,
): { what: string; much: number } | undefined {
	if (how === "pour" && on !== undefined) return { what: on, much: 1 };
	if (how === "drink" && was(what) > 0) return { what, much: was(what) * LEFT };
	const much = WORKS[how];
	return much === undefined ? undefined : { what, much };
}

type Busy = Parameters<typeof said<"busy">>[1];
/** What an event keeps busy: nothing can be busy twice at once. */
export function busyWith(event: Event): [part: Busy[0], name: string][] {
	switch (event.do) {
		case "walk":
		case "startle":
			return [["body", event.who]];
		case "look":
			return [["eyes", event.who]];
		case "pickUp":
		case "putDown":
		case "open":
			return [
				["body", event.who],
				["thing", event.what],
			];
		case "comeOpen":
			return [
				...(event.who === undefined
					? []
					: [["body", event.who] as [Busy[0], string]]),
				["thing", event.what],
			];
		case "use": {
			const on = struck(event);
			return [
				["body", event.who],
				["thing", event.what],
				...(on === undefined ? [] : [["thing", on] as [Busy[0], string]]),
			];
		}
		case "give":
			return [
				["body", event.who],
				["body", event.to],
				["thing", event.what],
			];
		case "feel":
			return [["face", event.who]];
		case "drift":
			return [["thing", event.what]];
		case "shot":
			return [["picture", ""]];
		// (Two who speak in one beat are heard one after the other.)
		case "narrate":
		case "say":
		case "wait":
			return [];
	}
}

/** The names of things that an event is about; a mark or a person may be among them. */
export const aboutThings = (event: Event) => [
	...("what" in event ? [event.what] : []),
	...(event.do === "use" && event.on !== undefined ? [event.on] : []),
	...(event.do === "look" ? [event.at] : []),
	...(event.do === "walk" ? [event.to] : []),
];
