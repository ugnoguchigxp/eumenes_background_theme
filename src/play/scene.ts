/** What there is to see at a time: read off the timetable, never off the scene before. */
import { gently } from "../algorithms/vector";
import { archery, bowAt, type BowNow } from "./archery";
import type { Subject } from "./by-rule";
import type { Camera } from "./camera";
import {
	asksAt,
	type AsksNow,
	bodyOf,
	goneAt,
	lifeAt,
	type LifeNow,
} from "./creatures";
import { lightAt, type LightNow } from "./lighting";
import { drawnNear } from "./driving";
import type { Was } from "./falling";
import type { Struck } from "./blows";
import type { Gesture } from "./gestures";
import { WORKS, WORN } from "./deeds";
import { mannersAt, type MannersNow, moodAt } from "./manners";
import type { Pairing } from "./pairs";
import type { Creature, Spot, Within } from "./registered";
import {
	isDown,
	type Hour,
	type Lies,
	type Mood,
	type Starts,
	type Use,
} from "./script";
import { drawnUp, satAt, type SatNow } from "./seats";
import type { Lying, Move, PersonTrack, Stay, Timetable } from "./timetable";
import { type Goes, stepAt, type Step } from "./ways";

export type PersonNow = {
	at: Spot;
	/** Which way the body is turned. */
	yaw: number;
	/** They are a thing now, and not to be seen. */
	gone?: true;
	/**
	 * While they walk: metres gone on this walk, metres a second, and the whole walk from its beginning to its end, by
	 * which it is known where each foot has come down and will come down; how they felt as they set out; and how they
	 * go, if they do not walk upright.
	 */
	walk?: {
		gone: number;
		pace: number;
		way: readonly Step[];
		mood: Mood;
		how?: Goes;
	};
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
		/** Metres of the stage by which the two have it before them there, if one of them sits and cannot turn to the other. */
		before?: Spot;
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
	 * the thing lies that it is done to, `on`, or that is worked where it stands. `much`: how far that is open, or on;
	 * and of what they eat, how much of it is gone after this bite.
	 */
	use?: {
		how: Use;
		what: string;
		since: number;
		long: number;
		on?: string;
		lies?: Lying;
		much?: number;
		/** At what part of it the thing goes from their hands to where it is worn, or back. */
		grasp?: number;
		blow?: Struck;
		/** What goes into a pocket is the wrong way round for them. */
		turned?: true;
	};
	/**
	 * While they cast a spell: seconds since it began to gather, seconds that all of it takes them, and when it leaves
	 * their hand. Cast at nothing, it is held up.
	 */
	cast?: {
		how: string;
		on?: string;
		since: number;
		long: number;
		leaves: number;
	};
	/** While they do something with their hands, their head or their back alone, to somebody or something or as they stand. */
	gesture?: {
		how: Gesture;
		to?: string;
		since: number;
		long: number;
		blow?: Struck;
	};
	/** While they do something `with` another whom they face; `leads`: what is not the same for both is told by it. */
	together?: {
		how: Pairing;
		with: string;
		leads?: true;
		since: number;
		long: number;
	};
	/** What they have on, how far each has come to lie as it is worn, 0 to 1, and how much of its second state it is in. */
	wears?: readonly { what: string; laid: number; much: number }[];
	/** While another, `by`, does that to something that they have on, or get to have on: the same. */
	dressed?: Pick<
		NonNullable<PersonNow["use"]>,
		"how" | "what" | "since" | "long" | "much" | "grasp"
	> & { by: string };
	/**
	 * While something has them start back, or sit down where they stand and get up again: seconds since it began, seconds
	 * after which they get up, and seconds that all of it takes. Whoever falls flat or on their face stays so when it is
	 * over. `was`: where they sat, if they slide off that. Whoever staggers is `at` the place all the while that they are
	 * driven back from, and to which they come again from `rises` on.
	 */
	startle?: { since: number; long: number; was?: Was } & (
		| { how: Starts | "totter" | Lies }
		| { how: "down" | "slip" | "stagger"; rises: number }
	);
	/** While they get up from where they lay: seconds since they began, seconds that it takes, and where that was. */
	rises?: { how: Lies; since: number; long: number; was: Was };
	/** While they sit, sit down or get up. */
	sits?: SatNow;
	/** What they have in their hands. */
	holds?: string;
	/** It is the wrong way round for them. */
	turned?: true;
	/** What they look at, and how far their eyes have turned to it from `before`, or from straight ahead. */
	looks?: { at: string; how: number; before?: string };
	/**
	 * What their face says, if it is not their own, and how far it has changed to that from `before`; calm is their own. And
	 * seconds since that began, and since what was `before` it did: without these, nothing of it stays in their body.
	 */
	feels?: {
		mood: Mood;
		how: number;
		before: Mood;
		since?: number;
		was?: number;
	};
	/** While they speak: seconds since they began, and seconds that it takes. */
	says?: { since: number; long: number };
	/** While they nod: how far they are with it, 0 to 1. */
	nods?: number;
	/** What they do of themselves, where that is made up. */
	manners?: MannersNow;
	/** While they wait for what something alive is to answer them. */
	asks?: AsksNow;
};
type No<K extends string> = { [_ in K]?: undefined };
export type ThingNow = {
	/** Of what has two states, how much of the second it is in, if any: a cup is full at 1. */
	much?: number;
	/** How much of what it opens by itself is open, if any (`sets`). */
	goes?: number;
	/** While somebody sits on what has a wheel: how near to them that is, 0 to 1, and how many radians it is turned to the left. */
	steered?: { near: number; turned: number };
	/** While somebody does with it what bows are for. */
	drawn?: BowNow;
	/** Of what people go along in: metres that it has gone, and that are left. */
	rolled?: readonly [gone: number, left: number];
	/** Of what is alive: what it does. */
	lives?: LifeNow;
} &
	/** `open`: how far it has opened, 0 to 1, if it has begun to. */
	(
		| (Lying & { open?: number } & No<"by" | "shut" | "worn">)
		/** Somebody holds it. */
		| ({ by: string } & No<"at" | "open" | "shut" | "worn">)
		/** Somebody has it on, and `laid` says how far it has come to lie as it is worn, 0 to 1. */
		| ({ worn: string; laid: number } & No<"at" | "open" | "shut" | "by">)
		/** It is in another, where nobody sees it, or in a pocket of whoever has it `kept`. */
		| ({ shut: true; kept?: string } & No<"at" | "open" | "by" | "worn">)
	);
export type Scene = {
	people: ReadonlyMap<string, PersonNow>;
	things: ReadonlyMap<string, ThingNow>;
	words?: { who?: string; text: string };
	/** Where the work would have it seen from. */
	shot: string;
	/** What is to be seen there from near, if that is made up. */
	of?: Subject;
	/** How that is taken, if not from where a shot of the stage is, and seconds since it was cut to. */
	camera?: Camera & {
		since: number;
		/** What lay on the ground as it was cut to, if it is taken from among those who are there. */
		lying?: readonly Spot[];
		/** How all stood as it was cut to, if it goes where there is room. */
		then?: Then;
	};
	/** What is alive and no person stood there as it was cut to: nothing is seen through it. */
	bodies?: Within["stands"];
	/** The light it is seen in. */
	hour: Hour;
	/** Dramatic stage lighting active at this second, if any. */
	light?: LightNow;
};

type Stands = { at: Spot; yaw: number };
export type Then = {
	people: readonly (Stands & { who: string })[];
	creatures: readonly (Stands & { what: string; is: Creature })[];
};
/** Where all were, and how they were turned. */
const stoodAt = (table: Timetable, t: number): Then => ({
	people: [...table.people].map(([who, { at, yaw, moves }]) => {
		const walk = moves.findLast(({ act, from }) => act === "walk" && from <= t);
		const step = walk?.act === "walk" ? stepAt(walk.steps, t) : { at, yaw };
		return { who, at: step.at, yaw: step.yaw };
	}),
	creatures: [...table.lives].flatMap(([what, { is }]) => {
		// (Whatever somebody is to be made into may not be there yet.)
		const now = thingAt(table.things.get(what) ?? [], t);
		return now.at ? [{ what, is, at: now.at, yaw: now.yaw }] : [];
	}),
});

/** The scene at a second of the work; before it begins it is as it begins, and afterwards as it ends. */
export function sceneAt(table: Timetable, second: number): Scene {
	if (Number.isNaN(second)) throw new RangeError("the time is no number");
	const t = Math.min(table.to, Math.max(table.from, second));
	const said = table.words.find(({ from, to }) => from <= t && t < to);
	const { shot, of, camera, from: cut } = lastOf(table.shots, t)!;
	/** How the wheel is of what somebody sits on. */
	const steered = new Map(
		[...table.people.values()].flatMap((track) => {
			const { on, wheel } = satAt(track, t) ?? {};
			if (on === undefined || !wheel) return [];
			const { near, road } = wheel;
			return [[on, { near: drawnNear(near), turned: road?.wheel ?? 0 }]];
		}),
	);
	const people = new Map(
		[...table.people].map(([id, track]) => [
			id,
			personAt(track, t, {
				says: said?.who === id ? said : undefined,
				holds: holding(table, id, t),
				wears: wearing(table, id, t),
				opens: table.opens,
				turns: table.turns,
			}),
		]),
	);
	/** How each bow is with which somebody does something. */
	const drawn = new Map(
		[...people.values()].flatMap(({ use }) =>
			use && archery(use.how) ? [[use.what, bowAt(use.how, use.since)]] : [],
		),
	);
	const light = lightAt(table.lights, t);
	const then =
		table.lives.size ||
		camera?.frame ||
		camera?.how === "low" ||
		camera?.how === "round"
			? stoodAt(table, cut)
			: undefined;
	return {
		people,
		things: new Map(
			[...table.things].map(([id, stays]) => {
				const open = openAt(table.opens.get(id), t);
				const much = muchAt(table.turns.get(id), t);
				const goes = muchAt(table.goes.get(id), t);
				const life = table.lives.get(id);
				return [
					id,
					{
						...thingAt(stays, t),
						...(open && { open }),
						...(much && { much }),
						// (Said of it at 0 too: what it opens has not begun to when the lever is half over.)
						...(table.goes.has(id) && { goes }),
						...(steered.has(id) && { steered: steered.get(id) }),
						...(drawn.has(id) && { drawn: drawn.get(id) }),
						...(life && { lives: lifeAt(life, t) }),
					} as ThingNow,
				];
			}),
		),
		...(said && {
			words: { ...(said.who && { who: said.who }), text: said.text },
		}),
		shot,
		...(of && { of }),
		...(camera && {
			camera: {
				...camera,
				since: t - cut,
				...(camera.past && { lying: lyingAt(table, cut) }),
				...(then && { then }),
			},
		}),
		...(then?.creatures.length && {
			bodies: then.creatures.flatMap((it) => bodyOf(it.is, it)),
		}),
		hour: { time: table.time, weather: table.weather },
		...(light && { light }),
	};
}

/** What somebody has on. */
function wearing({ things, turns }: Timetable, who: string, t: number) {
	const wears = [...things].flatMap(([what, stays]) => {
		const now = thingAt(stays, t);
		return now.worn === who
			? [{ what, laid: now.laid, much: muchAt(turns.get(what), t) }]
			: [];
	});
	return wears.length ? { wears } : undefined;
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
	track: PersonTrack,
	t: number,
	{
		says,
		holds,
		wears,
		opens,
		turns,
	}: {
		says: Timetable["words"][number] | undefined;
		holds: Pick<PersonNow, "holds" | "turned"> | undefined;
		wears: Pick<PersonNow, "wears"> | undefined;
		opens: Timetable["opens"];
		turns: Timetable["turns"];
	},
): PersonNow {
	const { at, yaw, moves, looks, moods } = track;
	const { nods = [], until = Infinity, manners, asks = [] } = track;
	const now: PersonNow = {
		at,
		yaw,
		...holds,
		...wears,
		...(says && { says: { since: t - says.from, long: says.to - says.from } }),
		...(t >= until && { gone: true }),
		...(manners && { manners: mannersAt(manners, t) }),
	};
	const move = lastOf(moves, t);
	const going = moves.findLast(({ act, from }) => act === "walk" && from <= t);
	if (going?.act === "walk") {
		const step = stepAt(going.steps, t);
		Object.assign(now, { at: step.at, yaw: step.yaw });
		if (t < going.to && going.rides === undefined)
			now.walk = {
				gone: step.gone,
				pace: step.pace,
				way: going.steps,
				mood: moodAt(track, going.from),
				...(going.how && { how: going.how }),
			};
	}
	const sits = satAt(track, t);
	if (sits) Object.assign(now, { sits, at: drawnUp(sits, now.at, now.yaw) });
	if (move?.act === "startle" && (t < move.to || isDown(move.how))) {
		const { from, to } = move;
		const long = { since: t - from, long: to - from };
		if (move.how === "stagger")
			now.startle = { ...long, how: move.how, rises: move.rises - from };
		else if ("rises" in move) {
			const { how, rises, at, was } = move;
			now.startle = { ...long, how, rises: rises - from, ...(was && { was }) };
			if (at) now.at = at;
		} else {
			const { how } = move;
			now.startle = { ...long, how, ...("was" in move && { was: move.was }) };
		}
	} else if (move?.act === "rise" && t < move.to) {
		const { from, to, how, at, yaw, was } = move;
		now.rises = { how, since: t - from, long: to - from, was };
		Object.assign(now, { at, yaw });
	} else if (move?.act === "use" && t < move.to) {
		const { what, how, on } = move;
		now.use = {
			what,
			how,
			...(on !== undefined && { on }),
			...(move.lies && { lies: move.lies }),
			...(move.blow && { blow: move.blow }),
			...("turned" in move && { turned: move.turned }),
			...doneAt(move, t, turns),
		};
	} else if (move?.act === "dressed" && t < move.to) {
		const { what, how, by } = move;
		now.dressed = { what, how, by, ...doneAt(move, t, turns) };
	} else if (move?.act === "gesture" && t < move.to) {
		const { how, at, from, to } = move;
		now.gesture = {
			how,
			...(at !== undefined && { to: at }),
			...(move.blow && { blow: move.blow }),
			since: t - from,
			long: to - from,
		};
	} else if (move?.act === "together" && t < move.to) {
		const { act: _, from, to, ...does } = move;
		now.together = { ...does, since: t - from, long: to - from };
	} else if (move?.act === "cast" && t < move.to) {
		const { how, on, from, to, leaves } = move;
		now.cast = {
			how,
			...(on !== undefined && { on }),
			since: t - from,
			long: to - from,
			leaves: leaves - from,
		};
	} else if (
		move &&
		move.act !== "walk" &&
		move.act !== "cast" &&
		move.act !== "gesture" &&
		move.act !== "together" &&
		move.act !== "startle" &&
		move.act !== "rise" &&
		move.act !== "use" &&
		move.act !== "dressed" &&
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
			const { act, with: other, turned, before } = move;
			now.hands = {
				act,
				...how,
				with: other,
				...(turned && { turned }),
				...(before && { before }),
			};
		}
	}
	const asked = asksAt(asks, t);
	if (asked) now.asks = asked;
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
		const last = moods[moods.indexOf(feel) - 1];
		const before = last?.mood ?? "calm";
		if (mood !== "calm" || (how < 1 && before !== mood))
			now.feels = {
				mood,
				how,
				before,
				since: t - feel.from,
				was: last ? t - last.from : 0,
			};
	}
	return now;
}

/** How far something is with which somebody does something, or that is done to them. */
function doneAt(
	move: Extract<Move, { act: "use" | "dressed" }>,
	t: number,
	turns: Timetable["turns"],
) {
	const { from, to, what, how } = move;
	const works =
		WORKS[how] !== undefined || WORN[how] !== undefined || archery(how);
	return {
		since: t - from,
		long: to - from,
		...(works && { much: muchAt(turns.get(what), t) }),
		// (Which bite it is does not change while it is bitten off.)
		...(how === "eat" && { much: muchAt(turns.get(what), to) }),
		...("has" in move && { grasp: (move.has - from) / (to - from) }),
	};
}

/** Seconds in which what is put on comes to lie as it is worn, and in which it is gathered up to be taken off. */
const SETTLES = 0.7;
const lyingAt = ({ things }: Timetable, t: number) =>
	[...things.values()].flatMap((stays) => {
		const it = thingAt(stays, t);
		return it.at && !it.high ? [it.at] : [];
	});
function thingAt(stays: readonly Stay[], t: number): ThingNow {
	const stay = lastOf(stays, t)!;
	if ("by" in stay) return { by: stay.by };
	if ("worn" in stay) {
		const { worn, settles, from } = stay;
		const next = stays[stays.indexOf(stay) + 1]?.from ?? Infinity;
		const on = settles ? (t - from) / SETTLES : 1;
		return { worn, laid: gently(Math.min(on, (next - t) / SETTLES)) };
	}
	if ("shut" in stay)
		return { shut: true, ...(stay.kept !== undefined && { kept: stay.kept }) };
	if ("gone" in stay) {
		const { at, yaw } = goneAt(stay.gone, t);
		return { at, yaw, afloat: false };
	}
	if ("steps" in stay) {
		const { at, yaw, gone } = stepAt(stay.steps, t);
		return stay.rolls
			? {
					at,
					yaw,
					afloat: false,
					rolled: [gone, stay.steps.at(-1)!.gone - gone],
				}
			: { at, yaw, afloat: true };
	}
	if ("topples" in stay) {
		const { from, topples, ...lies } = stay;
		return { ...lies, over: Math.min(1, (t - from) / (topples - from)) };
	}
	if ("was" in stay) {
		const { from, was, until, at, ...lies } = stay;
		const part = gently(Math.min(1, (t - from) / (until - from)));
		const [x, z] = was;
		return {
			...lies,
			at: [x + (at[0] - x) * part, z + (at[1] - z) * part],
		};
	}
	const { from: _, ...lies } = stay;
	return lies;
}
