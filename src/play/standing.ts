/** How things stand in a scene: where all are and who has what, by names alone; and what an event changes of that. */
import { own, type StagePlan } from "./registered";
import type { Event, Mood } from "./script";

export type Standing = {
	/** The mark that each person and thing of the scene is at: who is not here is not in it. Of a thing that is held, the last it was at. */
	at: Map<string, string>;
	/** By person. */
	holds: Map<string, string>;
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
	{ at, holds, within }: Standing,
): string | undefined {
	const box = within.get(what);
	const there = box !== undefined && at.get(box) === at.get(what);
	return there && ![...holds.values()].includes(what) ? box : undefined;
}
/** The same, if that is still shut: nobody can see the thing then, or do anything with it. */
export function shutIn(what: string, now: Standing): string | undefined {
	const box = insideOf(what, now);
	return box !== undefined && !now.opened.has(box) ? box : undefined;
}

/** Before anybody has come. */
export const nothing = (): Standing => ({
	at: new Map(),
	holds: new Map(),
	looks: new Map(),
	moods: new Map(),
	turned: new Set(),
	alike: new Set(),
	seenInto: new Set(),
	within: new Map(),
	opened: new Set(),
});

/** The mark that a walk leads to. */
export const goalOf = (to: string, { marks }: StagePlan, { at }: Standing) =>
	own(marks, to) ? to : at.get(to)!;
/** What has changed when an event is over. `before` is how things stood when its beat began. */
export function done(
	event: Event,
	stage: StagePlan,
	before: Standing,
	now: Standing,
) {
	if (event.do === "walk")
		now.at.set(event.who, goalOf(event.to, stage, before));
	if (event.do === "look") now.looks.set(event.who, event.at);
	if (event.do === "feel") {
		if (event.mood === "calm") now.moods.delete(event.who);
		else now.moods.set(event.who, event.mood);
	}
	if (event.do === "open" || event.do === "comeOpen")
		now.opened.add(event.what);
	if (event.do === "pickUp") now.holds.set(event.who, event.what);
	if (event.do === "drift")
		all(event.what, (it) =>
			now.at.set(it, own(stage.streams, event.along)!.to),
		);
	if (event.do === "putDown")
		all(event.what, (it) => now.at.set(it, before.at.get(event.who)!));
	if (event.do === "give") {
		now.holds.set(event.to, event.what);
		if (!now.alike.has(event.what))
			all(event.what, (it) => {
				if (!now.turned.delete(it)) now.turned.add(it);
			});
	}
	if (event.do === "putDown" || event.do === "give")
		now.holds.delete(event.who);

	/** Has it done to a thing, and to what is in that. */
	function all(what: string, one: (it: string) => void) {
		const inner = [...now.within.keys()].filter(
			(it) => insideOf(it, now) === what,
		);
		for (const it of [what, ...inner]) one(it);
	}
}
export const copied = (it: Standing): Standing => ({
	at: new Map(it.at),
	holds: new Map(it.holds),
	looks: new Map(it.looks),
	moods: new Map(it.moods),
	turned: new Set(it.turned),
	alike: it.alike,
	seenInto: it.seenInto,
	within: new Map(it.within),
	opened: new Set(it.opened),
});
