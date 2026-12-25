/** What there is to see at a time: read off the timetable, never off the scene before. */
import { gently } from "../algorithms/vector";
import type { Subject } from "./by-rule";
import { WORKS } from "./deeds";
import type { Spot } from "./registered";
import type { Hour, Mood, Use } from "./script";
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
	 * While they pick something up, put it down or open it: how far they are with it, 0 to 1, how far they are when the
	 * thing goes from where it lies to their hands or back, or begins to open, and how it lies there. `reach`: they put
	 * their hands out to what opens by itself then, and are startled by that.
	 */
	lift?: {
		act: "pickUp" | "putDown" | "open" | "reach";
		what: string;
		how: number;
		grasp: number;
		lies: Lying;
		/** How far it has opened, 0 to 1. */
		open?: number;
	};
	/** While they hand something to somebody whom they face, or take it from them: how far they are, and when it changes hands. */
	hands?: {
		act: "give" | "take";
		what: string;
		how: number;
		grasp: number;
		with: string;
		/** The thing is the wrong way round for them: each hand has the grip of the other. */
		turned?: true;
	};
	/**
	 * While they do with something what it is there for: seconds since they began, and seconds that it takes. `lies`: how
	 * the thing lies that it is done to, `on`, or that is worked where it stands. `much`: how far that is open, or on.
	 */
	use?: {
		how: Use;
		what: string;
		since: number;
		long: number;
		on?: string;
		lies?: Lying;
		much?: number;
	};
	/**
	 * While something has them start back, or sit down where they stand and get up again: seconds since it began, seconds
	 * after which they get up, and seconds that all of it takes.
	 */
	startle?: { since: number; long: number } & (
		{ how: "back" } | { how: "down"; rises: number }
	);
	/** What they have in their hands. */
	holds?: string;
	/** It is the wrong way round for them. */
	turned?: true;
	/** What they look at, and how far their eyes have turned to it from `before`, or from straight ahead. */
	looks?: { at: string; how: number; before?: string };
	/** What their face says, if it is not their own, and how far it has changed to that from `before`; calm is their own. */
	feels?: { mood: Mood; how: number; before: Mood };
	/** While they speak: seconds since they began, and seconds that it takes. */
	says?: { since: number; long: number };
	/** While they nod: how far they are with it, 0 to 1. */
	nods?: number;
};
type No<K extends string> = { [_ in K]?: undefined };
export type ThingNow = {
	/** Of what has two states, how much of the second it is in, if any: a cup is full at 1. */
	much?: number;
} &
	/** `open`: how far it has opened, 0 to 1, if it has begun to. */
	(
		| (Lying & { open?: number } & No<"by" | "shut">)
		/** Somebody holds it. */
		| ({ by: string } & No<"at" | "open" | "shut">)
		/** It is in another, where nobody sees it. */
		| ({ shut: true } & No<"at" | "open" | "by">)
	);
export type Scene = {
	people: ReadonlyMap<string, PersonNow>;
	things: ReadonlyMap<string, ThingNow>;
	words?: { who?: string; text: string };
	/** Where the work would have it seen from. */
	shot: string;
	/** What is to be seen there from near, if that is made up. */
	of?: Subject;
	/** The light it is seen in. */
	hour: Hour;
};

/** The scene at a second of the work; before it begins it is as it begins, and afterwards as it ends. */
export function sceneAt(table: Timetable, second: number): Scene {
	if (Number.isNaN(second)) throw new RangeError("the time is no number");
	const t = Math.min(table.to, Math.max(table.from, second));
	const said = table.words.find(({ from, to }) => from <= t && t < to);
	const { shot, of } = lastOf(table.shots, t)!;
	return {
		people: new Map(
			[...table.people].map(([id, track]) => [
				id,
				personAt(track, t, {
					says: said?.who === id ? said : undefined,
					holds: holding(table, id, t),
					opens: table.opens,
					turns: table.turns,
				}),
			]),
		),
		things: new Map(
			[...table.things].map(([id, stays]) => {
				const open = openAt(table.opens.get(id), t);
				const much = muchAt(table.turns.get(id), t);
				return [
					id,
					{
						...thingAt(stays, t),
						...(open && { open }),
						...(much && { much }),
					} as ThingNow,
				];
			}),
		),
		...(said && {
			words: { ...(said.who && { who: said.who }), text: said.text },
		}),
		shot,
		...(of && { of }),
		hour: { time: table.time, weather: table.weather },
	};
}

/** The last to have begun by then. */
const lastOf = <T extends { from: number }>(all: readonly T[], t: number) =>
	all.findLast(({ from }) => from <= t);

function holding({ things }: Timetable, who: string, t: number) {
	for (const [id, stays] of things) {
		const stay = lastOf(stays, t)!;
		if ("by" in stay && stay.by === who)
			return { holds: id, ...(stay.turned && { turned: stay.turned }) };
	}
	return undefined;
}
/** How far a thing has opened. */
const openAt = (span: { from: number; to: number } | undefined, t: number) =>
	span &&
	(span.to > span.from
		? gently(Math.max(0, Math.min(1, (t - span.from) / (span.to - span.from))))
		: 1);
/** How much of its second state a thing is in. */
function muchAt(all: Turned | undefined, t: number): number {
	const last = all?.findLastIndex(({ from }) => from <= t) ?? -1;
	if (last < 0) return 0;
	const { from, to, much } = all![last]!;
	const before = all![last - 1]?.much ?? 0;
	const part = to > from ? gently(Math.min(1, (t - from) / (to - from))) : 1;
	return before + (much - before) * part;
}
type Turned = ReturnType<Timetable["turns"]["get"]>;
/** How much of a change is done. */
const partOf = ({ from, to }: { from: number; to: number }, t: number) =>
	Math.min(1, (t - from) / (to - from));

function personAt(
	{ at, yaw, moves, looks, moods, nods = [] }: PersonTrack,
	t: number,
	{
		says,
		holds,
		opens,
		turns,
	}: {
		says: Timetable["words"][number] | undefined;
		holds: Pick<PersonNow, "holds" | "turned"> | undefined;
		opens: Timetable["opens"];
		turns: Timetable["turns"];
	},
): PersonNow {
	const now: PersonNow = {
		at,
		yaw,
		...holds,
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
	if (move?.act === "startle" && t < move.to) {
		const { from, to } = move;
		const long = { since: t - from, long: to - from };
		now.startle =
			move.how === "down"
				? { ...long, how: move.how, rises: move.rises - from }
				: { ...long, how: move.how };
	} else if (move?.act === "use" && t < move.to) {
		const { from, to, act: _, ...use } = move;
		const works = WORKS[use.how] !== undefined;
		now.use = {
			...use,
			since: t - from,
			long: to - from,
			...(works && { much: muchAt(turns.get(use.what), t) }),
		};
	} else if (
		move &&
		move.act !== "walk" &&
		move.act !== "startle" &&
		move.act !== "use" &&
		t < move.to
	) {
		const { what, has, from, to } = move;
		const how = {
			what,
			how: partOf(move, t),
			grasp: (has - from) / (to - from),
		};
		if ("lies" in move) {
			const { act, lies } = move;
			const open =
				(act === "open" || act === "reach") && openAt(opens.get(what), t);
			now.lift = { act, ...how, lies, ...(open && { open }) };
			if (act === "reach" && t >= has)
				now.startle = { how: "back", since: t - has, long: to - has };
		} else {
			const { act, with: other, turned } = move;
			now.hands = { act, ...how, with: other, ...(turned && { turned }) };
		}
	}
	const look = lastOf(looks, t);
	if (look) {
		const before = looks[looks.indexOf(look) - 1]?.at;
		now.looks = {
			at: look.at,
			how: partOf(look, t),
			...(before !== undefined && { before }),
		};
	}
	const nod = lastOf(nods, t);
	if (nod && t < nod.to) now.nods = partOf(nod, t);
	const feel = lastOf(moods, t);
	if (feel) {
		const { mood } = feel;
		const how = partOf(feel, t);
		const before = moods[moods.indexOf(feel) - 1]?.mood ?? "calm";
		if (mood !== "calm" || (how < 1 && before !== mood))
			now.feels = { mood, how, before };
	}
	return now;
}

function thingAt(stays: readonly Stay[], t: number): ThingNow {
	const stay = lastOf(stays, t)!;
	if ("by" in stay) return { by: stay.by };
	if ("shut" in stay) return { shut: true };
	if ("steps" in stay) {
		const { at, yaw } = stepAt(stay.steps, t);
		return { at, yaw, afloat: true };
	}
	const { from: _, ...lies } = stay;
	return lies;
}
