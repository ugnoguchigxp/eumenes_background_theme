/** What two people do together who face each other: how long it takes, how near they come for it, and when they stand as before. */
import type { Body, Spot, StagePlan } from "./registered";
import type { Event } from "./script";
import type { Standing } from "./standing";
import type { PersonTrack, Timetable } from "./timetable";
import { gap, walked } from "./ways";

type Plan = {
	/** What it says, in a few words: whoever writes a script chooses by it. */
	means: string;
	/** Seconds that it takes at the least: it goes on for as long as somebody is heard. */
	long: number;
};
const all = {
	"hold-hands": {
		means:
			"they take each other by both hands: to promise, to comfort or to part",
		long: 4.8,
	},
	"shake-hands": {
		means:
			"they shake hands: to greet, to agree or to part, where people do that",
		long: 3.4,
	},
	"hand-spelling": {
		means:
			'"who" spells words with their fingers into the open palm of "with", who can neither see nor hear, and reads them so',
		long: 5,
	},
	hug: {
		means: "they come close, and put their arms round each other",
		long: 5,
	},
	dance: {
		means: "hand in hand they step and sway from side to side, for joy",
		long: 9.4,
	},
	grapple: {
		means:
			"they take each other by the shoulders and push, now one ahead and now the other: a wrestling match",
		long: 6,
	},
} as const satisfies Record<string, Plan>;
export type Pairing = keyof typeof all;
export const pairings = Object.keys(all) as [Pairing, ...Pairing[]];
export const PAIRS: Readonly<Record<Pairing, Plan>> = all;

/** Metres that are left between two who hug, and how far they stand from each other else, as a part of what both reach. */
const LEFT = 0.02;
const APART = 0.62;
/** The same of others: further off, or nearer with but one hand of each in it; and metres that are left between them then at the least. */
export const NEARER: Partial<Record<Pairing, number>> = {
	grapple: 0.76,
	"shake-hands": 0.5,
	"hand-spelling": 0.44,
};
const ROOM = 0.09;
const nearFor = (how: Pairing, a: Body, b: Body) =>
	how === "hug"
		? a.front + b.front + LEFT
		: Math.max(
				(NEARER[how] ?? APART) * (a.reach + b.reach),
				how in NEARER ? a.front + b.front + ROOM : 0,
			);
/** Nobody takes a step for less, in metres; and how fast they take it, as a part of how fast they walk. */
export const STEP = 0.03;
const SLOW = 0.5;
type Own = {
	bodyOf(who: string): Body;
	lastYaw(track: PersonTrack): number;
};
/** Has somebody go a step straight on or straight back, so fast of how fast they walk, and says when they have. */
export const stepping =
	(table: Timetable, { bodyOf, lastYaw }: Own) =>
	(who: string, from: Spot, to: Spot, when: number, fast = SLOW) => {
		const track = table.people.get(who)!;
		const yaw = lastYaw(track);
		const body = bodyOf(who);
		const paced = { ...body, speed: fast * body.speed };
		const steps = walked([from, to], when, yaw, yaw, paced, yaw);
		const end = steps.at(-1)!.when;
		track.moves.push({ from: when, to: end, act: "walk", steps });
		return end;
	};

export function pairing(
	table: Timetable,
	{ marks }: StagePlan,
	{
		faced,
		bodyOf,
		lastYaw,
	}: {
		/** Has two turn to each other: says when they have, and has them turn back. */
		faced(
			two: readonly [string, string],
			from: number,
			now: Standing,
		): { begins: number; back(when: number): number };
	} & Own,
) {
	const steps = stepping(table, { bodyOf, lastYaw });

	/** Two do it from `from` on, or for as long as it is not `quiet`. Says when all of it is over. */
	return function paired(
		{ who, with: other, how }: Extract<Event, { do: "together" }>,
		from: number,
		before: Standing,
		quiet: number,
	): number {
		const placeOf = (one: string) => marks[before.at.get(one)!]!.at;
		const { begins, back } = faced([who, other], from, before);
		const two = [
			[who, other],
			[other, who],
		] as const;
		const [a, b] = [placeOf(who), placeOf(other)];
		const far = gap(a, b);
		const goes = (far - nearFor(how, bodyOf(who), bodyOf(other))) / 2;
		const part = goes > STEP ? goes / far : 0;
		const nearer = (one: string, to: string): [Spot, Spot] => {
			const [[x, z], [tx, tz]] = [placeOf(one), placeOf(to)];
			return [
				[x, z],
				[x + part * (tx - x), z + part * (tz - z)],
			];
		};
		const there = part
			? Math.max(...two.map((it) => steps(it[0], ...nearer(...it), begins)))
			: begins;
		const ends = there + Math.max(PAIRS[how].long, quiet - there);
		for (const [i, [one, to]] of two.entries())
			table.people.get(one)!.moves.push({
				from: there,
				to: ends,
				act: "together",
				how,
				with: to,
				...(!i && { leads: true }),
			});
		if (!part) return back(ends);
		return back(
			Math.max(
				...two.map(([one, to]) => {
					const [at, near] = nearer(one, to);
					return steps(one, near, at, ends);
				}),
			),
		);
	};
}
