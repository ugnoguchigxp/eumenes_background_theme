/** How things stand in a scene: where all are and who has what, by names alone; and what an event changes of that. */
import { made } from "./deeds";
import {
	type Laid,
	type Mark,
	own,
	placeOf,
	type Spot,
	type StagePlan,
} from "./registered";
import type { Event, Mood } from "./script";
import { gap } from "./ways";

export type Standing = {
	/** The mark that each person of the scene is at, and the mark or the place of each thing: who is not here is not in it. Of a thing that is held, the last it was at. */
	at: Map<string, string>;
	/** Who of these is a person. */
	people: ReadonlySet<string>;
	/** Those who are a thing now, and which. */
	became: Map<string, string>;
	/** Whom a thing is turned to that somebody has put down, by their mark; any other is to the first from which one gets to it. */
	faces: Map<string, string>;
	/** Of what has two states, how much of the second it is in: 0, if it is not here. */
	much: Map<string, number>;
	/** By person. */
	holds: Map<string, string>;
	/** By thing: who has it on. */
	wears: Map<string, string>;
	/** Those who have fallen flat, and lie there. */
	down: Set<string>;
	/** By person: what they sit on. */
	sits: Map<string, string>;
	/** What each has turned their eyes to. */
	looks: Map<string, string>;
	/** Of whoever does not have their own face on, what it says. */
	moods: Map<string, Mood>;
	/** Things that are the wrong way round for whoever has them or stands before them: they were handed over face to face. */
	turned: Set<string>;
	/** Things that have no wrong way round. */
	alike: ReadonlySet<string>;
	/** Things that those who watch are to see into when they are opened. */
	seenInto: ReadonlySet<string>;
	/** What each thing was in to begin with; whether it still is, `insideOf` says. */
	within: Map<string, string>;
	/** Things that have been opened. */
	opened: Set<string>;
};
/** What a thing lies in, if in anything: whoever takes it out may lay it back. */
export function insideOf(
	what: string,
	{ at, holds, wears, within }: Standing,
): string | undefined {
	const box = within.get(what);
	const there = box !== undefined && at.get(box) === at.get(what);
	const lies = !wears.has(what) && ![...holds.values()].includes(what);
	return there && lies ? box : undefined;
}
/** The same, if that is still shut: nobody can see the thing then, or do anything with it. */
export function shutIn(what: string, now: Standing): string | undefined {
	const box = insideOf(what, now);
	return box !== undefined && !now.opened.has(box) ? box : undefined;
}

/** Before anybody has come. */
export const nothing = (): Standing => ({
	at: new Map(),
	people: new Set(),
	became: new Map(),
	faces: new Map(),
	much: new Map(),
	holds: new Map(),
	wears: new Map(),
	down: new Set(),
	sits: new Map(),
	looks: new Map(),
	moods: new Map(),
	turned: new Set(),
	alike: new Set(),
	seenInto: new Set(),
	within: new Map(),
	opened: new Set(),
});

/** Where a thing lies or is built in. */
export const whereOf = (what: string, stage: StagePlan, { at }: Standing) =>
	placeOf(stage, own(stage.fixtures ?? {}, what) ? what : at.get(what)!)!;
/** Whom a thing that lies there is turned to, by their mark. */
export const facedBy = (what: string, stage: StagePlan, now: Standing) =>
	now.faces.get(what) ?? whereOf(what, stage, now).by[0];
/** Metres from where somebody stands to where the crown of their head comes to lie when they have fallen flat. */
const LONG = 1.9;
/** Where that is: they fall on their back, and so away from what lies before them. */
export function fallsTo({ at, spot }: Pick<Mark, "at" | "spot">): Spot {
	const far = gap(at, spot) || 1;
	const by = (i: 0 | 1) => at[i] - ((spot[i] - at[i]) / far) * LONG;
	return [by(0), by(1)];
}
/** The mark that a walk leads to: of those from which one gets to a thing or a place, where they are, or else the first with nobody at it. */
export function goalOf(
	{ who, to }: { who: string; to: string },
	stage: StagePlan,
	now: Standing,
): string {
	if (own(stage.marks, to)) return to;
	const { by } = placeOf(stage, to) ?? whereOf(to, stage, now);
	const taken = [...now.people].map((it) => now.at.get(it));
	const here = now.at.get(who)!;
	if (by.includes(here)) return here;
	return by.find((mark) => !taken.includes(mark)) ?? by[0];
}
/** Whether what lies there is between two who stand at these marks: it is the wrong way round for one of them. */
function between({ marks }: StagePlan, { at }: Laid, a: string, b: string) {
	const [one, other] = [a, b].map((mark) => {
		const [x, z] = marks[mark]!.at;
		return [at[0] - x, at[1] - z] as const;
	}) as [Laid["at"], Laid["at"]];
	return one[0] * other[0] + one[1] * other[1] < 0;
}
/** What has changed when an event is over. `before` is how things stood when its beat began. */
export function done(
	event: Event,
	stage: StagePlan,
	before: Standing,
	now: Standing,
) {
	if (event.do === "walk") now.at.set(event.who, goalOf(event, stage, before));
	// (Whoever is to walk gets up for it.)
	if (event.do === "walk" || event.do === "stand") now.sits.delete(event.who);
	if (event.do === "sit") now.sits.set(event.who, event.on);
	if (event.do === "look")
		now.looks.set(event.who, now.became.get(event.at) ?? event.at);
	if (event.do === "feel") {
		if (event.mood === "calm") now.moods.delete(event.who);
		else now.moods.set(event.who, event.mood);
	}
	if (event.do === "open" || event.do === "comeOpen")
		now.opened.add(event.what);
	if (event.do === "pickUp") {
		const { who, what } = event;
		const place = whereOf(what, stage, before);
		const by = facedBy(what, stage, before);
		if (between(stage, place, by, before.at.get(who)!)) turn(what);
		now.holds.set(who, what);
	}
	if (event.do === "drift")
		all(event.what, (it) => {
			now.at.set(it, own(stage.streams, event.along)!.to);
			now.faces.delete(it);
		});
	if (event.do === "putDown")
		all(event.what, (it) => {
			const mark = before.at.get(event.who)!;
			now.at.set(it, event.at ?? mark);
			now.faces.set(it, mark);
		});
	if (event.do === "give") {
		now.holds.set(event.to, event.what);
		turn(event.what);
	}
	if (event.do === "use") {
		const { what, much } = made(event, (it) => before.much.get(it) ?? 0) ?? {};
		if (what !== undefined) now.much.set(what, much!);
	}
	if (event.do === "use" && event.how === "put-on") {
		now.holds.delete(event.who);
		now.wears.set(event.what, event.on ?? event.who);
		// (However it was held, it is on them the right way round.)
		now.turned.delete(event.what);
	}
	if (event.do === "use" && event.how === "take-off") {
		now.wears.delete(event.what);
		now.holds.set(event.who, event.what);
	}
	if (event.do === "startle" && event.how === "flat") now.down.add(event.who);
	if (event.do === "cast" && event.into !== undefined)
		become(event.on!, event.into);
	if (event.do === "putDown" || event.do === "give")
		now.holds.delete(event.who);

	/** Has a thing be the other way round for whoever has it now. */
	function turn(what: string) {
		if (now.alike.has(what)) return;
		all(what, (it) => {
			if (!now.turned.delete(it)) now.turned.add(it);
		});
	}
	/** Has somebody be a thing: it is where they were, and all who looked at them look at it. */
	function become(who: string, what: string) {
		const mark = before.at.get(who)!;
		now.became.set(who, what);
		now.people = new Set([...now.people].filter((it) => it !== who));
		now.at.delete(who);
		now.down.delete(who);
		now.sits.delete(who);
		for (const own of [now.looks, now.moods]) own.delete(who);
		// (What they have on goes with them.)
		for (const [it, at] of now.looks)
			if (at === who || now.wears.get(at) === who) now.looks.set(it, what);
		now.at.set(what, mark);
		now.faces.set(what, mark);
	}
	/** Has it done to a thing, and to what is in that. */
	function all(what: string, one: (it: string) => void) {
		const inner = [...now.within.keys()].filter(
			(it) => insideOf(it, now) === what,
		);
		for (const it of [what, ...inner]) one(it);
	}
}
/** Whether it is gone with whoever had it on, and is a thing now. */
export function goneWith(what: string, { people, wears }: Standing) {
	const by = wears.get(what);
	return by !== undefined && !people.has(by);
}
/** How a scene begins that goes on where the last has ended: what has gone there is not in it. */
export function goingOn(end: Standing): Standing {
	const now = copied(end);
	for (const it of end.wears.keys())
		if (goneWith(it, end))
			for (const own of [now.wears, now.at]) own.delete(it);
	return now;
}
export const copied = (it: Standing): Standing => ({
	at: new Map(it.at),
	people: it.people,
	became: new Map(it.became),
	faces: new Map(it.faces),
	much: new Map(it.much),
	holds: new Map(it.holds),
	wears: new Map(it.wears),
	down: new Set(it.down),
	sits: new Map(it.sits),
	looks: new Map(it.looks),
	moods: new Map(it.moods),
	turned: new Set(it.turned),
	alike: it.alike,
	seenInto: it.seenInto,
	within: new Map(it.within),
	opened: new Set(it.opened),
});
