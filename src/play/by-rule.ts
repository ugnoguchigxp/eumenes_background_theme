/**
 * What a scene leaves open and wants made up (`seen: "by-rule"`): what is to be seen from near, whom those look at who
 * listen, and when they nod. What is written goes before it.
 *
 * It is made up beat by beat, of the beat and of what came before it, and of nothing that comes later: whoever writes
 * the rest anew while the work is watched changes no picture that has been seen.
 */
import { randomOf } from "../algorithms/random";
import { type Standing, whereOf } from "./standing";
import type { Laid as Lies, Spot, StagePlan } from "./registered";
import { WORKS } from "./deeds";
import type { Event } from "./script";
import type { PersonTrack, Span, Timetable } from "./timetable";
import { gap } from "./ways";

/** What a picture is to hold. From where it is seen follows from the shots of the stage (../player/near.ts). */
export type Subject = {
	/** Whose heads, and where they are: of whoever walks, all along their way. */
	heads: readonly { who: string; at: Spot }[];
	/** What else is to be in it: places so high above the ground. */
	low: readonly { at: Spot; high: number }[];
	/** Who else is there, and where when it is cut to: they need not be in it, but nobody's head is to be cut off. */
	by?: Subject["heads"];
};
type Laid = {
	events: readonly Event[];
	/** When each of them is. */
	spans: readonly Span[];
	/** How things stood when the beat began, and how they stand when it is over. */
	before: Standing;
	now: Standing;
} & Span;

/** Seconds that a picture stands at the least and at the most, and the first of a scene at the least. */
const SHORTEST = 2.5;
const LONGEST = 12;
const FIRST = 3;
/** Seconds that it stands at the least where somebody speaks who is not in it. */
const HEARD = 1.6;
/** Seconds before and after a thing changes hands in which nothing is cut, and seconds that a picture has to be worth. */
const HANDS = 0.4;
const WORTH = 1;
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

/** A picture that is made up: `all`, the shot that the scene opens with. */
type Picture = Subject | "all";
const same = (a: Picture | undefined, b: Picture | undefined) =>
	JSON.stringify(a) === JSON.stringify(b);
const sameHead = (a: Subject["heads"][number], b: Subject["heads"][number]) =>
	a.who === b.who && gap(a.at, b.at) < 0.01;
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

/** Makes up one scene: to be told of each of its beats as soon as all of that is in the table. */
export function ruling(
	table: Timetable,
	stage: StagePlan,
	{ seed, look: LOOK }: { seed: number; look: number },
): (beat: Laid) => void {
	const { people, shots, words } = table;
	/** Since when the picture stands, what is seen in it, and how long it has to stand; nothing is known of a shot that is written. */
	let picture: Picture | undefined = "all";
	let since = table.from;
	let least = FIRST;
	/** Who spoke last. */
	let speaker: string | undefined;
	/** Whose eyes are where the rule has turned them. */
	const led = new Set<string>();

	const spotOf = (who: string, { at }: Standing) => stage.marks[at.get(who)!]!;
	/** Where somebody is at a moment of the beat, or all along their way while they walk. */
	function headsOf(who: string, t: number, { before, now }: Laid) {
		const walk = people
			.get(who)!
			.moves.findLast(({ act, from }) => act === "walk" && from <= t);
		if (walk?.act !== "walk" || t >= walk.to)
			return [{ who, at: spotOf(who, walk ? now : before).at }];
		const [first, last] = [walk.steps[0]!.at, walk.steps.at(-1)!.at];
		// (A turn on the spot is no way.)
		if (gap(first, last) < 0.1) return [{ who, at: first }];
		const middle = walk.steps[Math.floor(walk.steps.length / 2)]!.at;
		return [first, middle, last].map((at) => ({ who, at }));
	}
	const alone = (who: string, t: number, beat: Laid): Subject => ({
		heads: headsOf(who, t, beat),
		low: [],
	});

	/** The same, and the thing with them that they look at, if it lies near: whoever wonders at it has it before them. */
	function looking(who: string, t: number, beat: Laid): Subject {
		const one = alone(who, t, beat);
		const at = people.get(who)!.looks.findLast(({ from }) => from <= t)?.at;
		return at === undefined ? one : withIt(one, at, beat);
	}
	/** Whether it is a thing, and nobody has it in their hands. */
	const lies = (what: string, { before: { holds } }: Laid) =>
		!people.has(what) && ![...holds.values()].includes(what);
	function withIt(one: Subject, what: string, beat: Laid): Subject {
		const built = stage.fixtures?.[what];
		if (!built && (!beat.before.at.has(what) || !lies(what, beat))) return one;
		const { at, high = 0 } = whereOf(what, stage, beat.before);
		const near = one.heads.some((it) => gap(it.at, at) <= REACH);
		return near ? { ...one, low: [...one.low, { at, high }] } : one;
	}

	/** Somebody at what lies before them: both, and their legs as high up as that is. */
	function at(who: string, { at, high = 0 }: Lies, beat: Laid): Subject {
		const { at: own } = spotOf(who, beat.before);
		return {
			heads: [{ who, at: own }],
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
				const goal = beat.now.at.get(event.who);
				const there = [event.to, ...places.keys()].find(
					(it) =>
						places.has(it) &&
						lies(it, beat) &&
						whereOf(it, stage, beat.before).by.includes(goal!),
				);
				const one = alone(event.who, t, beat);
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
				const other = before?.do === "say" ? before.who : speaker;
				if (other === undefined || other === event.who) return one;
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
				const there = WORKS[how] === undefined ? on : what;
				if (there === undefined) return one;
				if (how === "show") return joined([one, alone(there, t, beat)]);
				return at(who, whereOf(there, stage, beat.before), beat);
			}
			case "comeOpen": {
				// (Whoever stands before it is seen with it, though they do nothing.)
				const there = whereOf(event.what, stage, beat.before);
				const near = [...people.keys()].filter((it) =>
					there.by.includes(beat.before.at.get(it)!),
				);
				return joined(near.map((who) => at(who, there, beat))) ?? "all";
			}
			case "startle": {
				const one = looking(event.who, t, beat);
				const { at } = spotOf(event.who, beat.before);
				if (event.how !== "down") return one;
				return { ...one, low: [...one.low, { at, high: 0 }] };
			}
			case "give":
				return joined([alone(event.who, t, beat), alone(event.to, t, beat)]);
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

	/** Whoever is there and is not to be seen: where they are before the beat and after it. */
	const others = ({ heads }: Subject, { before, now }: Laid) =>
		[...people.keys()]
			.filter((who) => !heads.some((it) => it.who === who))
			.flatMap((who) =>
				[...new Set([spotOf(who, before).at, spotOf(who, now).at])].map(
					(at) => ({ who, at }),
				),
			);
	function cut(to: Picture, t: number, beat: Laid) {
		[picture, since, least] = [to, t, SHORTEST];
		shots.push(
			to === "all"
				? { from: t, shot: stage.opening }
				: {
						from: t,
						shot: "medium",
						of: { ...to, by: others(to, beat) },
					},
		);
	}
	/** Has the picture change as it is wished, within one beat. */
	function pictured(beat: Laid) {
		const { events, spans, from, to } = beat;
		if (events.some((it) => it.do === "shot")) {
			[picture, since, least] = [undefined, from, SHORTEST];
			return;
		}
		const changes = [...people.values()]
			.flatMap(({ moves }) =>
				moves.flatMap((it) => ("has" in it ? it.has : [])),
			)
			.toSorted((a, b) => a - b);
		/** The first moment from `t` on at which nothing changes hands. */
		const still = (t: number) =>
			changes.reduce(
				(t, has) => (Math.abs(t - has) < HANDS ? has + HANDS : t),
				t,
			);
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
			const t = still(
				Math.max(moment, since + (missed ? Math.min(least, HEARD) : least)),
			);
			const stood = t - since;
			if (t > until - WORTH) continue;
			if (picture && picture !== "all" && next !== "all") {
				const near = together(picture)
					? until - moment < ALONE
					: extent(next) > extent(picture) / 2;
				// (Once nothing more is done down there, their faces are seen from near again.)
				const risen =
					picture.low.length > 0 &&
					!next.low.length &&
					until - t >= SHORTEST &&
					together(next);
				const enough =
					same(picture, next) || (holds(picture, next) && near && !risen);
				if (enough && stood < LONGEST) continue;
				// (What has been seen for long is seen from a little further off.)
				if (same(picture, next)) {
					const feet = next.heads.map(({ at }) => ({ at, high: 0 }));
					// (Not once more, if they are in it already.)
					if (!holds(next, { ...next, low: feet }))
						next = { ...next, low: [...next.low, ...feet] };
				}
			}
			if (!same(picture, next)) cut(next, t, beat);
		}
		while (to - since > LONGEST + SHORTEST && picture !== "all")
			cut("all", still(since + LONGEST), beat);
	}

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
			speaker = who;
		}
	}
	/** Whether somebody looks at nothing of their own when they begin to speak. */
	const speaksTo = ({ looks }: PersonTrack, who: string) =>
		!looks.length || led.has(who);
	/** Whom somebody speaks to: who spoke before, or else who is nearest. */
	function partnerOf(who: string, { now }: Laid): string | undefined {
		if (speaker !== undefined && speaker !== who) return speaker;
		const { at } = spotOf(who, now);
		return [...people.keys()]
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
	return (beat) => {
		pictured(beat);
		heard(beat);
	};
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
