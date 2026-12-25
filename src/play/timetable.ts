/**
 * When everything of a work happens. All that adds up, from event to event and from scene to scene, is added up here
 * and once: what there is to see at a time (./scene.ts) is then read off, whichever time it is and whatever was asked
 * for before.
 */
import type { Judged, Judgement } from "./check";
import { made, wearerOf, WORKS } from "./deeds";
import { type Cast, casting, spent, struckAt } from "./casting";
import { choreLies, choreLong, chores } from "./chores";
import { dresser } from "./dressing";
import { withOwn } from "./own-stages";
import {
	known,
	type Body,
	type Registered,
	type Spot,
	type StagePlan,
} from "./registered";
import { ruling, type Subject } from "./by-rule";
import { striking, type Struck } from "./blows";
import { type Gesture, lasting } from "./gestures";
import { mannering, type Manners, onward } from "./manners";
import { pairing, type Pairing } from "./pairs";
import { linesOf, passed } from "./passing";
import type {
	Beat,
	Event,
	Hour,
	Lies,
	Mood,
	SceneScript,
	Starts,
	Use,
	Work,
} from "./script";
import { aheadOf, seatOf, type Sits, sittable, sitter, sitting } from "./seats";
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
import { falling, FLAT, START, type Was } from "./falling";
import { GETS, pockets } from "./pocketing";
import { FOR_NOW, HELD, isHeldUp, LOWERS, TOWARD, TURNS, USES } from "./uses";
import { carried, facing, type Goes, paced, type Step, walked } from "./ways";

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
	/** It is a table itself: what is done on it is done so high up. */
	top?: number;
	/** It is the wrong way round for whoever stands before it. */
	turned?: true;
	/** Its lid goes over until it is flat, for it would stand before those who watch. */
	flat?: true;
	/** How long it has been going over backwards, with whoever sat on it, 0 to 1: at 1 it lies there. */
	over?: number;
};
/** What somebody's body does. `has`: from when on the hands have the thing, or no longer have it; what is opened begins to open then. */
export type Move = Span &
	(
		| { act: "walk"; steps: Step[]; how?: Goes }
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
				/** Metres of the stage by which the two have it before them there, if one of them sits. */
				before?: Spot;
		  }
		/** `lies`: how the thing lies that it is done to, `on`, or that is worked where it stands; of whoever it is shown to, nothing more is said. */
		| {
				act: "use";
				what: string;
				how: Use;
				/** Of what is done to a thing that another has on: whoever that is. */
				on?: string;
				lies?: Lying;
				blow?: Struck;
		  }
		/** `has`: when what is put on or taken off goes from their hands to where it is worn, or back. */
		| {
				act: "use";
				what: string;
				how: Use;
				on?: string;
				lies?: never;
				blow?: never;
				has: number;
		  }
		/** Another, `by`, puts something on them, or lowers or lifts what they have on. */
		| { act: "dressed"; what: string; how: Use; by: string }
		| { act: "dressed"; what: string; how: Use; by: string; has: number }
		/** A spell gathers before their hand and leaves it. */
		| ({ act: "cast" } & Pick<Cast, "how" | "on" | "leaves">)
		| { act: "gesture"; how: Gesture; at?: string; blow?: Struck }
		/** `leads`: it was written of them, and not of the other. */
		| { act: "together"; how: Pairing; with: string; leads?: true }
		| { act: "startle"; how: Starts | "totter" }
		/** `rises`: when whoever has staggered back begins to come to where they stood; or whoever has sat down, to get up. */
		| { act: "startle"; how: "stagger"; rises: number }
		/** `at`: where they come to sit on the ground who have slid off what they sat on. */
		| {
				act: "startle";
				how: "down" | "slip";
				rises: number;
				at?: Spot;
				was?: Was;
		  }
		/** Until they get up, they stay on the ground: if nothing comes after it, for good. */
		// (`was`: where they stood who lay down by themselves; that is where their feet come to be.)
		| { act: "startle"; how: Lies; was?: Was }
		/** They get up there, turned so. */
		| { act: "rise"; how: Lies; at: Spot; yaw: number; was: Was }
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
	sits?: Sits[];
	/** From when on they are a thing, and not to be seen. */
	until?: number;
	/** What they do of themselves, where a scene leaves it to be made up. */
	manners?: Manners;
};
/** Where a thing is from a time on. */
export type Stay = { from: number } & (
	| Lying
	/** It is drawn up to there from where it was, until then. */
	| (Lying & { was: Spot; until: number })
	/** It goes over backwards with whoever sits on it, until then. */
	| (Lying & { topples: number })
	| { steps: Step[] }
	| { by: string; turned?: true }
	/** Somebody has it on: since long ago, if it does not settle first. */
	| { worn: string; settles?: true }
	/** In another, where nobody sees it; or it is not there yet. */
	| { shut: true }
);
/** One scene. All seconds are counted from the beginning of the work: so nothing jumps where one scene goes on from another. */
export type Timetable = Span &
	Hour & {
		/** Its id. */
		scene: string;
		stage: string;
		/** In the order they are written; those of one beat have the same `from`, but for a voice that waits for another, and for whoever is startled by what comes open or strikes them. */
		events: (Span & { id: string; beat: string })[];
		/** Those who are in it, and nobody else. */
		people: ReadonlyMap<string, PersonTrack>;
		things: Map<string, Stay[]>;
		/** When each thing opens that does; what is open to begin with has done so. */
		opens: Map<string, Span>;
		/** Of what has two states and is not always in the first: from when to when it comes to be so much in the second. */
		turns: Map<string, (Span & { much: number })[]>;
		casts: Cast[];
		/** What is said, by the event that says it. */
		words: (Span & { event: string; who?: string; text: string })[];
		/** `of`: what is to be seen from near, if the shot is made up (./by-rule.ts). */
		shots: { from: number; shot: string; of?: Subject }[];
	};

/** Seconds that eyes take to turn, that a face takes to change, and that a pause lasts. */
const LOOK = 0.6;
const FEEL = 0.6;
const pauses = { short: 0.5, usual: 1.2, long: 2.5 };
/** Of the time from when hands are on a thing until they have left it again, the part in which it opens. */
const OPENING = 0.62;
/** Seconds after somebody has set out in which they begin to do something else on the way. */
const SETS_OFF = 0.35;
/** Seconds between two voices of one beat. */
const BREATH = 0.35;
/** Seconds in which a thing opens by itself. */
const SPRINGS = 1.4;
/** Seconds that a scene is seen for in which nothing happens yet. */
const STILL = 1;
/** How many times as fast as usual. */
const drifting = { slow: 0.6, usual: 1, fast: 1.5 };

/** Seconds that a text stays to be read: a letter of the Latin kind takes less than a Japanese one. */
export const reading = (text: string) =>
	0.6 + [...text].reduce((sum, c) => sum + (c < "\u0300" ? 0.06 : 0.14), 0);

export type Timing = {
	/** How each of the cast moves, by their id. */
	bodies: Readonly<Record<string, Body>>;
	/** Seconds that a text takes, which an event says; as long as one reads it, if there is no voice to tell. */
	saying?: (text: string, who?: string, event?: string) => number;
	/** The second of the work before which no voice is heard, unless the work says it. All else begins at once: nothing stands and waits for it. */
	prelude?: number;
};

/**
 * Of each scene that can be shown, when all of it happens, one scene after the other: as far as it can be played, and
 * no further.
 */
export function timetables(
	{ work, scenes }: Judgement,
	registered: Registered,
	timing: Timing,
): Timetable[] {
	const { stages, props, spells } = withOwn(work, registered);
	const tables: Timetable[] = [];
	const prelude = work.sound?.prelude ?? timing.prelude ?? 0;
	const perchOf = sittable(work, props);
	/** How much slower one walks with a thing. */
	const slowed = (what?: string) =>
		props[work.props.find(({ id }) => id === what)?.prop ?? ""]?.slows ?? 1;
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
		const by = { ...timing, prelude, spells, perchOf, slowed };
		lay(table, scene, { opening, plays }, stage, by, work.seed);
		tables.push(table);
		last = plays === scene.beats.length ? table : undefined;
	}
	return tables;
}

/** Has a thing be there from a second on, and whoever it is made of no longer: all who look at them, or at what they have on, look at it. */
function becomes(
	table: Timetable,
	stage: StagePlan,
	{ who, what, from }: { who: string; what: string; from: number },
	now: Standing,
) {
	table.people.get(who)!.until = from;
	table.things.set(what, [
		{ from: table.from, shut: true },
		{ from, ...lying(stage, what, now) },
	]);
	for (const { looks } of table.people.values()) {
		const last = looks.at(-1);
		if (!last || (last.at !== who && now.wears.get(last.at) !== who)) continue;
		const since = Math.max(from, last.to);
		looks.push({ from: since, to: since + LOOK, at: what });
	}
}

/** Puts all that happens in a scene into its table. */
function lay(
	table: Timetable,
	{ beats, seen }: SceneScript,
	{ opening, plays }: Required<Pick<Judged, "opening" | "plays">>,
	stage: StagePlan,
	{
		bodies,
		saying = reading,
		prelude = 0,
		spells,
		perchOf,
		slowed,
	}: Timing &
		Pick<Registered, "spells"> & {
			perchOf: ReturnType<typeof sittable>;
			slowed(what?: string): number;
		},
	seed: number,
) {
	const now = copied(opening);
	const rule =
		seen === "by-rule" ? ruling(table, stage, { seed, look: LOOK }) : undefined;
	const manner =
		seen === "by-rule" ? mannering(table, { seed, bodies }) : undefined;
	const { turned, faces, lyingFor, used, dressing, given, paired, after } =
		doing(table, stage, bodies);
	const { sits, rises } = sitter(table, turned);
	const bodyOf = (who: string) => known(bodies, who, "body");
	const { falls, getsUp } = falling(table, stage, { turned, lastYaw, bodyOf });
	/** How those walk who may have to go by somebody. */
	const asides = new Map<Event, Step[]>();
	/** When whoever reaches for what comes open is turned to it. */
	const reaches = new Map<Event, number>();
	let { from } = table;
	for (const beat of beats.slice(0, plays)) from = laid(beat, from);
	if (from > table.from) table.to = Math.max(from, spent(table));

	/** Lays a beat down from a second on, and says when it is over. */
	function laid({ id: beat, events }: Beat, from: number): number {
		const before = copied(now);
		const heard = voices(events, from);
		const quiet = Math.max(from, ...[...heard.values()].map(({ to }) => to));
		const all = new Map<Event, Span>();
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
		const by = { table, stage, spells, from, before, seed, faces };
		const { ends, changed, strikes } = casting(events, by);
		const blows = striking(events, { ...by, bodyOf, lastYaw });
		const lines = linesOf(events, stage, before);
		const walks = new Set(
			events.flatMap((it) => (it.do === "walk" ? [it.who] : [])),
		);
		/** What goes along with a walk is laid down when that is. */
		const late = (it: Event) =>
			it.do === "walk" && it.beside !== undefined
				? 1
				: it.do === "gesture" && walks.has(it.who)
					? 2
					: 0;
		for (const event of events.toSorted((a, b) => late(a) - late(b))) {
			const since =
				strikes(event) ??
				blows.hits(event) ??
				blows.keepsOff(event) ??
				(event.do === "startle" ? startles : from);
			const span =
				event.do === "narrate" || event.do === "say"
					? heard.get(event)!
					: event.do === "cast" || blows.ends.has(event)
						? { from, to: (ends.get(event) ?? blows.ends.get(event))! }
						: {
								from: since,
								to: since + happens(event, since, before, quiet, lines),
							};
			all.set(event, span);
			done(event, stage, before, now);
		}
		const spans = events.map((it) => all.get(it)!);
		passed(events, asides, spans, table.people);
		for (const [i, { id }] of events.entries())
			table.events.push({ id, beat, ...spans[i]! });
		const end = Math.max(from, ...spans.map(({ to }) => to));
		rule?.({ events, spans, before, now, from, to: end });
		manner?.({ before, now, from, to: end });
		for (const it of changed) becomes(table, stage, it, now);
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
			const long = saying(text, who, event.id);
			if (!(long > 0 && long < 600))
				throw new RangeError(`"${text}" cannot take ${long} seconds`);
			next += event.voice?.after ?? 0;
			const span = { from: next, to: next + long };
			all.set(event, span);
			table.words.push({ ...span, event: event.id, ...(who && { who }), text });
			next = span.to + BREATH;
		}
		return all;
	}

	/** Puts what happens into its track, and says how many seconds it takes. `quiet`: when no voice of the beat is heard any more. */
	function happens(
		event: Exclude<Event, { do: "narrate" | "say" | "cast" }>,
		from: number,
		before: Standing,
		quiet: number,
		lines: ReturnType<typeof linesOf>,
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
				const { who, pace } = event;
				const how = pace === "run" || pace === "crouch" ? pace : undefined;
				const track = table.people.get(who)!;
				const goal = goalOf(event, stage, before);
				const { at, spot } = stage.marks[goal]!;
				const yaw = lastYaw(track);
				const body = paced(known(bodies, who, "body"), pace);
				const begins = rises(who, from);
				const speedOf = ({ who, pace }: typeof event) =>
					paced(known(bodies, who, "body"), pace).speed *
					slowed(before.holds.get(who));
				const { line, aside, mate } = lines.get(event)!;
				// (Two side by side go as fast as the slower of them, and are there at once.)
				let speed = Math.min(...[event, mate ?? event].map(speedOf));
				const goes = (line: readonly Spot[]) =>
					walked(line, begins, yaw, facing(at, spot, yaw), { ...body, speed });
				const first =
					mate && event.beside !== undefined
						? table.people.get(mate.who)!.moves.at(-1)
						: undefined;
				for (let i = 0; first && i < 5; i++) {
					const part =
						(goes(line).at(-1)!.when - begins) / (first.to - begins);
					speed *= Math.min(1.25, Math.max(0.8, part));
				}
				const steps = goes(line);
				if (aside) asides.set(event, goes(aside));
				const to = steps.at(-1)!.when;
				const move = { from: begins, to, act: "walk", steps } as const;
				track.moves.push({ ...move, ...(how && { how }) });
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
			case "startle":
				return falls(event, from, before, quiet) - from;
			case "sit": {
				const seat = seatOf(event.on, stage, before, perchOf)!;
				const { at } = stage.marks[seat.by[0]!]!;
				return sits(event.who, seat, from, at) - from;
			}
			case "stand":
				return (
					(before.down.has(event.who)
						? getsUp(event.who, from, before)
						: rises(event.who, from)) - from
				);
			case "gesture": {
				const { who, how, to } = event;
				const goes = [...lines.keys()].some(
					(it) => it.do === "walk" && it.who === who,
				);
				const { moves } = table.people.get(who)!;
				const begins = goes
					? moves.at(-1)!.from + SETS_OFF
					: to === undefined
						? from
						: faces(who, struckAt(to, stage, before), from, before);
				const ends = begins + lasting(how, quiet - begins);
				table.people.get(who)!.moves.push({
					from: begins,
					to: ends,
					act: "gesture",
					how,
					...(to !== undefined && { at: to }),
				});
				return ends - from;
			}
			case "give":
				return given(event, from, before) - from;
			case "together":
				return paired(event, from, before, quiet) - from;
			case "use":
				return (
					(wearerOf(event, before.wears) === undefined
						? used(event, from, before, quiet)
						: dressing(event, from, before)) - from
				);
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
	const { faced, dressing } = dresser(table, stage, { turned, lastYaw });
	const bodyOf = (who: string) => known(bodies, who, "body");
	const paired = pairing(table, stage, { faced, bodyOf, lastYaw });
	return { turned, faces, lyingFor, used, dressing, given, paired, after };

	/** Has somebody turn on the spot from a second on, as they walk, and says when they have. */
	function turned(who: string, when: number, yaw: number, at: Spot) {
		const track = table.people.get(who)!;
		// (Whoever sits turns no more than their head and their breast.)
		if (sitting(track)) return when;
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
		const { who, what, how } = event;
		const top = before.bears.get(event.on!);
		// (On a table they do it before them, beside what lies there: as if nothing had been said of it.)
		const clears = top && (how === "wipe" || how === "write");
		const on = clears ? undefined : event.on;
		const track = table.people.get(who)!;
		if (how === "drive") {
			// (From then on, whatever else they do, until they get up.)
			track.sits!.at(-1)!.drives ??= from;
			return Math.max(quiet, from + USES.drive);
		}
		if (pockets(how)) {
			const to = from + USES[how];
			const has = from + GETS[how] * USES[how];
			track.moves.push({ from, to, act: "use", what, how, has });
			table.things
				.get(what)!
				.push(
					how === "take-out"
						? { from: has, by: who }
						: { from: has, shut: true },
				);
			return to;
		}
		const { at } = stage.marks[before.at.get(who)!]!;
		const yaw = lastYaw(track);
		const shows = TOWARD.has(how);
		const other = shows && on !== undefined ? before.at.get(on) : undefined;
		const [x, , z] = stage.shots.wide.eye;
		const to = other === undefined ? ([x, z] as const) : stage.marks[other]!.at;
		/** What lies or stands there for it. */
		const there = shows
			? undefined
			: WORKS[how] !== undefined || before.holds.get(who) !== what
				? what
				: on;
		const lies: Lying | undefined =
			there !== undefined
				? {
						...lying(stage, there, before),
						...(top && { top: top.high }),
						...(top?.closed && { closed: top.closed }),
					}
				: choreLies(event, before, stage, (down) =>
						lying(stage, what, after(down, before)),
					);
		// (With nobody there it is shown to the house, and aimed ahead.)
		const stays = other === undefined && how !== "show";
		const begins = shows
			? stays
				? from
				: turned(who, from, facing(at, to, yaw), at)
			: !lies
				? from
				: faces(who, lies.at, from, before);
		const long = isHeldUp(how)
			? Math.max(HELD, quiet - begins + LOWERS)
			: chores(how)
				? choreLong(how, lies)
				: USES[how];
		const ends = begins + long;
		track.moves.push({
			from: begins,
			to: ends,
			act: "use",
			what,
			how,
			...(on !== undefined && { on }),
			...(lies && { lies }),
		});
		const turns = made(event, (it) => before.much.get(it) ?? 0);
		if (turns && how in TURNS) {
			const [a, b] = TURNS[how as keyof typeof TURNS];
			const span = { from: begins + a * long, to: begins + b * long };
			const own = table.turns.get(turns.what) ?? [];
			own.push({ ...span, much: turns.much });
			table.turns.set(turns.what, own);
		}
		return FOR_NOW.has(how) ? turned(who, ends, yaw, at) : ends;
	}

	/** Two turn to each other, one gives what the other takes, and both turn back. Says when that is over. */
	function given(
		event: Extract<Event, { do: "give" }>,
		from: number,
		before: Standing,
	): number {
		const { who, what, to } = event;
		const { begins, back } = faced([who, to], from, before);
		const ends =
			begins +
			Math.max(...[who, to].map((it) => known(bodies, it, "body").handing));
		const has = (begins + ends) / 2;
		const ahead = aheadOf([who, to].map((it) => table.people.get(it)!));
		table.things.get(what)!.push({
			from: has,
			...had(to, what, after(event, before)),
		});
		for (const [one, other, act] of [
			[who, to, "give"],
			[to, who, "take"],
		] as const) {
			// (Face to face, it is round the right way for one of them alone.)
			const wrong = before.turned.has(what) === (act === "give");
			table.people.get(one)!.moves.push({
				from: begins,
				to: ends,
				act,
				what,
				has,
				with: other,
				...(wrong && { turned: true }),
				...(ahead && { before: ahead }),
			});
		}
		return back(ends);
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
		...(now.toppled.has(what) && { over: 1 }),
	};
}
/** That somebody has a thing in their hands. */
const had = (by: string, what: string, { turned }: Standing) => ({
	by,
	...(turned.has(what) && { turned: true as const }),
});

/** All as a scene begins, in which nothing has happened yet. `last` is the one it goes on from, if it does. */
function begun(
	{ id, stage: name, time, weather, seen: made }: SceneScript,
	opening: Standing,
	{ cast, props }: Work,
	stage: StagePlan,
	{ from, last }: { from: number; last: Timetable | undefined },
): Timetable {
	const { at: marks, holds, wears, down, looks, moods, opened, much } = opening;
	const { keeps } = opening;
	const here = (all: readonly { id: string }[]) =>
		all.map(({ id }) => id).filter((id) => marks.has(id));
	const track = (who: string): PersonTrack => {
		const { at, spot } = stage.marks[marks.get(who)!]!;
		// (What by rule they looked at last is not written anywhere else.)
		const seen = last?.people.get(who)?.looks.at(-1)?.at ?? looks.get(who);
		const mood = moods.get(who);
		const before = last?.people.get(who);
		const felt = before?.moods.at(-1);
		const slept =
			down.get(who) === "asleep"
				? before?.moves.findLast(({ act }) => act === "startle")
				: undefined;
		const manners = before && onward(before, from, made === "by-rule");
		const sits = before && sitting(before);
		return {
			...(manners && { manners }),
			...(sits && { sits: [sits] }),
			// (Whoever sleeps does so a step behind their mark.)
			at: slept ? lastAt(before!) : at,
			yaw: before ? lastYaw(before) : facing(at, spot, 0),
			// (Whoever lies there has fallen long ago.)
			moves: slept
				? [slept]
				: down.has(who)
					? [
							{
								from: from - FLAT,
								to: from,
								act: "startle",
								how: down.get(who)!,
							},
						]
					: [],
			// (Their eyes are there already.)
			looks:
				seen === undefined ? [] : [{ from: from - LOOK, to: from, at: seen }],
			// (Whoever goes on laughing from the scene before does not begin again.)
			moods:
				mood === undefined
					? []
					: [
							felt?.mood === mood
								? felt
								: { from: from - FEEL, to: from, mood },
						],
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
					const drawn = last?.things.get(what)?.at(-1);
					// (What somebody sits on stays as far drawn up as they have it.)
					if (
						drawn &&
						"at" in drawn &&
						[...opening.sits.values()].includes(what)
					)
						return [
							what,
							[{ from, ...lying(stage, what, opening), at: drawn.at }],
						];
					const worn = wears.get(what);
					if (worn !== undefined) return [what, [{ from, worn }]];
					if (keeps.has(what) || shutIn(what, opening) !== undefined)
						return [what, [{ from, shut: true }]];
					return [what, [{ from, ...lying(stage, what, opening) }]];
				},
			),
		),
		opens: new Map([...opened].map((what) => [what, { from, to: from }])),
		turns: new Map(
			[...much].map(([what, much]) => [what, [{ from, to: from, much }]]),
		),
		casts: [],
		words: [],
		shots: [{ from, shot: stage.opening }],
	};
}
/** Where somebody is when all they have been given to do is over. */
function lastAt({ at, moves }: PersonTrack) {
	const walk = moves.findLast((move) => move.act === "walk");
	return walk?.act === "walk" ? walk.steps.at(-1)!.at : at;
}
/** How somebody is turned when all they have been given to do is over. */
function lastYaw({ yaw, moves }: PersonTrack) {
	const walk = moves.findLast((move) => move.act === "walk");
	return walk?.act === "walk" ? walk.steps.at(-1)!.yaw : yaw;
}
