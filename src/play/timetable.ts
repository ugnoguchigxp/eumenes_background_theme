/**
 * When everything of a work happens. All that adds up, from event to event and from scene to scene, is added up here
 * and once: what there is to see at a time (./scene.ts) is then read off, whichever time it is and whatever was asked
 * for before.
 */
import type { Judged, Judgement } from "./check";
import { made, WORKS } from "./deeds";
import {
	known,
	type Body,
	type Registered,
	type Spot,
	type StagePlan,
} from "./registered";
import { ruling, type Subject } from "./by-rule";
import type { Beat, Event, Hour, Mood, SceneScript, Use, Work } from "./script";
import {
	copied,
	done,
	facedBy,
	goalOf,
	insideOf,
	shutIn,
	whereOf,
	type Standing,
} from "./standing";
import { carried, facing, routeOf, walked, type Step } from "./ways";

export type Span = { from: number; to: number };
/** How a thing lies when nobody has it: on the ground, on the water, so high up on something, or in another thing that lies so. */
export type Lying = {
	at: Spot;
	yaw: number;
	afloat: boolean;
	high?: number;
	in?: string;
	/** What it lies on goes down to the ground. */
	closed?: true;
	/** It is the wrong way round for whoever stands before it. */
	turned?: true;
	/** Its lid goes over until it is flat, for it would stand before those who watch. */
	flat?: true;
};
/** What somebody's body does. `has`: from when on the hands have the thing, or no longer have it; what is opened begins to open then. */
export type Move = Span &
	(
		| { act: "walk"; steps: Step[] }
		| {
				/** `reach`: they put their hands out to a thing, and start back as it opens before these are there. */
				act: "pickUp" | "putDown" | "open" | "reach";
				what: string;
				has: number;
				lies: Lying;
		  }
		| {
				act: "give" | "take";
				what: string;
				has: number;
				/** Whoever takes it from them or gives it to them; the two face each other. */
				with: string;
				/** The thing is the wrong way round for them. */
				turned?: true;
		  }
		/** `lies`: how the thing lies that it is done to, `on`, or that is worked where it stands; of whoever it is shown to, nothing more is said. */
		| { act: "use"; what: string; how: Use; on?: string; lies?: Lying }
		/** `rises`: when whoever has sat down begins to get up. */
		| { act: "startle"; how: "back" }
		| { act: "startle"; how: "down"; rises: number }
	);
export type PersonTrack = {
	at: Spot;
	yaw: number;
	moves: Move[];
	/** What they turn their eyes to, until the next. */
	looks: (Span & { at: string })[];
	/** How their face changes, until the next. */
	moods: (Span & { mood: Mood })[];
	/** When they nod to whom they listen to. */
	nods?: Span[];
};
/** Where a thing is from a time on. */
export type Stay = { from: number } & (
	| Lying
	| { steps: Step[] }
	| { by: string; turned?: true }
	/** In another, where nobody sees it. */
	| { shut: true }
);
/** One scene. All seconds are counted from the beginning of the work: so nothing jumps where one scene goes on from another. */
export type Timetable = Span &
	Hour & {
		/** Its id. */
		scene: string;
		stage: string;
		/** In the order they are written; those of one beat have the same `from`, but for a voice that waits for another, and for whoever is startled by what comes open. */
		events: (Span & { id: string; beat: string })[];
		/** Those who are in it, and nobody else. */
		people: ReadonlyMap<string, PersonTrack>;
		things: ReadonlyMap<string, Stay[]>;
		/** When each thing opens that does; what is open to begin with has done so. */
		opens: Map<string, Span>;
		/** Of what has two states and is not always in the first: from when to when it comes to be so much in the second. */
		turns: Map<string, (Span & { much: number })[]>;
		words: (Span & { who?: string; text: string })[];
		/** `of`: what is to be seen from near, if the shot is made up (./by-rule.ts). */
		shots: { from: number; shot: string; of?: Subject }[];
	};

/** Seconds that eyes take to turn, that a face takes to change, and that a pause lasts. */
const LOOK = 0.6;
const FEEL = 0.6;
const pauses = { short: 0.5, usual: 1.2, long: 2.5 };
/** Of the time from when hands are on a thing until they have left it again, the part in which it opens. */
const OPENING = 0.62;
/** Seconds between two voices of one beat. */
const BREATH = 0.35;
/**
 * Seconds that somebody starts back for; that they take to fall; and that they sit there at the least and at the most:
 * between these it is for as long as somebody is heard. They get up in this part of the time that a lift takes them.
 */
const START = 1.6;
const FALL = 0.8;
const SITS = [2.2, 9] as const;
const RISE = 0.62;
/** Seconds in which a thing opens by itself. */
const SPRINGS = 1.4;
/** Seconds that it takes to drink, to cut, to swing and to pour something, to press something and to draw a door. */
const USES = {
	drink: 4.4,
	cut: 5.6,
	swing: 2.8,
	pour: 5.8,
	"turn-on": 2.8,
	"turn-off": 2.8,
	open: 3.4,
	close: 3.4,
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
};
/** What is held up stays there for as long as somebody is heard, and so long at the least; then it comes down again. */
const HELD = 3.6;
export const LOWERS = 1.1;
/** Seconds that a scene is seen for in which nothing happens yet. */
const STILL = 1;
/** How many times as fast as usual. */
const walking = { slow: 0.7, usual: 1, fast: 1.25 };
const drifting = { slow: 0.6, usual: 1, fast: 1.5 };

/** Seconds that a text stays to be read: a letter of the Latin kind takes less than a Japanese one. */
export const reading = (text: string) =>
	0.6 + [...text].reduce((sum, c) => sum + (c < "\u0300" ? 0.06 : 0.14), 0);

export type Timing = {
	/** How each of the cast moves, by their id. */
	bodies: Readonly<Record<string, Body>>;
	/** Seconds that a text takes; as long as one reads it, if there is no voice to tell. */
	saying?: (text: string, who?: string) => number;
	/** The second of the work before which no voice is heard. All else begins at once: nothing stands and waits for it. */
	prelude?: number;
};

/**
 * Of each scene that can be shown, when all of it happens, one scene after the other: as far as it can be played, and
 * no further.
 */
export function timetables(
	{ work, scenes }: Judgement,
	{ stages }: Registered,
	timing: Timing,
): Timetable[] {
	const tables: Timetable[] = [];
	/** The scene right before, if that has been played to its end. */
	let last: Timetable | undefined;
	for (const [i, judged] of scenes.entries()) {
		const scene = work.scenes[i]!;
		const { opening, other, plays } = judged;
		if (!opening || other) {
			last = undefined;
			continue;
		}
		const stage = known(stages, scene.stage, "stage");
		const table = begun(scene, opening, work, stage, {
			from: tables.at(-1)?.to ?? 0,
			last: scene.begins === "as-left" ? last : undefined,
		});
		lay(table, scene, { opening, plays }, stage, timing, work.seed);
		tables.push(table);
		last = plays === scene.beats.length ? table : undefined;
	}
	return tables;
}

/** The scene of a second: at the very moment that one ends and another begins, the later. */
export const tableAt = (tables: readonly Timetable[], second: number) =>
	tables.findLast(({ from }) => from <= second) ?? tables[0];

/** Seconds after which a scene has been seen, and not only come to. */
const SEEN = 1;
/**
 * Where the scene after the one at a second begins, or the one before it (`by` -1): that is the scene's own beginning,
 * once it has been seen for a moment. Nothing, if there is nowhere to go.
 */
export function sceneFrom(
	tables: readonly { from: number }[],
	second: number,
	by: 1 | -1,
): number | undefined {
	const i = Math.max(
		0,
		tables.findLastIndex(({ from }) => from <= second),
	);
	const own = tables[i]?.from;
	if (by > 0 || own === undefined) return tables[i + 1]?.from;
	if (second > own + SEEN) return own;
	return tables[i - 1]?.from ?? (second > own ? own : undefined);
}

/** Puts all that happens in a scene into its table. */
function lay(
	table: Timetable,
	{ beats, seen }: SceneScript,
	{ opening, plays }: Required<Pick<Judged, "opening" | "plays">>,
	stage: StagePlan,
	{ bodies, saying = reading, prelude = 0 }: Timing,
	seed: number,
) {
	const now = copied(opening);
	const rule =
		seen === "by-rule" ? ruling(table, stage, { seed, look: LOOK }) : undefined;
	const { faces, lyingFor, used, given, after } = doing(table, stage, bodies);
	/** When whoever reaches for what comes open is turned to it. */
	const reaches = new Map<Event, number>();
	let { from } = table;
	for (const beat of beats.slice(0, plays)) from = laid(beat, from);
	if (from > table.from) table.to = from;

	/** Lays a beat down from a second on, and says when it is over. */
	function laid({ id: beat, events }: Beat, from: number): number {
		const before = copied(now);
		let end = from;
		const heard = voices(events, from);
		const quiet = Math.max(from, ...[...heard.values()].map(({ to }) => to));
		const spans: Span[] = [];
		for (const it of events)
			if (it.do === "comeOpen" && it.who !== undefined) {
				const { at } = whereOf(it.what, stage, before);
				reaches.set(it, faces(it.who, at, from, before));
			}
		/** When the first thing comes open that does so in this beat: that is what startles whoever is startled in it. */
		const springs = events.flatMap((it) =>
			it.do === "comeOpen" ? [springsAt(it, reaches.get(it) ?? from)] : [],
		);
		const startles = springs.length ? Math.min(...springs) : from;
		for (const event of events) {
			const since = event.do === "startle" ? startles : from;
			const span =
				event.do === "narrate" || event.do === "say"
					? heard.get(event)!
					: { from: since, to: since + happens(event, since, before, quiet) };
			table.events.push({ id: event.id, beat, ...span });
			spans.push(span);
			end = Math.max(end, span.to);
			done(event, stage, before, now);
		}
		rule?.({ events, spans, before, now, from, to: end });
		return end;
	}

	/** When a thing opens by itself: at once, or when the hands of whoever is about to open it are nearly on it. */
	function springsAt({ who }: { who?: string | undefined }, from: number) {
		if (who === undefined) return from;
		const { lifting, grasp } = known(bodies, who, "body");
		return from + lifting * grasp;
	}
	/** Has a thing open from one second to another, and what is in it be there from then on. */
	function opened(what: string, { from, to }: Span, before: Standing) {
		table.opens.set(what, { from, to });
		for (const [inner, stays] of table.things)
			if (shutIn(inner, before) === what)
				stays.push({ from, ...lying(stage, inner, before) });
	}

	/** When each voice of a beat is heard: one after the other, as they are written. */
	function voices(events: readonly Event[], from: number) {
		const all = new Map<Event, Span>();
		let next = Math.max(from, prelude);
		for (const event of events) {
			if (event.do !== "narrate" && event.do !== "say") continue;
			const { text } = event;
			const who = event.do === "say" ? event.who : undefined;
			const long = saying(text, who);
			if (!(long > 0 && long < 600))
				throw new RangeError(`"${text}" cannot take ${long} seconds`);
			const span = { from: next, to: next + long };
			all.set(event, span);
			table.words.push({ ...span, ...(who && { who }), text });
			next = span.to + BREATH;
		}
		return all;
	}

	/** Puts what happens into its track, and says how many seconds it takes. `quiet`: when no voice of the beat is heard any more. */
	function happens(
		event: Exclude<Event, { do: "narrate" | "say" }>,
		from: number,
		before: Standing,
		quiet: number,
	): number {
		switch (event.do) {
			case "wait":
				return pauses[event.long];
			case "shot":
				table.shots.push({ from, shot: event.shot });
				return 0;
			case "look":
				table.people
					.get(event.who)!
					.looks.push({ from, to: from + LOOK, at: event.at });
				return LOOK;
			case "walk": {
				const { who, pace = "usual" } = event;
				const track = table.people.get(who)!;
				const goal = goalOf(event, stage, before);
				const { line } = routeOf(stage, before.at.get(who)!, goal)!;
				const { at, spot } = stage.marks[goal]!;
				const yaw = lastYaw(track);
				const body = known(bodies, who, "body");
				const steps = walked(line, from, yaw, facing(at, spot, yaw), {
					...body,
					speed: body.speed * walking[pace],
				});
				const to = steps.at(-1)!.when;
				track.moves.push({ from, to, act: "walk", steps });
				return to - from;
			}
			case "drift": {
				const { what, along, pace = "usual" } = event;
				const { from: a, to: b, by = [], speed } = stage.streams[along]!;
				const line = [stage.marks[a]!.spot, ...by, stage.marks[b]!.spot];
				const there = after(event, before);
				const lies = lying(stage, what, there);
				const steps = carried(line, from, speed * drifting[pace], [
					lying(stage, what, before).yaw,
					lies.yaw,
				]);
				const { when } = steps.at(-1)!;
				table.things.get(what)!.push({ from, steps }, { from: when, ...lies });
				return when - from;
			}
			case "pickUp":
			case "putDown": {
				const { do: act, who, what } = event;
				const { lifting, grasp } = known(bodies, who, "body");
				const up = act === "pickUp";
				const now = after(event, before);
				const there = up ? before : now;
				const begins = faces(who, whereOf(what, stage, there).at, from, before);
				const has = begins + lifting * (up ? grasp : 1 - grasp);
				const to = begins + lifting;
				const lies = lying(stage, what, there);
				table.people.get(who)!.moves.push({
					from: begins,
					to,
					act,
					what,
					has,
					lies: seenBy(lies, up ? now.turned.has(what) : !!lies.turned),
				});
				table.things
					.get(what)!
					.push({ from: has, ...(up ? had(who, what, now) : lies) });
				return to - from;
			}
			case "open": {
				const { who, what } = event;
				const { lifting, grasp } = known(bodies, who, "body");
				const begins = faces(
					who,
					whereOf(what, stage, before).at,
					from,
					before,
				);
				const has = begins + lifting * grasp;
				const to = begins + lifting;
				const lies = lyingFor(who, what, before);
				table.people
					.get(who)!
					.moves.push({ from: begins, to, act: "open", what, has, lies });
				opened(what, { from: has, to: has + (to - has) * OPENING }, before);
				return to - from;
			}
			case "comeOpen": {
				const { who, what } = event;
				const begins = reaches.get(event) ?? from;
				const has = springsAt(event, begins);
				opened(what, { from: has, to: has + SPRINGS }, before);
				if (who === undefined) return SPRINGS;
				const to = has + START;
				const lies = lyingFor(who, what, before);
				table.people
					.get(who)!
					.moves.push({ from: begins, to, act: "reach", what, has, lies });
				return to - from;
			}
			case "startle": {
				const { who, how } = event;
				const { moves } = table.people.get(who)!;
				if (how === "back") {
					moves.push({ from, to: from + START, act: "startle", how });
					return START;
				}
				const [least, most] = SITS;
				const rises =
					from + FALL + Math.min(most, Math.max(least, quiet - from - FALL));
				const to = rises + RISE * known(bodies, who, "body").lifting;
				moves.push({ from, to, act: "startle", how, rises });
				return to - from;
			}
			case "give":
				return given(event, from, before) - from;
			case "use":
				return used(event, from, before, quiet) - from;
			case "feel":
				table.people
					.get(event.who)!
					.moods.push({ from, to: from + FEEL, mood: event.mood });
				return FEEL;
		}
	}
}

/** How two get on with a thing, or one with what lies there: they turn to it first, and it takes them its time. */
function doing(table: Timetable, stage: StagePlan, bodies: Timing["bodies"]) {
	return { faces, lyingFor, used, given, after };

	/** Has somebody turn on the spot from a second on, as they walk, and says when they have. */
	function turned(who: string, when: number, yaw: number, at: Spot) {
		const track = table.people.get(who)!;
		const body = known(bodies, who, "body");
		const steps = walked([at], when, lastYaw(track), yaw, body);
		const end = steps.at(-1)!.when;
		if (end > when)
			track.moves.push({ from: when, to: end, act: "walk", steps });
		return end;
	}

	/** Has somebody turn to a place from where they are, and says when they have: at once, if it lies right before them. */
	function faces(who: string, to: Spot, when: number, { at }: Standing) {
		const own = stage.marks[at.get(who)!]!.at;
		const yaw = lastYaw(table.people.get(who)!);
		return turned(who, when, facing(own, to, yaw), own);
	}
	/** How a thing lies for whoever goes for it: from across, what is the right way round is the wrong one. */
	function lyingFor(who: string, what: string, before: Standing): Lying {
		const now = after({ id: "", do: "pickUp", who, what }, before);
		return seenBy(lying(stage, what, before), now.turned.has(what));
	}

	/** Somebody does with a thing what it is there for. Whoever shows it turns to whom they show it to, and back. */
	function used(
		event: Extract<Event, { do: "use" }>,
		from: number,
		before: Standing,
		quiet: number,
	): number {
		const { who, what, how, on } = event;
		const track = table.people.get(who)!;
		const { at } = stage.marks[before.at.get(who)!]!;
		const yaw = lastYaw(track);
		const shows = how === "show";
		const other = shows && on !== undefined ? before.at.get(on) : undefined;
		const [x, , z] = stage.shots.wide.eye;
		const to = other === undefined ? ([x, z] as const) : stage.marks[other]!.at;
		/** What lies or stands there for it. */
		const there = shows ? undefined : WORKS[how] === undefined ? on : what;
		const begins = shows
			? turned(who, from, facing(at, to, yaw), at)
			: there === undefined
				? from
				: faces(who, whereOf(there, stage, before).at, from, before);
		const long =
			how === "show" || how === "call"
				? Math.max(HELD, quiet - begins + LOWERS)
				: USES[how];
		const ends = begins + long;
		track.moves.push({
			from: begins,
			to: ends,
			act: "use",
			what,
			how,
			...(on !== undefined && { on }),
			...(there !== undefined && { lies: lying(stage, there, before) }),
		});
		const turns = made(event, (it) => before.much.get(it) ?? 0);
		if (turns && how in TURNS) {
			const [a, b] = TURNS[how as keyof typeof TURNS];
			const span = { from: begins + a * long, to: begins + b * long };
			const own = table.turns.get(turns.what) ?? [];
			own.push({ ...span, much: turns.much });
			table.turns.set(turns.what, own);
		}
		return shows ? turned(who, ends, yaw, at) : ends;
	}

	/** Two turn to each other, one gives what the other takes, and both turn back. Says when that is over. */
	function given(
		event: Extract<Event, { do: "give" }>,
		from: number,
		before: Standing,
	): number {
		const { who, what, to } = event;
		const pair = (
			[
				[who, to, "give"],
				[to, who, "take"],
			] as const
		).map(([one, other, act]) => {
			const track = table.people.get(one)!;
			const [own, there] = [one, other].map(
				(it) => stage.marks[before.at.get(it)!]!.at,
			) as [Spot, Spot];
			const body = known(bodies, one, "body");
			const yaw = lastYaw(track);
			const faces = turned(one, from, facing(own, there, yaw), own);
			return { track, act, one, other, own, body, yaw, faces };
		});
		const begins = Math.max(...pair.map(({ faces }) => faces));
		const ends = begins + Math.max(...pair.map(({ body }) => body.handing));
		const has = (begins + ends) / 2;
		table.things.get(what)!.push({
			from: has,
			...had(to, what, after(event, before)),
		});
		return Math.max(
			...pair.map(({ track, act, one, other, own, yaw }) => {
				// (Face to face, it is round the right way for one of them alone.)
				const wrong = before.turned.has(what) === (act === "give");
				track.moves.push({
					from: begins,
					to: ends,
					act,
					what,
					has,
					with: other,
					...(wrong && { turned: true }),
				});
				return turned(one, ends, yaw, own);
			}),
		);
	}

	/** How things stand when nothing but this has been done. */
	function after(event: Event, before: Standing) {
		const now = copied(before);
		done(event, stage, before, now);
		return now;
	}
}
/** Whether whoever stands there and looks at what lies here has those who watch before them. */
function facesUs(at: Spot, spot: Spot, { shots: { wide } }: StagePlan) {
	const [x, , z] = wide.eye;
	const [ahead, aside] = [spot[0] - at[0], spot[1] - at[1]];
	return ahead * (x - spot[0]) + aside * (z - spot[1]) > 0;
}
/** The same for somebody for whom it is the wrong way round, or is not. */
function seenBy(lies: Lying, wrong: boolean): Lying {
	const { turned: _, ...own } = lies;
	return { ...own, ...(wrong && { turned: true }) };
}
/** How a thing lies as things stand: turned to whoever has put it down, so that it need not turn in their hands. */
function lying(stage: StagePlan, what: string, now: Standing): Lying {
	const { at: spot, afloat = false, high, closed } = whereOf(what, stage, now);
	const fixture = stage.fixtures?.[what];
	const { at } = stage.marks[facedBy(what, stage, now)]!;
	const turned = now.turned.has(what);
	const flat = now.seenInto.has(what) && facesUs(at, spot, stage);
	const box = insideOf(what, now);
	return {
		at: spot,
		yaw: fixture?.yaw ?? facing(at, spot, 0) + (turned ? Math.PI : 0),
		afloat,
		...(high !== undefined && { high }),
		...(closed && { closed }),
		...(box !== undefined && { in: box }),
		...(turned && { turned }),
		...(flat && { flat }),
	};
}
/** That somebody has a thing in their hands. */
const had = (by: string, what: string, { turned }: Standing) => ({
	by,
	...(turned.has(what) && { turned: true as const }),
});

/** All as a scene begins, in which nothing has happened yet. `last` is the one it goes on from, if it does. */
function begun(
	{ id, stage: name, time, weather }: SceneScript,
	opening: Standing,
	{ cast, props }: Work,
	stage: StagePlan,
	{ from, last }: { from: number; last: Timetable | undefined },
): Timetable {
	const { at: marks, holds, looks, moods, opened, much } = opening;
	const here = (all: readonly { id: string }[]) =>
		all.map(({ id }) => id).filter((id) => marks.has(id));
	const track = (who: string): PersonTrack => {
		const { at, spot } = stage.marks[marks.get(who)!]!;
		// (What by rule they looked at last is not written anywhere else.)
		const seen = last?.people.get(who)?.looks.at(-1)?.at ?? looks.get(who);
		const mood = moods.get(who);
		const before = last?.people.get(who);
		return {
			at,
			yaw: before ? lastYaw(before) : facing(at, spot, 0),
			moves: [],
			// (Their eyes are there already.)
			looks:
				seen === undefined ? [] : [{ from: from - LOOK, to: from, at: seen }],
			moods: mood === undefined ? [] : [{ from: from - FEEL, to: from, mood }],
		};
	};
	const by = new Map([...holds].map(([who, what]) => [what, who]));
	return {
		scene: id,
		stage: name,
		time,
		weather: weather ?? last?.weather ?? "clear",
		from,
		to: from + STILL,
		events: [],
		people: new Map(here(cast).map((who) => [who, track(who)])),
		things: new Map(
			[...here(props), ...Object.keys(stage.fixtures ?? {})].map(
				(what): [string, Stay[]] => {
					const holder = by.get(what);
					if (holder) return [what, [{ from, ...had(holder, what, opening) }]];
					if (shutIn(what, opening) !== undefined)
						return [what, [{ from, shut: true }]];
					return [what, [{ from, ...lying(stage, what, opening) }]];
				},
			),
		),
		opens: new Map([...opened].map((what) => [what, { from, to: from }])),
		turns: new Map(
			[...much].map(([what, much]) => [what, [{ from, to: from, much }]]),
		),
		words: [],
		shots: [{ from, shot: stage.opening }],
	};
}
/** How somebody is turned when all they have been given to do is over. */
function lastYaw({ yaw, moves }: PersonTrack) {
	const walk = moves.findLast((move) => move.act === "walk");
	return walk?.act === "walk" ? walk.steps.at(-1)!.yaw : yaw;
}

/**
 * Where nobody is heard for longer than `longest` seconds, whatever is done meanwhile, and the beats that go on then.
 * A pause that is written is meant, and no silence.
 */
export function silences(
	tables: readonly Timetable[],
	{ scenes }: Work,
	longest = 5,
): (Span & { beats: string[] })[] {
	const waits = new Set(
		scenes.flatMap(({ beats }) =>
			beats.flatMap(({ events }) =>
				events.flatMap((it) => (it.do === "wait" ? [it.id] : [])),
			),
		),
	);
	const events = tables.flatMap((table) => table.events);
	const heard = tables.map((table) => ({
		...table,
		people: new Map(),
		words: [
			...table.words,
			...table.events
				.filter(({ id }) => waits.has(id))
				.map((it) => ({ ...it, text: "" })),
		],
	}));
	return lulls(heard, longest).map(({ from, to }) => ({
		from,
		to,
		beats: [
			...new Set(
				events.flatMap((it) =>
					it.from < to - 0.01 && from + 0.01 < it.to ? [it.beat] : [],
				),
			),
		],
	}));
}

/** Where for longer than `longest` seconds nobody says anything, walks or lifts: a work may stand it, but seldom should. */
export function lulls(tables: readonly Timetable[], longest = 5): Span[] {
	const busy = tables
		.flatMap(({ words, people }) => [
			...words,
			...[...people.values()].flatMap(({ moves }) => moves),
		])
		.map(({ from, to }) => ({ from, to }))
		.toSorted((a, b) => a.from - b.from);
	const end = tables.at(-1)?.to ?? 0;
	const out: Span[] = [];
	let from = 0;
	for (const span of [...busy, { from: end, to: end }]) {
		if (span.from - from > longest) out.push({ from, to: span.from });
		from = Math.max(from, span.to);
	}
	return out;
}
