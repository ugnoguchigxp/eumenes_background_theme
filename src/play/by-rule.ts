/**
 * What a scene leaves open and wants made up (`seen: "by-rule"`): what is to be seen from near, whom those look at who
 * listen, and when they nod. What is written goes before it.
 *
 * It is made up beat by beat, of the beat and of what came before it, and of nothing that comes later: whoever writes
 * the rest anew while the work is watched changes no picture that has been seen.
 */
import { randomOf } from "../algorithms/random";
import { COOL, type LightCue, sameLight, SHOCK_LONG } from "./lighting";
import { type Standing, whereOf } from "./standing";
import type { Spot, StagePlan } from "./registered";
import { struckAt } from "./casting";
import { cameraFor, lowOf, moves, others, seated, wayOf } from "./camera";
import type { Filming } from "./film";
import { chores } from "./chores";
import { wearerOf, WORKS } from "./deeds";
import type { Event } from "./script";
import type { Lying, PersonTrack, Span, Timetable } from "./timetable";
import { gap } from "./ways";

/** What a picture is to hold. From where it is seen follows from the shots of the stage (../player/near.ts). */
export type Subject = {
	/** Whose heads, and where they are: of whoever walks, all along their way. */
	heads: readonly {
		who: string;
		at: Spot;
		/** Metres that they sit over the ground, and which way they look there. */
		sits?: number;
		yaw?: number;
	}[];
	/** What else is to be in it: places so high above the ground. */
	low: readonly { at: Spot; high: number }[];
	/** Who else is there, and where when it is cut to: they need not be in it, but nobody's head is to be cut off. */
	by?: Subject["heads"];
};
export type Laid = {
	events: readonly Event[];
	/** When each of them is. */
	spans: readonly Span[];
	/** How things stood when the beat began, and how they stand when it is over. */
	before: Standing;
	now: Standing;
	/** The picture may outlast it: there is another beat, and no shot is written for that. */
	goesOn: boolean;
} & Span;

/** Seconds that a picture stands at the least and at the most, and the first of a scene at the least. */
const SHORTEST = 2.5;
const LONGEST = 12;
const FIRST = 3;
/** Seconds that all of the stage is seen for in the midst of a long walk, before the picture goes along again. */
const AWAY = 4;
/** Seconds that it stands at the least where somebody speaks who is not in it. */
const HEARD = 1.6;
/** Seconds before and after a thing changes hands in which nothing is cut, and seconds that a picture has to be worth. */
const HANDS = 0.4;
const WORTH = 1;
/** Seconds that a face is seen at least that somebody makes at what has just been said. */
const GLIMPSE = 0.8;
/** Seconds that somebody has to speak for to be seen alone, where they are seen with others already. */
const ALONE = 4;
/** Two who are no further from each other than this, in metres, are seen as near together as one of them alone. */
const TOGETHER = 1.5;
/** Metres off at which a thing that somebody looks at, or walks to, is seen with them. */
const REACH = 3.5;
/** Seconds after a voice begins in which those who listen turn to it. */
const LATE = [0.3, 0.8] as const;
/** How a nod goes: seconds that it takes, seconds that it comes after the words, and seconds from one to the next. */
const NOD = { long: 0.75, late: [0.05, 0.35], apart: 3.5, often: 0.6 } as const;

/** A picture that is made up: `all`, the shot that the scene opens with. `close`: of whom no more than the face is seen. */
type Picture = (Subject & { close?: string }) | "all";
/** Whether the same are to be seen in both, from however near. */
const same = (a: Picture | undefined, b: Picture | undefined) => {
	const whole = (it: Picture | undefined) =>
		typeof it === "object" ? [it.heads, it.low] : it;
	return JSON.stringify(whole(a)) === JSON.stringify(whole(b));
};
const sameHead = (a: Subject["heads"][number], b: Subject["heads"][number]) =>
	a.who === b.who && a.sits === b.sits && gap(a.at, b.at) < 0.01;
/** Whether whoever and whatever is to be seen is in the picture already. */
const holds = (one: Subject, next: Picture) =>
	next !== "all" &&
	next.heads.every((it) => one.heads.some((other) => sameHead(it, other))) &&
	next.low.every((it) => one.low.some((other) => gap(it.at, other.at) < 0.01));
/** Metres from one side of it to the other. */
const extent = ({ heads }: Subject) =>
	Math.max(...heads.flatMap((a) => heads.map((b) => gap(a.at, b.at))));
const together = (one: Subject) => extent(one) <= TOGETHER;
function joined(all: readonly Picture[]): Picture | undefined {
	if (!all.length) return undefined;
	const parts: Subject[] = [];
	for (const one of all) {
		if (one === "all") return one;
		parts.push(one);
	}
	const heads = parts.flatMap((it) => it.heads);
	return {
		heads: heads
			.filter((it, i) => heads.findIndex((other) => sameHead(it, other)) === i)
			// (In one order, whoever has done something: what is the same is not cut to.)
			.toSorted((a, b) => (a.who < b.who ? -1 : a.who > b.who ? 1 : 0)),
		low: parts.flatMap((it) => it.low),
	};
}

/** What is done with a thing to somebody, or against them, that is seen with them. */
const AGAINST: ReadonlySet<string> = new Set([
	"show",
	"ready",
	"slash",
	"parry",
]);
/** Whoever is nearest to a place, if they are near. */
const nearest = (heads: Subject["heads"], to: Spot): Subject[] =>
	heads
		.filter(({ at }) => gap(at, to) <= REACH)
		.toSorted((a, b) => gap(a.at, to) - gap(b.at, to))
		.slice(0, 1)
		.map((it) => ({ heads: [it], low: [] }));
/** The first moment from `t` on at which nothing changes hands, and no spell lands. */
const stillFrom = ({ people, casts }: Timetable, t: number) =>
	[
		...[...people.values()].flatMap(({ moves }) =>
			moves.flatMap((it) => ("has" in it ? it.has : [])),
		),
		...casts.flatMap(({ lands }) => lands ?? []),
	]
		.toSorted((a, b) => a - b)
		.reduce((t, has) => (Math.abs(t - has) < HANDS ? has + HANDS : t), t);

/** Of these, whoever is there and not a thing by now. */
const hereOf = (people: Timetable["people"], { at }: Standing) =>
	[...people.keys()].filter((who) => at.has(who));

/** Whether what is seen will do for what is to be seen next: for so long in all, and for so long from when it could change. */
function enough(
	picture: Subject,
	next: Subject,
	[long, left]: readonly [number, number],
) {
	const near = together(picture)
		? long < ALONE
		: extent(next) > extent(picture) / 2;
	// (Once nothing more is done down there, their faces are seen from near again.)
	const risen =
		picture.low.length > 0 &&
		!next.low.length &&
		left >= SHORTEST &&
		together(next);
	return same(picture, next) || (holds(picture, next) && near && !risen);
}

/** The same from a little further off, with their feet: not once more, if they are in it already. */
function further(it: Subject): Subject {
	const feet = it.heads.map(({ at }) => ({ at, high: 0 }));
	return holds(it, { ...it, low: feet })
		? it
		: { ...it, low: [...it.low, ...feet] };
}

/** Makes up one scene: to be told of each of its beats as soon as all of that is in the table. */
export function ruling(
	table: Timetable,
	stage: StagePlan,
	{
		seed,
		look: LOOK,
		film,
	}: { seed: number; look: number; film?: Filming["made"] | undefined },
): (beat: Laid) => void {
	const { people, shots } = table;
	/** Since when the picture stands, what is seen in it, and how long it has to stand; nothing is known of a shot that is written. */
	let picture: Picture | undefined = "all";
	let since = table.from;
	let least = FIRST;
	/** Who spoke last. */
	const last: { speaker?: string } = {};

	const spotOf = (who: string, { at }: Standing) => stage.marks[at.get(who)!]!;
	/** Where somebody is at a moment of the beat, or all along their way while they walk. */
	function headsOf(who: string, t: number, { before, now }: Laid) {
		const walk = people
			.get(who)!
			.moves.findLast(({ act, from }) => act === "walk" && from <= t);
		const then = walk && now.at.has(who) ? now : before;
		if (walk?.act !== "walk" || t >= walk.to)
			return [{ who, at: spotOf(who, then).at, ...seated(people, who, t) }];
		return wayOf(walk.steps).map((at) => ({ who, at }));
	}
	const lyingAt = (who: string, now: Standing) =>
		lowOf(now.down.get(who) ?? "back", spotOf(who, now), now.sits.has(who));
	/** Something alive where it stands: from the ground under its tail to the top of its head. */
	function bodyOf(what: string, { before }: Laid): Subject["low"] {
		const { at, spot } = stage.marks[before.at.get(what)!]!;
		const { long, high } = table.lives.get(what)!.is;
		const far = gap(at, spot) || 1;
		const on = (by: number): Spot => [
			spot[0] + ((spot[0] - at[0]) / far) * by,
			spot[1] + ((spot[1] - at[1]) / far) * by,
		];
		return [
			{ at: on(long[0]), high: high * 1.25 },
			{ at: on(-long[1]), high: 0 },
		];
	}
	const alone = (who: string, t: number, beat: Laid): Subject => ({
		heads: headsOf(who, t, beat),
		// (Whoever lies there is seen as they were when they fell.)
		low: lyingAt(who, beat.before),
	});

	/** The same, and the thing with them that they look at, if it lies near: whoever wonders at it has it before them. */
	function looking(who: string, t: number, beat: Laid): Subject {
		const one = alone(who, t, beat);
		const at = people.get(who)!.looks.findLast(({ from }) => from <= t)?.at;
		return at === undefined ? one : withIt(one, at, beat);
	}
	/** Whether it is a thing, and nobody has it in their hands or on. */
	const lies = (what: string, { before: { holds, wears, keeps } }: Laid) =>
		!people.has(what) &&
		!wears.has(what) &&
		!keeps.has(what) &&
		![...holds.values()].includes(what);
	function withIt(one: Subject, what: string, beat: Laid): Subject {
		const built = stage.fixtures?.[what];
		if (!built && (!beat.before.at.has(what) || !lies(what, beat))) return one;
		const { at, high = 0 } = whereOf(what, stage, beat.before);
		const near = one.heads.some((it) => gap(it.at, at) <= REACH);
		return near ? { ...one, low: [...one.low, { at, high }] } : one;
	}

	/** Somebody at what lies before them: both, and their legs as high up as that is. */
	function at(
		who: string,
		{ at, high = 0 }: Pick<Lying, "at" | "high">,
		beat: Laid,
	): Subject {
		const { at: own } = spotOf(who, beat.before);
		return {
			heads: [{ who, at: own, ...seated(people, who, beat.from) }],
			low: [
				{ at: own, high },
				{ at, high },
			],
		};
	}

	/** What an event is to be seen for while it goes on. */
	function wanted(event: Event, t: number, beat: Laid): Picture | undefined {
		switch (event.do) {
			case "drift":
				return "all";
			case "walk": {
				const { at: places } = beat.before;
				const by = (mark: string) =>
					[event.to, ...places.keys()].find(
						(it) =>
							places.has(it) &&
							lies(it, beat) &&
							whereOf(it, stage, beat.before).by.includes(mark),
					);
				// (Where nothing is, they are seen with what they leave behind.)
				const there =
					by(beat.now.at.get(event.who)!) ?? by(places.get(event.who)!);
				const { heads } = alone(event.who, t, beat);
				// (Down to their feet: with what they walk on.)
				const one = { heads, low: heads.map(({ at }) => ({ at, high: 0 })) };
				return there === undefined ? one : withIt(one, there, beat);
			}
			case "say": {
				const { events, spans } = beat;
				const one = looking(event.who, t, beat);
				const i = events.indexOf(event);
				// Two who speak to each other are seen together, but for whoever goes on for long.
				const before = events.findLast(
					(it, k) => it.do === "say" && spans[k]!.from < spans[i]!.from,
				);
				const other = before?.do === "say" ? before.who : last.speaker;
				const gone = other !== undefined && !beat.before.at.has(other);
				if (other === undefined || gone || other === event.who) return one;
				const both = joined([one, alone(other, t, beat)]) as Subject;
				const long = spans[i]!.to - spans[i]!.from;
				return together(both) && long < 2 * ALONE ? both : one;
			}
			case "pickUp":
			case "putDown":
			case "open": {
				const now = event.do === "putDown" ? beat.now : beat.before;
				return at(event.who, whereOf(event.what, stage, now), beat);
			}
			case "use": {
				const { who, what, how, on } = event;
				const one = alone(who, t, beat);
				const wearer = wearerOf(event, beat.before.wears);
				if (wearer !== undefined) return joined([one, alone(wearer, t, beat)]);
				if (chores(how)) {
					// (What they do it on may be no more than a place on a table, or in a river.)
					const move = people
						.get(who)!
						.moves.findLast(({ act, from }) => act === "use" && from <= t);
					const lies = move?.act === "use" ? move.lies : undefined;
					return lies ? at(who, lies, beat) : one;
				}
				const there = WORKS[how] === undefined ? on : what;
				if (there === undefined) return one;
				if (table.lives.has(there))
					return { ...one, low: [...one.low, ...bodyOf(there, beat)] };
				if (AGAINST.has(how)) return joined([one, alone(there, t, beat)]);
				return at(who, whereOf(there, stage, beat.before), beat);
			}
			case "sit":
			case "stand": {
				const { at } = spotOf(event.who, beat.before);
				const one = alone(event.who, t, beat);
				return { ...one, low: [{ at, high: 0 }] };
			}
			case "gesture": {
				const { who, to } = event;
				const one = alone(who, t, beat);
				if (to === undefined) return one;
				const both =
					people.has(to) && beat.before.at.has(to)
						? joined([one, alone(to, t, beat)])
						: undefined;
				if (both && both !== "all" && extent(both) <= REACH) return both;
				return withIt(one, to, beat);
			}
			case "comeOpen": {
				// (Whoever stands before it is seen with it, though they do nothing.)
				const there = whereOf(event.what, stage, beat.before);
				const near = hereOf(people, beat.before).filter((it) =>
					there.by.includes(beat.before.at.get(it)!),
				);
				return joined(near.map((who) => at(who, there, beat))) ?? "all";
			}
			case "cast": {
				const { who, on, into } = event;
				const one = who === undefined ? [] : [alone(who, t, beat)];
				if (on === undefined) return joined(one);
				// (It goes on about their feet when it has landed.)
				const at = struckAt(on, stage, beat.before);
				const low = [{ at, high: 0 }];
				if (into) low.push({ at: whereOf(into, stage, beat.now).at, high: 0 });
				if (people.has(on))
					return joined([...one, { ...alone(on, t, beat), low }]);
				// (Of what comes down on a thing, whoever is next to that is seen too.)
				const here = hereOf(people, beat.before);
				const all = here.flatMap((who) => headsOf(who, t, beat));
				const [next] = one.length ? one : nearest(all, at);
				return next ? { ...next, low } : "all";
			}
			case "startle": {
				const one = looking(event.who, t, beat);
				const { who, how } = event;
				const sits = beat.before.sits.has(who);
				const low = lowOf(how, spotOf(who, beat.before), sits);
				return { ...one, low: [...one.low, ...low] };
			}
			case "act": {
				const { what, at, asks, to } = event;
				// (Where it goes, those who go with it are what is seen.)
				if (to !== undefined || !stage.marks[beat.before.at.get(what)!]) return;
				const party = [asks, at].find(
					(it) => it !== undefined && people.has(it),
				);
				const here = hereOf(people, beat.before).flatMap((who) =>
					headsOf(who, t, beat),
				);
				const low = bodyOf(what, beat);
				const [next] =
					party === undefined
						? nearest(here, low[0]!.at)
						: [alone(party, t, beat)];
				return next ? { ...next, low: [...next.low, ...low] } : "all";
			}
			case "give":
				return joined([alone(event.who, t, beat), alone(event.to, t, beat)]);
			case "together":
				return joined([alone(event.who, t, beat), alone(event.with, t, beat)]);
			default:
				return undefined;
		}
	}
	/** What is to be seen at a moment of a beat: all that is done then, and whoever speaks. */
	function wish(t: number, beat: Laid): Picture | undefined {
		const { events, spans } = beat;
		const now = events.filter(
			(_, i) => spans[i]!.from <= t && t < spans[i]!.to,
		);
		const done = joined(now.flatMap((it) => wanted(it, t, beat) ?? []));
		if (done) return done;
		// A face that changes, or eyes that turn, are worth it if nothing else in the beat is.
		if (events.some((it) => wanted(it, t, beat))) return undefined;
		const faces = events.flatMap((it) =>
			it.do === "feel" || it.do === "look" ? [looking(it.who, t, beat)] : [],
		);
		return joined(faces);
	}

	function cut(to: Picture, t: number, beat: Laid) {
		[picture, since, least] = [to, t, SHORTEST];
		if (to === "all") {
			shots.push({ from: t, shot: stage.opening });
			return;
		}
		const camera = cameraFor(to, t, beat, table, stage, last.speaker);
		// (What lies about is not in a picture that goes with somebody, and nothing but the face in one that is so near.)
		if (camera?.how === "follow") picture = { ...to, low: [] };
		if (camera?.how === "face") picture = { ...to, close: to.heads[0]!.who };
		const of = { ...to, by: others(to, beat, people, stage) };
		const taken = film?.(to, camera?.how, beat) ?? { of, camera };
		shots.push({ from: t, shot: "medium", ...taken });
	}
	/** Has the picture change as it is wished, within one beat. */
	function pictured(beat: Laid) {
		const { events, spans, from, to } = beat;
		if (events.some((it) => it.do === "shot")) {
			[picture, since, least] = [undefined, from, SHORTEST];
			return;
		}
		/** What is to be seen from when on: only what changes that counts. */
		const wishes: { from: number; wish: Picture | undefined }[] = [];
		const moments = spans.flatMap((it) => [it.from, it.to]);
		for (const t of new Set([from, ...moments.toSorted((a, b) => a - b)])) {
			if (t >= to) continue;
			const now = wish(t, beat);
			if (!wishes.length || !same(wishes.at(-1)!.wish, now))
				wishes.push({ from: t, wish: now });
		}
		for (const [i, { from: moment, wish: wanted }] of wishes.entries()) {
			const until = wishes[i + 1]?.from ?? to;
			let next = wanted;
			if (!next) {
				// (A shot that is written is for its beat alone.)
				if (picture && (moment - since < LONGEST || picture === "all"))
					continue;
				next = "all";
			}
			// (Whoever is heard and not seen is waited for less long.)
			const missed = picture && picture !== "all" && !holds(picture, next);
			const after = (least: number) =>
				stillFrom(table, Math.max(moment, since + least));
			const early = after(picture === "all" ? least : Math.min(least, HEARD));
			// (Whoever has just been struck by something is seen by themselves, though they are in the picture already, and as
			// soon as may be: what comes next is heard over their face.)
			const struck =
				next !== "all" &&
				(picture === "all" || picture?.close === undefined) &&
				until - early >= (beat.goesOn && until === to ? 0.01 : GLIMPSE) &&
				cameraFor(next, early, beat, table, stage, last.speaker)?.how ===
					"face";
			const t = struck || missed ? early : after(least);
			if (!struck && t > until - WORTH) continue;
			let tight = false;
			if (picture && picture !== "all" && next !== "all") {
				const { close } = picture;
				tight = close !== undefined && moves(close, moment, beat);
				if (!tight && !struck) {
					const long = [until - moment, until - t] as const;
					if (enough(picture, next, long) && t - since < LONGEST) continue;
					// (What has been seen for long is seen from a little further off.)
					if (same(picture, next)) next = further(next);
				}
			}
			if (tight || struck || !same(picture, next)) cut(next, t, beat);
		}
		while (to - since > (picture === "all" ? AWAY : LONGEST) + SHORTEST) {
			if (picture !== "all") {
				cut("all", stillFrom(table, since + LONGEST), beat);
				continue;
			}
			const t = stillFrom(table, since + AWAY);
			const next = wish(t, beat);
			if (!next || next === "all") break;
			const camera = cameraFor(next, t, beat, table, stage, last.speaker);
			if (camera?.how !== "follow") break;
			cut(next, t, beat);
		}
	}

	const heard = listening(table, stage, { seed, look: LOOK, last });
	// (In a film nobody is picked out by a light, unless that is written.)
	const lit = film ? undefined : lighting(table, last);
	return (beat) => {
		pictured(beat);
		heard(beat);
		lit?.(beat);
	};
}

/** A spotlight is for a gesture that is a showpiece: to speak for long is none. */
const SPOT_GESTURES: ReadonlySet<string> = new Set(["kneel", "pose", "cheer"]);
/** What is a start for all to see: not to flinch, to keep one's feet, or to fall asleep, nor a face alone. */
const STARTS: ReadonlySet<string> = new Set([
	"back",
	"reel",
	"down",
	"slip",
	"flat",
]);
/** Seconds from one start that is lit to the next: seen again and again it is none. */
const STARTS_APART = 20;
const GLOOM_GESTURES: ReadonlySet<string> = new Set([
	"despair",
	"weep",
	"brood",
]);
const BRIGHT_MOODS: ReadonlySet<string> = new Set([
	"glad",
	"laughing",
	"relieved",
	"smitten",
]);

/** Picks lighting cues beat by beat without peeking ahead; explicit `light` events override until `auto`. */
function lighting(
	table: Timetable,
	last: { speaker?: string },
): (beat: Laid) => void {
	const { people, lights, opens } = table;
	let mode: "auto" | "manual" = "auto";
	let sustained: LightCue & { since: number } = {
		from: table.from,
		how: "off",
		since: -Infinity,
	};

	const pushSustained = (
		next: Pick<LightCue, "how" | "on" | "pov">,
		at: number,
		force = false,
	) => {
		if (sameLight(sustained, next)) return;
		const radiantEdge = sustained.how === "radiant" || next.how === "radiant";
		// (To go out is never put off: it would be dark until the beat after, whoever has that.)
		const free = force || radiantEdge || next.how === "off";
		if (!free && at - sustained.since < COOL) return;
		const cue: LightCue = {
			from: at,
			how: next.how,
			...(next.on !== undefined && { on: next.on }),
			...(next.pov && { pov: true }),
		};
		lights.push(cue);
		sustained = { ...cue, since: at };
	};

	/** When that is seen which somebody starts at, or the start itself. */
	const momentOf = ({ events, spans }: Laid, event: Event) =>
		(event.do === "comeOpen" ? opens.get(event.what)?.from : undefined) ??
		spans[events.indexOf(event)]!.from;
	let started = -Infinity;
	const addShock = (at: number, on?: string) => {
		started = at;
		lights.push({
			from: at,
			until: at + SHOCK_LONG,
			how: "shock",
			...(on !== undefined && { on }),
		});
	};

	const targetOf = (who: string, { now }: Laid): string | undefined => {
		const candidates = [
			now.looks.get(who),
			people.get(who)?.looks.at(-1)?.at,
			last.speaker,
		];
		return candidates.find(
			(it) =>
				it !== undefined && it !== who && now.people.has(it) && now.at.has(it),
		);
	};

	/** Who is downcast, since they were seen to become so in this scene. */
	let low: string | undefined;
	/**
	 * Whoever has the gloom of this beat. It is theirs alone: it is over as soon as they feel otherwise, somebody else
	 * speaks or is of good cheer, and does not come back until they are downcast anew. To be `troubled` is no
	 * reason, for most of what is funny begins with it; nor is what somebody has felt since the scene before.
	 */
	const downcast = ({ events, now }: Laid) => {
		const falls = events.find(
			(it) =>
				(it.do === "feel" && it.mood === "sad") ||
				(it.do === "gesture" && GLOOM_GESTURES.has(it.how)),
		);
		if (falls && "who" in falls) low = falls.who;
		else if (low !== undefined && now.moods.get(low) !== "sad") low = undefined;
		const theirs = events.every(
			(it) =>
				!(it.do === "say" && it.who !== low) &&
				!(it.do === "feel" && BRIGHT_MOODS.has(it.mood)),
		);
		if (!theirs || (low !== undefined && !now.at.has(low))) low = undefined;
		return low;
	};

	return (beat) => {
		const { events, from, now } = beat;
		// (Kept up with where lighting is written, too: it may be left to the rule again.)
		const gloomy = downcast(beat);
		const explicit = events.find((it) => it.do === "light");
		if (explicit && explicit.do === "light") {
			if (explicit.how === "auto") {
				mode = "auto";
			} else if (explicit.how === "shock") {
				const cause =
					events.find((it) => it.do === "comeOpen") ??
					events.find((it) => it.do === "startle") ??
					events.find((it) => it.do === "feel" && it.mood === "surprised");
				addShock(cause ? momentOf(beat, cause) : from, explicit.on);
				return;
			} else {
				mode = "manual";
				pushSustained(
					{
						how: explicit.how,
						...(explicit.on !== undefined && { on: explicit.on }),
					},
					from,
					true,
				);
				return;
			}
		}
		if (mode === "manual") return;

		const comeOpen = events.find((it) => it.do === "comeOpen");
		const startle = events.find(
			(it) => it.do === "startle" && STARTS.has(it.how),
		);
		const cause = comeOpen ?? startle;
		if (cause) {
			const at = momentOf(beat, cause);
			const who =
				startle?.do === "startle"
					? startle.who
					: comeOpen?.do === "comeOpen"
						? comeOpen.what
						: undefined;
			if (at - started >= STARTS_APART) addShock(at, who);
		}

		// Sustained lighting priority: radiant (subjective POV) > spotlight > gloom > off.
		const smitten = [...now.moods].find(
			([who, mood]) => mood === "smitten" && now.at.has(who),
		)?.[0];
		if (smitten !== undefined) {
			const beloved = targetOf(smitten, beat);
			if (beloved !== undefined) {
				pushSustained({ how: "radiant", on: beloved, pov: true }, from);
				return;
			}
		}

		const showpiece = events.find(
			(it) => it.do === "gesture" && SPOT_GESTURES.has(it.how),
		);
		if (showpiece && showpiece.do === "gesture") {
			pushSustained({ how: "spotlight", on: showpiece.who }, from);
			return;
		}
		if (gloomy !== undefined) {
			pushSustained({ how: "gloom", on: gloomy }, from);
			return;
		}

		pushSustained({ how: "off" }, from);
	};
}
/** Has eyes go to whoever speaks, and says at the end who that was last. */
function listening(
	{ people, words, lives }: Timetable,
	{ marks }: StagePlan,
	{
		seed,
		look: LOOK,
		last,
	}: { seed: number; look: number; last: { speaker?: string } },
): (beat: Laid) => void {
	/** Whose eyes are where the rule has turned them. */
	const led = new Set<string>();
	const spotOf = (who: string, { at }: Standing) => marks[at.get(who)!]!;

	/** Has whoever listens turn to whoever speaks, a little later, and each in their own time; and nod now and then. */
	function heard(beat: Laid) {
		const { events, from, to } = beat;
		/** (Whoever is told to look somewhere does, for as long as that beat goes on.) */
		const told = new Set(
			events.flatMap((it) => (it.do === "look" ? [it.who] : [])),
		);
		for (const who of told) led.delete(who);
		for (const word of words) {
			const { who, from: begins, to: ends } = word;
			if (who === undefined || begins < from || begins >= to) continue;
			for (const [other, track] of people) {
				if (beat.now.down.has(other) || !beat.now.at.has(other)) continue;
				const random = randomOf(seed, ...letters(other), begins * 1000);
				const late = LATE[0] + random() * (LATE[1] - LATE[0]);
				const turns = begins + Math.min(late, (ends - begins) / 2);
				if (other === who) {
					const at = partnerOf(who, beat);
					if (at !== undefined && !told.has(who) && speaksTo(track, who))
						turned(track, who, at, begins, to);
				} else if (!told.has(other)) turned(track, other, who, turns, to);
				if (track.looks.at(-1)?.at === who) nodding(track, random, word, to);
			}
			last.speaker = who;
		}
		watched(beat, told);
	}
	/** While nobody of them speaks, and something alive does something, they look at that. */
	function watched(
		{ events, spans, now, from, to }: Laid,
		told: ReadonlySet<string>,
	) {
		if (!lives.size || events.some((it) => it.do === "say")) return;
		for (const [i, event] of events.entries()) {
			if (event.do !== "act") continue;
			const { from: begins } = spans[i]!;
			for (const [who, track] of people) {
				if (told.has(who) || now.down.has(who) || !now.at.has(who)) continue;
				const random = randomOf(seed, ...letters(who), begins * 1000);
				const late = LATE[0] + random() * (LATE[1] - LATE[0]);
				turned(track, who, event.what, Math.max(from, begins) + late, to);
			}
		}
	}
	/** Whether somebody looks at nothing of their own when they begin to speak. */
	const speaksTo = ({ looks }: PersonTrack, who: string) =>
		!looks.length || led.has(who);
	/** Whom somebody speaks to: who spoke before, or else who is nearest. */
	function partnerOf(who: string, { now }: Laid): string | undefined {
		const here = hereOf(people, now);
		const { speaker } = last;
		if (speaker !== who && here.includes(speaker!)) return speaker;
		const { at } = spotOf(who, now);
		return here
			.filter((it) => it !== who)
			.toSorted(
				(a, b) => gap(at, spotOf(a, now).at) - gap(at, spotOf(b, now).at),
			)[0];
	}
	/** Has somebody look at another from a moment on, if they have time to turn, and are not busy with anything. */
	function turned(
		{ looks, moves }: PersonTrack,
		who: string,
		at: string,
		t: number,
		end: number,
	) {
		const last = looks.at(-1);
		if (last?.at === at) return;
		const from = Math.max(t, last?.to ?? t);
		const to = from + LOOK;
		if (to > end || moves.some((it) => it.from < to && from < it.to)) return;
		looks.push({ from, to, at });
		led.add(who);
	}
	return heard;
}
/** Has somebody nod where a sentence ends, not at each, and not one after the other. */
function nodding(
	track: PersonTrack,
	random: () => number,
	{ from, to, text }: Timetable["words"][number],
	end: number,
) {
	const all = [...text];
	for (const [i, letter] of all.entries()) {
		const last = i === all.length - 1;
		if (!last && !/[。．.!?！？、,]/.test(letter)) continue;
		const [draw, late] = [random(), random()];
		const [a, b] = NOD.late;
		const after =
			from + ((to - from) * (i + 1)) / all.length + a + late * (b - a);
		// (It is over with the beat: nobody knows what they do then.)
		const t = Math.min(after, end - NOD.long);
		const before = track.nods?.at(-1)?.from ?? -Infinity;
		if (draw > NOD.often || t - before < NOD.apart) continue;
		// (Never before they have turned to them.)
		if (t < track.looks.at(-1)!.to) continue;
		if (track.moves.some((it) => it.from < t + NOD.long && t < it.to)) continue;
		(track.nods ??= []).push({ from: t, to: t + NOD.long });
	}
}
const letters = (it: string) => [...it].map((one) => one.codePointAt(0)!);
