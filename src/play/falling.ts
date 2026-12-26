/** Falling over, lying there and getting up again: how long each takes, where on the ground it leads, and what of it is on the clock. */
import type { Body, Mark, Spot, StagePlan } from "./registered";
import { isDown, isStart, type Event, type Lies, type Starts } from "./script";
import { type SatNow, satAt, sitting } from "./seats";
import type { Standing } from "./standing";
import type { PersonTrack, Timetable } from "./timetable";
import { facing, gap, walked } from "./ways";

/** Where somebody was when they began to fall or to get up, and how they were turned; and how they sat, if they did. */
export type Was = { at: Spot; yaw: number; sits?: SatNow };

/** Seconds that somebody starts back for; and that all takes that startles them for a moment, or knocks their face aside. */
export const START = 1.6;
const STARTS: Readonly<Record<Starts, number>> = {
	back: START,
	flinch: 1,
	reel: 1.9,
};
/**
 * Seconds that they take to fall; and that they sit there at the least and at the most: between these it is for as long
 * as somebody is heard. They get up in this part of the time that a lift takes them.
 */
const FALL = 0.8;
const SITS = [2.2, 9] as const;
const RISE = 0.62;
/** Seconds after which whoever has slipped gets up again. */
const SLIPS = 1.7;
/** Seconds in which somebody falls flat, or on their face. */
export const FLAT = 1.5;
/** Seconds that somebody totters for, at the least and at the most: between these for as long as somebody is heard. */
const TOTTERS = [2.8, 9] as const;
/**
 * Seconds until whoever staggers has caught themselves with their second step; those that they hold out there, as long as
 * somebody is heard; and those in which they come back to where they stood.
 */
export const CATCHES = 1;
const HOLDS = [1.5, 9] as const;
const GATHERS = 1.4;
/** How far their first step takes them back, and their second from there: parts of the height of their eyes. */
export const STAGGERS = [0.22, 0.34] as const;
/** Metres from an ankle to the end of the heel, and a little more. */
const SHOE = 0.15;
/** Seconds in which whoever has sat down on the ground to sleep comes to lie there; until then it takes them as long as to get up from there. */
export const LAYS = 2;
/** How many times as long as a lift it takes to get up from one's back, from one's face, from sleep, and from a chair that has gone over. */
const RISES = { flat: 1.02, prone: 0.98, asleep: 1.2, over: 1.5 } as const;

/** Metres up to the eyes of whoever does not say it; the other measures here are parts of that. */
const TALL = 1.55;
const TALLEST = 1.8;
/** Metres before their mark at which somebody sits who has slid off a chair: that is behind them. */
const OFF = 0.3;
/** How far behind their mark whoever lay on their back gets up, and how far before it whoever lay on their face. */
const BEHIND = 0.43;
const BEFORE = 0.62;
/** Metres from the middle of a seat to its hind feet; how far from there whoever has gone over with it gets up, and metres aside. */
const FEET = 0.2;
const BEYOND = 0.36;
const ASIDE = 0.66;
/** How far round a chair that lies there they go to their mark again: so many metres before its feet. */
const ROUND = 0.3;

/** Metres from where somebody stands to where the crown of their head comes to lie when they have fallen; and over a chair. */
const LONG = 1.9;
const OVER = 2.25;
/** Where that is: on their back they lie away from what is before them, and on their face over that. Whoever sits before a thing has it behind them. */
export function fallsTo(
	{ at, spot }: Pick<Mark, "at" | "spot">,
	how: Lies,
	sits: boolean,
): Spot {
	const far = gap(at, spot) || 1;
	const long = sits ? OVER : how === "prone" ? LONG : -LONG;
	const by = (i: 0 | 1) => at[i] + ((spot[i] - at[i]) / far) * long;
	return [by(0), by(1)];
}

/** How far back whoever staggers comes at the most: as far as the tallest. */
export function staggersTo({ at, spot }: Pick<Mark, "at" | "spot">): Spot {
	const far = (STAGGERS[0] + STAGGERS[1]) * TALLEST + SHOE;
	const long = gap(at, spot) || 1;
	const by = (i: 0 | 1) => at[i] - ((spot[i] - at[i]) / long) * far;
	return [by(0), by(1)];
}

/** So many metres before somebody who stands there and faces so, and to their left. */
export const ahead = (
	[x, z]: Spot,
	yaw: number,
	far: number,
	aside = 0,
): Spot => [
	x + far * Math.sin(yaw) + aside * Math.cos(yaw),
	z + far * Math.cos(yaw) - aside * Math.sin(yaw),
];

const within = (seconds: number, [least, most]: readonly [number, number]) =>
	Math.min(most, Math.max(least, seconds));

/** Has people fall and get up: each says when that is over. */
export function falling(
	table: Timetable,
	stage: StagePlan,
	{
		turned,
		lastYaw,
		bodyOf,
		marked = (_, mark) => mark,
	}: {
		/** A mark as whoever is there is turned, if they need not have before them what lies there. */
		marked?: ((who: string, mark: Mark) => Mark) | undefined;
		turned(who: string, when: number, yaw: number, at: Spot): number;
		lastYaw(track: PersonTrack): number;
		bodyOf(who: string): Body;
	},
) {
	/** Has whoever sits do so no more, and says how they did. */
	function leaves(track: PersonTrack, from: number): SatNow | undefined {
		const last = sitting(track);
		const sat = last && satAt(track, from);
		if (last) last.rises = last.returned = last.up = from;
		return sat;
	}
	/** Has them go back to their mark from near it: forward, or straight back. */
	function back(who: string, line: Spot[], when: number, yaw: number) {
		const track = table.people.get(who)!;
		const body = bodyOf(who);
		const steps =
			line.length > 2
				? walked(line, when, yaw + Math.PI, yaw, body)
				: walked(
						line,
						when,
						yaw,
						yaw,
						{ ...body, speed: 0.7 * body.speed },
						yaw,
					);
		const to = steps.at(-1)!.when;
		track.moves.push({ from: when, to, act: "walk", steps });
		return to;
	}
	/** On which side there is more room to get away from a chair that has gone over: whoever and whatever stands furthest off. */
	function sideOf(at: Spot, yaw: number, who: string, now: Standing) {
		const there = [
			...[...now.people]
				.filter((it) => it !== who)
				.map((it) => stage.marks[now.at.get(it)!]!.at),
			...[...now.at]
				.filter(([it]) => !now.people.has(it) && it !== now.sits.get(who))
				.flatMap(([, mark]) => {
					const spot = stage.marks[mark]?.spot;
					return spot ? [spot] : [];
				}),
			...Object.values(stage.fixtures ?? {}).map((it) => it.at),
		];
		const room = (aside: number) => {
			const middle = ahead(at, yaw, -1.2, aside);
			return Math.min(...there.map((it) => gap(it, middle)), Infinity);
		};
		return room(ASIDE) >= room(-ASIDE) ? 1 : -1;
	}

	return {
		falls(
			{ who, how }: Extract<Event, { do: "startle" }>,
			from: number,
			before: Standing,
			quiet: number,
		): number {
			const track = table.people.get(who)!;
			const { moves } = track;
			const mark = stage.marks[before.at.get(who)!]!;
			const { at, spot } = marked(who, mark);
			const sat = sitting(track);
			if (isStart(how)) {
				const to = from + STARTS[how];
				moves.push({ from, to, act: "startle", how });
				return to;
			}
			if (how === "totter") {
				const to = from + within(quiet - from, TOTTERS);
				moves.push({ from, to, act: "startle", how });
				return to;
			}
			if (how === "stagger") {
				// (There is room behind the mark, and not wherever they have turned their back to since.)
				const begins = turned(who, from, facing(at, spot, lastYaw(track)), at);
				const caught = begins + CATCHES;
				const rises = caught + within(quiet - caught, HOLDS);
				const to = rises + GATHERS;
				moves.push({ from: begins, to, act: "startle", how, rises });
				return to;
			}
			if (how === "asleep") {
				// (They lie down where they will get up: a step behind their mark, away from what is before that.)
				const yaw = facing(at, spot, lastYaw(track));
				const begins = turned(who, from, yaw, at);
				const { tall = TALL, lifting } = bodyOf(who);
				const there = ahead(at, yaw, -BEHIND * tall);
				const sits = back(who, [at, there], begins, yaw);
				const to = sits + RISE * lifting + LAYS;
				moves.push({ from: sits, to, act: "startle", how, was: { at, yaw } });
				return to;
			}
			if (isDown(how)) {
				const begins = turned(who, from, facing(at, spot, lastYaw(track)), at);
				const to = begins + FLAT;
				moves.push({ from: begins, to, act: "startle", how });
				const stays = sat && table.things.get(sat.on);
				const last = stays?.at(-1);
				if (last && "at" in last) stays!.push({ ...last, from, topples: to });
				return to;
			}
			const rises =
				how === "slip"
					? from + SLIPS
					: from + FALL + within(quiet - from - FALL, SITS);
			const to = rises + RISE * bodyOf(who).lifting;
			const yaw = lastYaw(track);
			const sits = leaves(track, from);
			const there = ahead(at, yaw, OFF);
			moves.push({
				from,
				to,
				act: "startle",
				how,
				rises,
				...(sits && { at: there, was: { at, yaw, sits } }),
			});
			return sits ? back(who, [there, at], to, yaw) : to;
		},
		/** From where they lie: they are back at their mark then. */
		getsUp(who: string, from: number, now: Standing): number {
			const track = table.people.get(who)!;
			const { at } = stage.marks[now.at.get(who)!]!;
			const how = now.down.get(who)!;
			const yaw = lastYaw(track);
			const { tall = TALL, lifting } = bodyOf(who);
			const sits = leaves(track, from);
			const to = from + RISES[sits ? "over" : how] * lifting;
			const was = { at, yaw, ...(sits && { sits }) };
			const rises = (there: Spot, turned = yaw) =>
				track.moves.push({
					from,
					to,
					act: "rise",
					how,
					at: there,
					yaw: turned,
					was,
				});
			if (!sits) {
				const far = how === "prone" ? BEFORE * tall : -BEHIND * tall;
				const there = ahead(at, yaw, far);
				rises(there);
				return back(who, [there, at], to, yaw);
			}
			const aside = ASIDE * sideOf(at, yaw, who, now);
			const feet = -sits.back - FEET;
			const there = ahead(at, yaw, feet - BEYOND * tall, aside);
			rises(there, yaw + Math.PI);
			const corner = ahead(at, yaw, feet + ROUND, 0.8 * aside);
			return back(who, [there, corner, at], to, yaw);
		},
	};
}
