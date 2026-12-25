/** What there is to see at a time: read off the timetable, never off the scene before. */
import type { Spot } from "./registered";
import type { Time } from "./script";
import type { Lying, PersonTrack, Stay, Timetable } from "./timetable";
import { stepAt, type Step } from "./ways";

export type PersonNow = {
	at: Spot;
	/** Which way the body is turned. */
	yaw: number;
	/**
	 * While they walk: metres gone on this walk, metres a second, and the whole walk from its beginning to its end, by
	 * which it is known where each foot has come down and will come down.
	 */
	walk?: { gone: number; pace: number; way: readonly Step[] };
	/**
	 * While they pick something up or put it down: how far they are with it, 0 to 1, how far they are when the thing
	 * goes from where it lies to their hands or back, and how it lies there.
	 */
	lift?: {
		act: "pickUp" | "putDown";
		what: string;
		how: number;
		grasp: number;
		lies: Lying;
	};
	/** What they have in their hands. */
	holds?: string;
	/** What they look at, and how far their eyes have turned to it from `before`, or from straight ahead. */
	looks?: { at: string; how: number; before?: string };
	/** While they speak: seconds since they began, and seconds that it takes. */
	says?: { since: number; long: number };
};
export type ThingNow =
	| (Lying & { by?: undefined })
	/** Somebody holds it. */
	| { by: string; at?: undefined };
export type Scene = {
	people: ReadonlyMap<string, PersonNow>;
	things: ReadonlyMap<string, ThingNow>;
	words?: { who?: string; text: string };
	/** Where the work would have it seen from. */
	shot: string;
	/** The light it is seen in. */
	time: Time;
};

/** The scene at a second of the work; before it begins it is as it begins, and afterwards as it ends. */
export function sceneAt(table: Timetable, second: number): Scene {
	if (Number.isNaN(second)) throw new RangeError("the time is no number");
	const t = Math.min(table.to, Math.max(table.from, second));
	const said = table.words.find(({ from, to }) => from <= t && t < to);
	return {
		people: new Map(
			[...table.people].map(([id, track]) => [
				id,
				personAt(track, t, {
					says: said?.who === id ? said : undefined,
					holds: holding(table, id, t),
				}),
			]),
		),
		things: new Map(
			[...table.things].map(([id, stays]) => [id, thingAt(stays, t)]),
		),
		...(said && {
			words: { ...(said.who && { who: said.who }), text: said.text },
		}),
		shot: lastOf(table.shots, t)!.shot,
		time: table.time,
	};
}

/** The last to have begun by then. */
const lastOf = <T extends { from: number }>(all: readonly T[], t: number) =>
	all.findLast(({ from }) => from <= t);

function holding({ things }: Timetable, who: string, t: number) {
	for (const [id, stays] of things) {
		const stay = lastOf(stays, t)!;
		if ("by" in stay && stay.by === who) return id;
	}
	return undefined;
}

function personAt(
	{ at, yaw, moves, looks }: PersonTrack,
	t: number,
	{
		says,
		holds,
	}: { says?: Timetable["words"][number]; holds: string | undefined },
): PersonNow {
	const now: PersonNow = {
		at,
		yaw,
		...(holds && { holds }),
		...(says && { says: { since: t - says.from, long: says.to - says.from } }),
	};
	const move = lastOf(moves, t);
	const going = moves.findLast(({ act, from }) => act === "walk" && from <= t);
	if (going?.act === "walk") {
		const step = stepAt(going.steps, t);
		Object.assign(now, { at: step.at, yaw: step.yaw });
		if (t < going.to)
			now.walk = { gone: step.gone, pace: step.pace, way: going.steps };
	}
	if (move && move.act !== "walk" && t < move.to)
		now.lift = {
			act: move.act,
			what: move.what,
			how: (t - move.from) / (move.to - move.from),
			grasp: (move.has - move.from) / (move.to - move.from),
			lies: move.lies,
		};
	const look = lastOf(looks, t);
	if (look) {
		const before = looks[looks.indexOf(look) - 1]?.at;
		now.looks = {
			at: look.at,
			how: Math.min(1, (t - look.from) / (look.to - look.from)),
			...(before !== undefined && { before }),
		};
	}
	return now;
}

function thingAt(stays: readonly Stay[], t: number): ThingNow {
	const stay = lastOf(stays, t)!;
	if ("by" in stay) return { by: stay.by };
	if ("steps" in stay) {
		const { at, yaw } = stepAt(stay.steps, t);
		return { at, yaw, afloat: true };
	}
	return { at: stay.at, yaw: stay.yaw, afloat: stay.afloat };
}
