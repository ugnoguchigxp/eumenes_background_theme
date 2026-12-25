/** Falling over, lying there and getting up again: how long each takes, where on the ground it leads, and what of it is on the clock. */
import type { Body, Mark, Spot, StagePlan } from "./registered";
import { isDown, type Event, type Lies } from "./script";
import { type SatNow, satAt, sitting } from "./seats";
import type { Standing } from "./standing";
import type { PersonTrack, Timetable } from "./timetable";
import { facing, gap, walked } from "./ways";

/** Where somebody was when they began to fall or to get up, and how they were turned; and how they sat, if they did. */
export type Was = { at: Spot; yaw: number; sits?: SatNow };

/** Seconds that somebody starts back for. */
export const START = 1.6;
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
/** How many times as long as a lift it takes to get up from one's back, from one's face, and from a chair that has gone over. */
const RISES = { flat: 1.02, prone: 0.98, over: 1.5 } as const;

/** Metres up to the eyes of whoever does not say it; the other measures here are parts of that. */
const TALL = 1.55;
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

/** Has people fall and get up: each says when that is over. */
export function falling(
	table: Timetable,
	stage: StagePlan,
	{
		turned,
		lastYaw,
		bodyOf,
	}: {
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
			const { at, spot } = stage.marks[before.at.get(who)!]!;
			const sat = sitting(track);
			if (how === "back") {
				moves.push({ from, to: from + START, act: "startle", how });
				return from + START;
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
			const [least, most] = SITS;
			const rises =
				how === "slip"
					? from + SLIPS
					: from + FALL + Math.min(most, Math.max(least, quiet - from - FALL));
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
				const far = how === "flat" ? -BEHIND * tall : BEFORE * tall;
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
