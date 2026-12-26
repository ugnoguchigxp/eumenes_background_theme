/** How things stand in a scene: where all are and who has what, by names alone; and what an event changes of that. */
import { made } from "./deeds";
import {
	behind,
	type Laid,
	own,
	placeOf,
	type PropPlan,
	type StagePlan,
	type Tabletop,
} from "./registered";
import { isDown, staysUp, type Event, type Lies, type Mood } from "./script";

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
	/** By thing: who has it about them where nobody sees it. */
	keeps: Map<string, string>;
	/** By person: how those lie who have fallen, on the ground or in what they sat on. */
	down: Map<string, Lies>;
	/** Things to sit on that have gone over: they lie there. */
	toppled: Set<string>;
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
	/** Things that stand behind whoever is at the same mark. */
	backs: ReadonlySet<string>;
	/** Things that another one at the same mark lies on, as a table: how each is. */
	bears: ReadonlyMap<string, Tabletop>;
	/** Things that people go along in: how each goes. */
	carries: ReadonlyMap<string, NonNullable<PropPlan["carries"]>>;
	/** Things that lie flat on the ground, as a rug, and are in the way of nothing: how high the top of each is. */
	rugs: ReadonlyMap<string, number>;
	/** Things with legs that go down through a rug: what is a table, or to sit on. */
	legged: ReadonlySet<string>;
	/** Holes in the ground: what else lies at the same mark is beside it. */
	pits: ReadonlySet<string>;
	/** What each thing was in to begin with; whether it still is, `insideOf` says. */
	within: Map<string, string>;
	/** Things that have been opened. */
	opened: Set<string>;
};
/** What a thing lies in, if in anything: whoever takes it out may lay it back. */
export function insideOf(
	what: string,
	{ at, holds, wears, keeps, within }: Standing,
): string | undefined {
	const box = within.get(what);
	const there = box !== undefined && at.get(box) === at.get(what);
	const lies =
		!wears.has(what) && !keeps.has(what) && ![...holds.values()].includes(what);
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
	keeps: new Map(),
	down: new Map(),
	toppled: new Set(),
	sits: new Map(),
	looks: new Map(),
	moods: new Map(),
	turned: new Set(),
	alike: new Set(),
	seenInto: new Set(),
	backs: new Set(),
	bears: new Map(),
	carries: new Map(),
	rugs: new Map(),
	legged: new Set(),
	pits: new Set(),
	within: new Map(),
	opened: new Set(),
});

/** Degrees to the right of a hole that something lies which is at the same mark: nobody flings earth to that side. */
const BESIDE = 80;
/** Where that is, as far from whoever is there as the hole. */
function besidePit({ marks }: StagePlan, place: Laid, name: string): Laid {
	const mark = own(marks, name);
	if (!mark) return place;
	const [x, z] = mark.at;
	const [a, b] = [place.at[0] - x, place.at[1] - z];
	const turn = (BESIDE * Math.PI) / 180;
	const [ahead, aside] = [Math.cos(turn), Math.sin(turn)];
	return {
		...place,
		at: [x + ahead * a - aside * b, z + ahead * b + aside * a],
	};
}
/** A place as a thing finds it that comes to lie there: on a table, if one stands there, or on a rug, or beside a hole; or behind whoever is there. */
export function restOf(
	name: string,
	what: string,
	stage: StagePlan,
	now: Standing,
): Laid | undefined {
	const { at, bears, backs, rugs, legged, pits } = now;
	if (backs.has(what)) return behind(stage, name);
	const place = placeOf(stage, name);
	const isThere = ([it]: readonly [string, unknown]) =>
		it !== what && at.get(it) === name;
	if (!place || bears.has(what) || rugs.has(what)) return place;
	const pit = [...pits].find((it) => isThere([it, 0]));
	if (pit !== undefined && insideOf(what, now) !== pit)
		return besidePit(stage, place, name);
	const under = [...bears].find(isThere);
	if (!under) {
		const [, high = 0] = [...rugs].find(isThere) ?? [];
		return high && !legged.has(what)
			? { ...place, high: (place.high ?? 0) + high }
			: place;
	}
	const [, { high, closed }] = under;
	return {
		...place,
		high: (place.high ?? 0) + high,
		...(closed && { closed }),
	};
}
/** Where a thing lies or is built in. */
export const whereOf = (what: string, stage: StagePlan, now: Standing) =>
	own(stage.fixtures ?? {}, what)
		? placeOf(stage, what)!
		: restOf(now.at.get(what)!, what, stage, now)!;
/** Whom a thing that lies there is turned to, by their mark. */
export const facedBy = (what: string, stage: StagePlan, now: Standing) =>
	now.faces.get(what) ?? whereOf(what, stage, now).by[0];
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
/** What somebody goes along in who walks: the wagon at their mark. */
export function wagonOf(who: string, { at, carries }: Standing) {
	const wagon = [...carries].find(([it]) => at.get(it) === at.get(who));
	return wagon && { what: wagon[0], ...wagon[1] };
}
/** What has changed when an event is over. `before` is how things stood when its beat began. */
export function done(
	event: Event,
	stage: StagePlan,
	before: Standing,
	now: Standing,
) {
	if (event.do === "walk") {
		const goal = goalOf(event, stage, before);
		now.at.set(event.who, goal);
		const wagon =
			event.beside === undefined ? wagonOf(event.who, before) : undefined;
		if (wagon) {
			now.at.set(wagon.what, goal);
			now.faces.delete(wagon.what);
		}
	}
	if (event.do === "act" && event.to !== undefined) {
		now.at.set(event.what, event.to);
		now.faces.delete(event.what);
	}
	if (event.do === "act" && event.how === "eat") {
		const eaten =
			event.at === undefined ? undefined : before.holds.get(event.at);
		if (eaten !== undefined) now.much.set(eaten, 1);
	}
	// (Whoever is to walk gets up for it.)
	if (event.do === "walk" || event.do === "stand") now.sits.delete(event.who);
	if (event.do === "stand") now.down.delete(event.who);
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
	if (event.do === "use" && event.how === "dig") now.opened.add(event.on!);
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
	if (event.do === "use" && event.how === "take-out") {
		now.keeps.delete(event.what);
		now.holds.set(event.who, event.what);
	}
	if (event.do === "use" && event.how === "put-away") {
		now.holds.delete(event.who);
		now.keeps.set(event.what, event.who);
		// (As they get it out again, it is the right way round for them.)
		now.turned.delete(event.what);
	}
	if (event.do === "startle" && isDown(event.how)) {
		now.down.set(event.who, event.how);
		const on = before.sits.get(event.who);
		if (on !== undefined) now.toppled.add(on);
	} else if (event.do === "startle" && !staysUp(event.how))
		now.sits.delete(event.who);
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
export function goneWith(what: string, { people, wears, keeps }: Standing) {
	const by = wears.get(what) ?? keeps.get(what);
	return by !== undefined && !people.has(by);
}
/** How a scene begins that goes on where the last has ended: what has gone there is not in it. */
export function goingOn(end: Standing): Standing {
	const now = copied(end);
	for (const it of [...end.wears.keys(), ...end.keeps.keys()])
		if (goneWith(it, end))
			for (const own of [now.wears, now.keeps, now.at]) own.delete(it);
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
	keeps: new Map(it.keeps),
	down: new Map(it.down),
	toppled: new Set(it.toppled),
	sits: new Map(it.sits),
	looks: new Map(it.looks),
	moods: new Map(it.moods),
	turned: new Set(it.turned),
	alike: it.alike,
	seenInto: it.seenInto,
	backs: it.backs,
	bears: it.bears,
	carries: it.carries,
	rugs: it.rugs,
	legged: it.legged,
	pits: it.pits,
	within: new Map(it.within),
	opened: new Set(it.opened),
});
