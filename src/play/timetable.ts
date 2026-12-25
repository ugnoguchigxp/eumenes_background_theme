/**
 * When everything of a work happens. All that adds up, from event to event and from scene to scene, is added up here
 * and once: what there is to see at a time (./scene.ts) is then read off, whichever time it is and whatever was asked
 * for before.
 */
import {
	copied,
	done,
	goalOf,
	type Judged,
	type Judgement,
	type Standing,
} from "./check";
import {
	known,
	type Body,
	type Registered,
	type Spot,
	type StagePlan,
} from "./registered";
import type { Beat, Event, SceneScript, Time, Work } from "./script";
import { carried, facing, routeOf, walked, type Step } from "./ways";

type Span = { from: number; to: number };
/** How a thing lies when nobody has it: on the ground, or on the water. */
export type Lying = { at: Spot; yaw: number; afloat: boolean };
/** What somebody's body does. `has`: from when on the hands have the thing, or no longer have it. */
export type Move = Span &
	(
		| { act: "walk"; steps: Step[] }
		| { act: "pickUp" | "putDown"; what: string; has: number; lies: Lying }
	);
export type PersonTrack = {
	at: Spot;
	yaw: number;
	moves: Move[];
	/** What they turn their eyes to, until the next. */
	looks: (Span & { at: string })[];
};
/** Where a thing is from a time on. */
export type Stay = { from: number } & (
	Lying | { steps: Step[] } | { by: string }
);
/** One scene. All seconds are counted from the beginning of the work: so nothing jumps where one scene goes on from another. */
export type Timetable = Span & {
	/** Its id. */
	scene: string;
	stage: string;
	time: Time;
	/** In the order they are written; those of one beat have the same `from`. */
	events: (Span & { id: string; beat: string })[];
	/** Those who are in it, and nobody else. */
	people: ReadonlyMap<string, PersonTrack>;
	things: ReadonlyMap<string, Stay[]>;
	words: (Span & { who?: string; text: string })[];
	shots: { from: number; shot: string }[];
};

/** Seconds that eyes take to turn, and that a pause lasts. */
const LOOK = 0.6;
const pauses = { short: 0.5, usual: 1.2, long: 2.5 };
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
		lay(table, scene, { opening, plays }, stage, timing);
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
	{ beats }: SceneScript,
	{ opening, plays }: Required<Pick<Judged, "opening" | "plays">>,
	stage: StagePlan,
	{ bodies, saying = reading }: Timing,
) {
	const now = copied(opening);
	let { from } = table;
	for (const beat of beats.slice(0, plays)) from = laid(beat, from);
	if (from > table.from) table.to = from;

	/** Lays a beat down from a second on, and says when it is over. */
	function laid({ id: beat, events }: Beat, from: number): number {
		const before = copied(now);
		let end = from;
		for (const event of events) {
			const to = from + happens(event, from, before);
			table.events.push({ id: event.id, beat, from, to });
			end = Math.max(end, to);
			done(event, stage, before, now);
		}
		return end;
	}

	/** Puts what happens into its track, and says how many seconds it takes. */
	function happens(event: Event, from: number, before: Standing): number {
		switch (event.do) {
			case "narrate":
			case "say": {
				const who = event.do === "say" ? event.who : undefined;
				const long = saying(event.text, who);
				if (!(long > 0 && long < 600))
					throw new RangeError(`"${event.text}" cannot take ${long} seconds`);
				table.words.push({
					from,
					to: from + long,
					...(who && { who }),
					text: event.text,
				});
				return long;
			}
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
				const goal = goalOf(event.to, stage, before);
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
				const steps = carried(line, from, speed * drifting[pace], [
					lying(stage, a).yaw,
					lying(stage, b).yaw,
				]);
				const { when } = steps.at(-1)!;
				table.things
					.get(what)!
					.push({ from, steps }, { from: when, ...lying(stage, b) });
				return when - from;
			}
			case "pickUp":
			case "putDown": {
				const { do: act, who, what } = event;
				const { lifting, grasp } = known(bodies, who, "body");
				const up = act === "pickUp";
				const has = from + lifting * (up ? grasp : 1 - grasp);
				const track = table.people.get(who)!;
				const stays = table.things.get(what)!;
				const lies = up
					? lieOf(stays.at(-1)!)
					: lying(stage, before.at.get(who)!);
				track.moves.push({ from, to: from + lifting, act, what, has, lies });
				stays.push({ from: has, ...(up ? { by: who } : lies) });
				return lifting;
			}
		}
	}
}

/** How what is laid down at a mark lies: turned to whoever stands there, so that it need not turn in their hands. */
const lying = ({ marks }: StagePlan, mark: string): Lying => {
	const { at, spot, afloat = false } = marks[mark]!;
	return { at: spot, yaw: facing(at, spot, 0), afloat };
};
/** How a thing lies that is to be picked up: the check has seen to it that nobody has it, and that it has come to rest. */
function lieOf(stay: Stay): Lying {
	if (!("at" in stay)) throw new RangeError("what is picked up does not lie");
	const { at, yaw, afloat } = stay;
	return { at, yaw, afloat };
}

/** All as a scene begins, in which nothing has happened yet. `last` is the one it goes on from, if it does. */
function begun(
	{ id, stage: name, time }: SceneScript,
	{ at: marks, holds, looks }: Standing,
	{ cast, props }: Work,
	stage: StagePlan,
	{ from, last }: { from: number; last: Timetable | undefined },
): Timetable {
	const here = (all: readonly { id: string }[]) =>
		all.map(({ id }) => id).filter((id) => marks.has(id));
	const track = (who: string): PersonTrack => {
		const { at, spot } = stage.marks[marks.get(who)!]!;
		const seen = looks.get(who);
		const before = last?.people.get(who);
		return {
			at,
			yaw: before ? lastYaw(before) : facing(at, spot, 0),
			moves: [],
			// (Their eyes are there already.)
			looks:
				seen === undefined ? [] : [{ from: from - LOOK, to: from, at: seen }],
		};
	};
	const by = new Map([...holds].map(([who, what]) => [what, who]));
	return {
		scene: id,
		stage: name,
		time,
		from,
		to: from + STILL,
		events: [],
		people: new Map(here(cast).map((who) => [who, track(who)])),
		things: new Map(
			here(props).map((what): [string, Stay[]] => {
				const holder = by.get(what);
				const lies = lying(stage, marks.get(what)!);
				return [what, [{ from, ...(holder ? { by: holder } : lies) }]];
			}),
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
