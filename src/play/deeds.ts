/** What an event has to do with: what it keeps busy, and what it is done to. */
import { GESTURES } from "./gestures";
import type { Event, Use } from "./script";
import type { said } from "./wrong";

/** How much of a thing goes with one bite: after so many there is nothing left but what they hold it by. */
export const BITE = 1 / 8;

/** Uses that nobody has a seat for: for these one stands. */
export const UPRIGHT: readonly Use[] = [
	"cut",
	"swing",
	"turn-on",
	"turn-off",
	"open",
	"close",
	"put-on",
	"take-off",
	"lower",
	"lift",
	"wipe",
	"wash",
	"mend",
	"ready",
	"slash",
	"parry",
	"bend",
	"string",
	"shoot",
	"dig",
];
/** What each use is done to, if to anything; what one cuts has to be said. */
export const ON: Partial<Record<Use, "person" | "thing">> = {
	show: "person",
	aim: "person",
	guard: "person",
	cut: "thing",
	swing: "thing",
	pour: "thing",
	"put-on": "person",
	wipe: "thing",
	stir: "thing",
	wash: "thing",
	write: "thing",
	mend: "thing",
	dig: "thing",
	ready: "person",
	slash: "person",
	parry: "person",
	toast: "person",
};
/** What has to be said in "on", and cannot be left out. */
export const needsOn = (how: Use) =>
	how === "cut" ||
	how === "pour" ||
	how === "stir" ||
	how === "mend" ||
	how === "dig";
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
/** What is done to a thing that somebody has on, by them or by another, and how much of its second state it is in then. */
export const WORN: Readonly<Partial<Record<Use, 0 | 1>>> = {
	lower: 0,
	lift: 1,
};
type Used = Extract<Event, { do: "use" }>;
/** Who has the thing on that somebody puts on or takes off, lowers or lifts; nobody, if it is something else that is done. */
export const wearerOf = (
	{ who, what, how, on }: Used,
	wears: ReadonlyMap<string, string>,
) =>
	how === "put-on"
		? (on ?? who)
		: how === "take-off" || WORN[how] !== undefined
			? wears.get(what)
			: undefined;
/** The thing that is cut or struck, poured into, wiped or stirred, or that something is washed in. */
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
	if (how === "eat") return { what, much: Math.min(1, was(what) + BITE) };
	if (how === "string") return { what, much: 0 };
	const much = WORKS[how] ?? WORN[how];
	return much === undefined ? undefined : { what, much };
}

type Busy = Parameters<typeof said<"busy">>[1];
const bodyOf = (who: string | undefined): [Busy[0], string][] =>
	who === undefined
		? []
		: [
				["body", who],
				["hands", who],
			];
/** What an event keeps busy: nothing can be busy twice at once. `wears`: who has each thing on, by the thing. */
export function busyWith(
	event: Event,
	wears: ReadonlyMap<string, string>,
): [part: Busy[0], name: string][] {
	switch (event.do) {
		case "walk":
			// (Whoever runs or creeps has their arms in it too.)
			return event.pace === "run" || event.pace === "crouch"
				? bodyOf(event.who)
				: [["body", event.who]];
		case "gesture":
			return GESTURES[event.how].walks
				? [["hands", event.who]]
				: bodyOf(event.who);
		case "startle":
		case "sit":
		case "stand":
			return bodyOf(event.who);
		case "look":
			return [["eyes", event.who]];
		case "pickUp":
		case "putDown":
		case "open":
			return [...bodyOf(event.who), ["thing", event.what]];
		case "comeOpen":
			return [...bodyOf(event.who), ["thing", event.what]];
		case "cast":
			// (Whoever is changed by it stands still for that.)
			return [
				...bodyOf(event.who),
				...(event.into === undefined
					? []
					: [...bodyOf(event.on), ["thing", event.into] as [Busy[0], string]]),
			];
		case "use": {
			const on = struck(event);
			const wearer = wearerOf(event, wears);
			return [
				...bodyOf(event.who),
				...(wearer === event.who ? [] : bodyOf(wearer)),
				["thing", event.what],
				...(on === undefined ? [] : [["thing", on] as [Busy[0], string]]),
			];
		}
		case "give":
			return [...bodyOf(event.who), ...bodyOf(event.to), ["thing", event.what]];
		case "together":
			return [...bodyOf(event.who), ...bodyOf(event.with)];
		case "feel":
			return [["face", event.who]];
		case "drift":
		case "act":
			return [["thing", event.what]];
		case "shot":
			return [["picture", ""]];
		case "light":
			return [["lighting", ""]];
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
	...((event.do === "use" || event.do === "cast" || event.do === "light") &&
	event.on !== undefined
		? [event.on]
		: []),
	...(event.do === "sit" ? [event.on] : []),
	...(event.do === "look" ? [event.at] : []),
	...(event.do === "act" && event.at !== undefined ? [event.at] : []),
	...(event.do === "walk" ? [event.to] : []),
	...(event.do === "gesture" && event.to !== undefined ? [event.to] : []),
];
