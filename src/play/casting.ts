/**
 * When a spell gathers, leaves whoever casts it, and lands; or comes down by itself. How long each takes, those who
 * draw it have registered: here it is only put where it belongs.
 */
import {
	known,
	placeOf,
	type Registered,
	type Spot,
	type StagePlan,
} from "./registered";
import type { Event, Work } from "./script";
import { whereOf, type Standing } from "./standing";
import type { Timetable } from "./timetable";
import { gap } from "./ways";

type Casts = Extract<Event, { do: "cast" }>;
/** A spell, from when it begins to gather until nothing is left of it. */
export type Cast = {
	from: number;
	to: number;
	/** The event that has it cast. */
	event: string;
	how: string;
	/** What is asked of it. */
	values?: Casts["values"];
	/** Whoever casts it; nobody, if it comes down by itself. */
	who?: string;
	/** What it is cast at, and how far that is, in metres; nothing, if it is only held up. */
	on?: string;
	far?: number;
	/** When it leaves the hand, and when it lands. */
	leaves: number;
	lands?: number;
	/** What it makes of whoever it lands on, and when that is there and they are not. */
	into?: { what: string; from: number };
	/** What is left open in it is drawn from this. */
	seed: number;
};

/** As many spells are drawn otherwise: a work may have a larger seed than whoever draws them can go on from. */
const SEEDS = 2 ** 20;
/** Metres from which it comes down on somebody by itself. */
export const DOWN = 7;
/** Seconds that they stand there for when it has landed; and of all the time that it takes them, those in which the arm goes down. */
const AFTER = 1.1;
export const SINKS = 0.8;

/** Who has a thing in their hands or on, if anybody. */
export const bearerOf = (
	what: string,
	{ holds, wears }: Pick<Standing, "holds" | "wears">,
) => [...holds].find(([, held]) => held === what)?.[0] ?? wears.get(what);

/** Where on the ground is what a spell is cast at. */
export function struckAt(on: string, stage: StagePlan, now: Standing): Spot {
	const who = bearerOf(on, now) ?? on;
	if (now.people.has(who)) return stage.marks[now.at.get(who)!]!.at;
	return (placeOf(stage, on) ?? whereOf(on, stage, now)).at;
}

/** Metres from the way that a spell goes, within which it would go through somebody. */
const WIDE = 0.5;
/** Who stands between whoever casts and what it is cast at, if anybody does. */
export function between(
	who: string,
	on: string,
	stage: StagePlan,
	now: Standing,
): string | undefined {
	const spot = (one: string) => stage.marks[now.at.get(one)!]!.at;
	const [[x, z], [toX, toZ]] = [spot(who), struckAt(on, stage, now)];
	const [wayX, wayZ, far] = [toX - x, toZ - z, Math.hypot(toX - x, toZ - z)];
	const ends = [who, bearerOf(on, now) ?? on];
	return [...now.people].find((one) => {
		if (ends.includes(one)) return false;
		const [ownX, ownZ] = [spot(one)[0] - x, spot(one)[1] - z];
		const along = (ownX * wayX + ownZ * wayZ) / far;
		const aside = Math.abs(ownX * wayZ - ownZ * wayX) / far;
		return along > 0 && along < far && aside < WIDE;
	});
}

/** When all is over that has been cast: a scene ends no sooner. */
export const spent = ({ casts }: Pick<Timetable, "casts">) =>
	Math.max(0, ...casts.map(({ to }) => to));

/** Puts the spells of one beat into the table, and says when each of its events is over and what they strike. */
export function casting(
	events: readonly Event[],
	{
		table,
		stage,
		spells = {},
		from,
		before,
		seed,
		faces,
	}: {
		table: Timetable;
		stage: StagePlan;
		spells: Registered["spells"];
		from: number;
		before: Standing;
		seed: Work["seed"];
		/** Has somebody turn to a place, and says when they have. */
		faces(who: string, to: Spot, when: number, now: Standing): number;
	},
) {
	const ends = new Map<Event, number>();
	const struck: { on: string; lands: number }[] = [];
	const changed: { who: string; what: string; from: number }[] = [];
	for (const event of events) {
		if (event.do !== "cast") continue;
		const { id, who, how, on, values, into: what } = event;
		const there = on === undefined ? undefined : struckAt(on, stage, before);
		const begins =
			who === undefined || !there ? from : faces(who, there, from, before);
		const far =
			there &&
			(who === undefined
				? DOWN
				: gap(stage.marks[before.at.get(who)!]!.at, there));
		const spell = known(spells, how, "spell");
		const times = spell.times(far);
		const lands = times.lands === undefined ? undefined : begins + times.lands;
		const to = begins + times.ends;
		const over = lands === undefined ? to : lands + AFTER;
		const into =
			what === undefined ? undefined : { what, from: lands! + spell.changes! };
		if (into) changed.push({ who: on!, ...into });
		const cast = {
			how,
			...(on !== undefined && { on }),
			leaves: begins + times.leaves,
			...(lands !== undefined && { lands }),
		};
		table.casts.push({
			...cast,
			from: begins,
			to,
			event: id,
			...(values && { values }),
			...(who !== undefined && { who }),
			...(far !== undefined && { far }),
			...(into && { into }),
			seed: (seed + table.casts.length) % SEEDS,
		});
		if (who !== undefined)
			table.people
				.get(who)!
				.moves.push({ ...cast, act: "cast", from: begins, to: over });
		if (on !== undefined && lands !== undefined) struck.push({ on, lands });
		ends.set(event, over);
	}
	return {
		ends,
		changed,
		/**
		 * When somebody is struck in this beat: by what is cast at them, or else at whatever it is. That is what startles
		 * them, or has their face change; the last only if it is cast at them.
		 */
		strikes(event: Event) {
			if (event.do !== "startle" && event.do !== "feel") return undefined;
			const own = struck.find(({ on }) => on === event.who)?.lands;
			return own ?? (event.do === "startle" ? struck[0]?.lands : undefined);
		},
	};
}
