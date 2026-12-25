/**
 * When somebody gets something on, or has it off again, and when a veil is lowered or lifted: by themselves, or by
 * another who stands before them.
 */
import { wearerOf, WORN } from "./deeds";
import type { Spot, StagePlan } from "./registered";
import type { Event, Use } from "./script";
import type { Standing } from "./standing";
import type { PersonTrack, Timetable } from "./timetable";
import { facing } from "./ways";

export type Dress = "put-on" | "take-off" | "lower" | "lift";
/** Seconds that each takes. */
export const DRESSES: Readonly<Record<Dress, number>> = {
	"put-on": 5.4,
	"take-off": 4.6,
	lower: 3.4,
	lift: 3.6,
};
/**
 * The parts of that between which something changes: a veil goes up or down. What is put on is where it is worn from the
 * first of them on, and what is taken off until the second.
 */
export const PARTS: Readonly<Record<Dress, readonly [number, number]>> = {
	"put-on": [0.5, 0.64],
	"take-off": [0.3, 0.42],
	lower: [0.34, 0.74],
	lift: [0.32, 0.72],
};
export const dresses = (how: Use): how is Dress => Object.hasOwn(DRESSES, how);

export function dresser(
	table: Timetable,
	stage: StagePlan,
	{
		turned,
		lastYaw,
	}: {
		/** Turns somebody about where they stand, and says when they have. */
		turned(who: string, when: number, yaw: number, at: Spot): number;
		lastYaw(track: PersonTrack): number;
	},
) {
	const trackOf = (who: string) => table.people.get(who)!;
	/** Two turn to each other: when both have, and what has them turn back and says when they have. */
	function faced(
		[one, other]: readonly [string, string],
		from: number,
		now: Standing,
	) {
		const placeOf = (who: string) => stage.marks[now.at.get(who)!]!.at;
		const both = (
			[
				[one, other],
				[other, one],
			] as const
		).map(([who, to]) => {
			const at = placeOf(who);
			const yaw = lastYaw(trackOf(who));
			const faces = turned(who, from, facing(at, placeOf(to), yaw), at);
			return { who, at, yaw, faces };
		});
		return {
			begins: Math.max(...both.map(({ faces }) => faces)),
			back: (when: number) =>
				Math.max(...both.map(({ who, at, yaw }) => turned(who, when, yaw, at))),
		};
	}

	/** Says when all of it is over. */
	function dressing(
		event: Extract<Event, { do: "use" }>,
		from: number,
		before: Standing,
	): number {
		const { who, what, how } = event;
		if (!dresses(how)) throw new RangeError(`nobody is dressed by ${how}`);
		const wearer = wearerOf(event, before.wears)!;
		const other = wearer !== who;
		const two = other ? faced([who, wearer], from, before) : undefined;
		const begins = two?.begins ?? from;
		const ends = begins + DRESSES[how];
		const [a, b] = PARTS[how].map((part) => begins + part * DRESSES[how]) as [
			number,
			number,
		];
		const has = how === "put-on" ? a : how === "take-off" ? b : undefined;
		const span = {
			from: begins,
			to: ends,
			what,
			how,
			...(has !== undefined && { has }),
		};
		trackOf(who).moves.push({
			...span,
			act: "use",
			...(other && { on: wearer }),
		});
		// (They hold still for it.)
		if (other) trackOf(wearer).moves.push({ ...span, act: "dressed", by: who });
		if (has !== undefined)
			table.things
				.get(what)!
				.push(
					how === "put-on"
						? { from: has, worn: wearer, settles: true }
						: { from: has, by: who },
				);
		const much = WORN[how];
		if (much !== undefined)
			table.turns.set(what, [
				...(table.turns.get(what) ?? []),
				{ from: a, to: b, much },
			]);
		return two?.back(ends) ?? ends;
	}
	return { faced, dressing };
}
