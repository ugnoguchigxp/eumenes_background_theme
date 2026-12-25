/**
 * When blows land, of a fist, a foot or a blade: whoever strikes goes up to whom it is for, and back again after. Whoever
 * is hit in the same beat is startled just then, and whoever keeps it off has their arms up by then.
 */
import { STEP, stepping } from "./pairs";
import type { Body, Spot, StagePlan } from "./registered";
import type { Event } from "./script";
import type { Standing } from "./standing";
import type { PersonTrack, Timetable } from "./timetable";
import { gap } from "./ways";

/** Seconds after they have begun in which each lands, and that all of it takes. */
export const BLOWS = {
	punch: { lands: 0.66, long: 1.7 },
	kick: { lands: 0.74, long: 2 },
	slash: { lands: 0.98, long: 2.5 },
} as const;
type Blow = keyof typeof BLOWS;
/** Seconds that it takes to have both arms, or a blade, before oneself, or to be out of the way. */
export const MEETS = 0.46;
/** Whether a blow gets through to whom it is for, or meets both their arms or their blade. */
export type Struck = "hits" | "met";

/** Who strikes whom, if it is that; nobody is struck by a blow into the air. */
export function blowOf(
	event: Event,
	people: ReadonlySet<string>,
): { how: Blow; who: string; to: string } | undefined {
	const [how, to] =
		event.do === "gesture"
			? [event.how, event.to]
			: event.do === "use"
				? [event.how, event.on]
				: [];
	if (how !== "punch" && how !== "kick" && how !== "slash") return undefined;
	const { who } = event as { who: string };
	return to !== undefined && people.has(to) ? { how, who, to } : undefined;
}
/** Whether somebody keeps a blow off by it, or gets out of its way. */
const meets = (event: Event) =>
	event.do === "gesture"
		? event.how === "block"
			? "met"
			: event.how === "dodge" && "gone"
		: event.do === "use" && event.how === "parry" && "met";

/** Metres that two are from each other as it lands, from the middle of the one to that of the other. */
const farFor = (how: Blow, by: Body, to: Body) =>
	to.front +
	{
		punch: by.reach + 0.1,
		kick: 0.54 * (by.tall ?? 1.5),
		slash: by.reach + 0.55,
	}[how];
/** How fast they go up to them, and back again. */
const [QUICK, BACK] = [0.95, 0.6];

/** Puts the blows of one beat into the table, and says when each is over, whom it startles and when it is met. */
export function striking(
	events: readonly Event[],
	{
		table,
		stage,
		from,
		before,
		faces,
		bodyOf,
		lastYaw,
	}: {
		table: Timetable;
		stage: StagePlan;
		from: number;
		before: Standing;
		/** Has somebody turn to a place, and says when they have. */
		faces(who: string, to: Spot, when: number, now: Standing): number;
		bodyOf(who: string): Body;
		lastYaw(track: PersonTrack): number;
	},
) {
	const ends = new Map<Event, number>();
	const struck: { on: string; lands: number }[] = [];
	const steps = stepping(table, { bodyOf, lastYaw });
	const placeOf = (who: string) => stage.marks[before.at.get(who)!]!.at;
	const all = events.map((event) => blowOf(event, before.people));
	for (const [i, event] of events.entries()) {
		const blow = all[i];
		if (!blow) continue;
		const { how, who, to } = blow;
		const [at, there] = [placeOf(who), placeOf(to)];
		const faced = faces(who, there, from, before);
		const far = gap(at, there);
		// (Two who go for each other both come half the way.)
		const both = all.some((it) => it?.who === to && it.to === who);
		const goes =
			(far - farFor(how, bodyOf(who), bodyOf(to))) / (both ? 2 : 1);
		// (For a blade they step back, if they are too near.)
		const part =
			goes > STEP || (how === "slash" && goes < -STEP) ? goes / far : 0;
		const near: Spot = [
			at[0] + part * (there[0] - at[0]),
			at[1] + part * (there[1] - at[1]),
		];
		const { lands, long } = BLOWS[how];
		// (It waits for whom it is for, if they have to turn to it first.)
		const answers = events.some(
			(it) =>
				"who" in it && it.who === to && (it.do === "startle" || meets(it)),
		);
		const turned = answers ? faces(to, at, from, before) : from;
		const begins = Math.max(
			part ? steps(who, at, near, faced, QUICK) : faced,
			turned + MEETS - lands,
		);
		const met = events.some(
			(it) => "who" in it && it.who === to && meets(it) === "met",
		);
		const move = {
			from: begins,
			to: begins + long,
			blow: met ? "met" : "hits",
		} as const;
		const { moves } = table.people.get(who)!;
		if (how !== "slash") moves.push({ ...move, act: "gesture", how, at: to });
		else if (event.do === "use")
			moves.push({ ...move, act: "use", what: event.what, how, on: to });
		struck.push({ on: to, lands: begins + lands });
		ends.set(event, part ? steps(who, near, at, move.to, BACK) : move.to);
	}
	return {
		ends,
		/** When somebody is hit in this beat: that is what startles them, or has their face change. */
		hits: (event: Event) =>
			event.do === "startle" || event.do === "feel"
				? struck.find(({ on }) => on === event.who)?.lands
				: undefined,
		/** When somebody begins to keep a blow off, or to get out of its way, so that they have as it comes. */
		keepsOff(event: Event) {
			if (!meets(event) || !("who" in event)) return undefined;
			const blow = struck.find(({ on }) => on === event.who);
			return blow && blow.lands - MEETS;
		},
	};
}
