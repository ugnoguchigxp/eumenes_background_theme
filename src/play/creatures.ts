/**
 * What is alive and no person, as a horse: when it does what, and how it is at a time (../algorithms/horse/motion says how
 * that looks). It stands where a thing would lie, and turned as that is. Metres and seconds.
 */
import {
	givenTo,
	type HorseAct,
	type HorseNow,
	landings,
	paced,
	type Path,
	pathsOf,
	tapping,
	turnsIn,
	wayOn,
} from "../algorithms/horse/motion";
import { gently, type V } from "../algorithms/vector";
import { lying } from "./beginning";
import type {
	Creature,
	Registered,
	Spot,
	StagePlan,
	Within,
} from "./registered";
import { own } from "./registered";
import type { Event, Sign, Work } from "./script";
import { copied, done, type Standing, whereOf } from "./standing";
import type { Span, Timetable } from "./timetable";
import { isIn } from "./within";

export type Acts = Extract<Event, { do: "act" }>;
type Goes = "walk" | "trot" | "canter";
const isGoing = (how: Acts["how"]): how is Goes =>
	how === "walk" || how === "trot" || how === "canter";

/** One way that it has gone or will go. */
export type Gone = Span & {
	gait: Goes;
	pace: number;
	path: Path;
	high: number;
};
/** All that it does in a scene. `of`: what it takes out of a hand, which is where that is. */
export type Life = {
	is: Creature;
	seed: number;
	acts: (HorseAct & { of?: string })[];
	goes: Gone[];
};
export type LifeNow = Omit<HorseNow, "acts"> & { acts: Life["acts"] };
/** Somebody has asked it, and gives themselves away: from when on they are upright again, `up`, it is over. */
export type Asks = Span & {
	up: number;
	sign: Sign;
	/** Where on the ground its foot is, at which they look. */
	foot: Spot;
};

const PACES = { slow: 0.72, usual: 1, fast: 1.3 };
/** Seconds after somebody has asked, and bent to its foot, in which it lifts that. */
const HEARS = 0.5;
/** Seconds that it takes whoever has asked to stand upright again. */
const RISES = 1.3;
/** What it goes on with until it does something else, and what is seen of that before the next thing happens. */
const STAYS: Partial<Record<Acts["how"], number>> = {
	look: 1.1,
	graze: 2.4,
	droop: 2.6,
};
const FOREVER = 1e4;
/** Seconds in which it leaves off. */
const LEAVES = 0.8;
/** Seconds that all else takes; and the part of it after which what it eats is gone out of the hand. */
const LASTS: Partial<Record<Acts["how"], number>> = {
	nod: 1.6,
	shake: 1.7,
	eat: 4,
	nuzzle: 3.4,
	shy: 2.6,
	nip: 1.7,
	strain: 4,
	neigh: 2.2,
	snort: 1.4,
	rear: 2.8,
};
const TAKEN = 0.95;
/** Seconds that it nods or shakes its head for each time, and besides. */
const EACH = 0.6;
const lastsFor = (how: Acts["how"], times = 2) =>
	Math.max(
		LASTS[how]!,
		how === "nod" || how === "shake" ? EACH * times + 0.4 : 0,
	);
/** Metres before somebody at which it has its nose when it does something to them. */
const BEFORE = { nip: 0.3, nuzzle: 0.18, eat: 0.6 };

/** How everything alive in a work is built, by what it is called. */
export function creaturesOf(
	{ props: things }: Pick<Work, "props">,
	props: Registered["props"],
): ReadonlyMap<string, Creature> {
	return new Map(
		things.flatMap(({ id, prop, values = {} }) => {
			const is = own(props, prop)?.lives?.(values);
			return is ? [[id, is] as const] : [];
		}),
	);
}
/** A place on the stage as it lies from the middle of what stands so. */
function from(
	{ at: [x, z], yaw }: { at: Spot; yaw: number },
	[px, pz]: Spot,
	high: number,
): V {
	const [dx, dz] = [px - x, pz - z];
	const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
	return [dx * c - dz * s, high, dx * s + dz * c];
}
/** And the other way round. */
export const onStage = (
	{ at: [x, z], yaw }: { at: Spot; yaw: number },
	[a, , b]: V,
): Spot => [
	x + a * Math.cos(yaw) + b * Math.sin(yaw),
	z - a * Math.sin(yaw) + b * Math.cos(yaw),
];
/** Metres from the middle of its head up to the tips of its ears. */
const EARS = 0.3;
/** What a lens and all who are seen have to keep clear of, where it stands so: its trunk and its neck. */
export function bodyOf(
	{ long: [before, behind], wide, head, muzzle }: Creature,
	stands: { at: Spot; yaw: number },
): Within["stands"] {
	const at = (z: number) => onStage(stands, [0, 0, z]);
	return [
		{ from: at(-behind), to: at(before), wide },
		{
			from: at(before),
			to: at(head[2]),
			wide: wide * 0.45,
			head: head[1] + EARS,
		},
		{ from: at(head[2]), to: at(muzzle[2]), wide: wide * 0.35 },
	];
}

/** Metres along its way from one place at which it is looked for to the next, and to its chest and to its hocks from its middle. */
const [LOOKED, REACH] = [0.2, 0.75];
/**
 * The way on which it gets from where it stands before to where it stands after: the shortest on which it goes through no
 * wall, if there is one.
 */
export function wayThere(
	{ high }: Creature,
	what: string,
	stage: StagePlan,
	[before, after]: readonly [Standing, Standing],
): Path | undefined {
	const [from, to] = [before, after].map((it) => {
		const { at, yaw } = lying(stage, what, it);
		return { x: at[0], z: at[1], yaw };
	});
	const { treads } = stage;
	return pathsOf(from!, to!, turnsIn(high)).find(
		(path) =>
			!treads ||
			alongIt(path).every(({ x, z, yaw }) =>
				[-REACH, 0, REACH].every((k) =>
					isIn(treads, [x + k * Math.sin(yaw), z + k * Math.cos(yaw)]),
				),
			),
	);
}
/** Where it is on such a way, one place after the other. */
export const alongIt = (path: Path) => {
	const many = Math.max(1, Math.ceil(path.total / LOOKED));
	return Array.from({ length: many + 1 }, (_, i) =>
		wayOn(path)((path.total * i) / many),
	);
};

/** What it does in a scene to begin with: nothing, or what it was at when the one before was over. */
export function livesOn(is: Creature, seed: number, last?: Life): Life {
	const act = last?.acts.at(-1);
	return {
		is,
		seed,
		acts: act?.lasts === FOREVER ? [{ ...act }] : [],
		goes: [],
	};
}

/** Puts what is alive into the table of a scene, and says how long each thing takes that it does. */
export function creatures(
	table: Timetable,
	stage: StagePlan,
	tall: (who: string) => number,
) {
	return acted;
	function acted(event: Acts, from: number, before: Standing, quiet: number) {
		const { what, how, asks, sign = "slight" } = event;
		const life = table.lives.get(what)!;
		leaveOff(life, from);
		if (isGoing(how)) return goes(event, how, life, from, before);
		const to = placed(event, life, before);
		if (how === "tap" || how === "paw") {
			const { strikes, lasts } = tapping(event.times ?? 3);
			const begins = from + (asks === undefined ? 0 : HEARS);
			const all = strikes.map((it) => it + begins);
			life.acts.push({ how, from: begins, lasts, strikes: all });
			if (asks === undefined) return begins + lasts;
			const up = all.at(-1)!;
			const ends = Math.max(begins + lasts, up + RISES);
			const foot = onStage(lying(stage, what, before), life.is.foot);
			(table.people.get(asks)!.asks ??= []).push({
				from,
				to: ends,
				up,
				sign,
				foot,
			});
			return ends;
		}
		const { at, times } = event;
		const stays = STAYS[how];
		const lasts = stays ? FOREVER : lastsFor(how, times);
		const of =
			how === "eat" && at !== undefined ? before.holds.get(at) : undefined;
		life.acts.push({
			how,
			from,
			lasts,
			...(to && { to }),
			...(times && { times }),
			...(of !== undefined && { of }),
		});
		if (of !== undefined) {
			const gone = table.turns.get(of) ?? [];
			gone.push({ from: from + TAKEN, to: from + TAKEN + 0.3, much: 1 });
			table.turns.set(of, gone);
		}
		return stays ? Math.max(from + stays, quiet) : from + lasts;
	}
	/** What it was at for as long as nothing else came is over soon after. */
	function leaveOff({ acts }: Life, from: number) {
		const last = acts.at(-1);
		if (last?.lasts === FOREVER) last.lasts = from - last.from + LEAVES;
	}
	function goes(
		event: Acts,
		gait: Goes,
		life: Life,
		from: number,
		before: Standing,
	) {
		const { what, pace = "usual" } = event;
		const after = copied(before);
		done(event, stage, before, after);
		const { high } = life.is;
		const path = wayThere(life.is, what, stage, [before, after])!;
		const { seconds } = paced(gait, path.total, high, PACES[pace]);
		const gone = {
			from,
			to: from + seconds,
			gait,
			pace: PACES[pace],
			path,
			high,
		};
		life.goes.push(gone);
		table.things.get(what)!.push(
			{ from, gone },
			{
				from: gone.to,
				...lying(stage, what, after),
			},
		);
		return gone.to;
	}
	/** Where that is, from its own middle, which it does something to. */
	function placed({ what, how, at }: Acts, { is }: Life, before: Standing) {
		if (at === undefined) return undefined;
		const stands = lying(stage, what, before);
		const person = table.people.has(at);
		const mark = person ? stage.marks[before.at.get(at)!]! : undefined;
		const place =
			mark?.at ??
			(before.at.has(at) || stage.fixtures?.[at]
				? whereOf(at, stage, before).at
				: (stage.marks[at]?.spot ?? stage.places?.[at]?.at))!;
		const eyes = person ? tall(at) : 0.9;
		const high =
			how === "nip" ? 0.8 * eyes : how === "eat" ? 0.72 * eyes : eyes;
		const [x, y, z] = from(stands, place, high);
		const short = BEFORE[how as keyof typeof BEFORE];
		if (!short) return [x, y, z] satisfies V;
		// (Not into them, but right before them on the side where its head is.)
		const [dx, dz] = [is.muzzle[0] - x, is.muzzle[2] - z];
		const part = short / Math.max(short, Math.hypot(dx, dz));
		return [x + dx * part, y, z + dz * part] satisfies V;
	}
}

/** Where it is on a way at a second. */
export function goneAt({ from, gait, pace, path, high }: Gone, t: number) {
	const gone = paced(gait, path.total, high, pace).gone(t - from);
	const { x, z, yaw } = wayOn(path)(gone);
	return { at: [x, z] as Spot, yaw, gone };
}
export function lifeAt({ seed, acts, goes }: Life, t: number): LifeNow {
	const now = goes.find(({ from, to }) => from <= t && t < to);
	return {
		second: t,
		seed,
		rests: 1 - Math.max(0, ...goes.map(({ from, to }) => givenTo(from, to, t))),
		acts: acts.filter(
			({ from, lasts }) => from - 2 < t && t < from + lasts + 2,
		),
		...(now && {
			going: {
				gait: now.gait,
				gone: goneAt(now, t).gone,
				total: now.path.total,
				way: wayOn(now.path),
			},
		}),
	};
}

/** The seconds at which its feet come down: as it strikes with one, and with all of them as it goes. */
export function treadsOf({ acts, goes }: Pick<Life, "acts" | "goes">) {
	const walked = goes.flatMap(({ from, to, gait, pace, path, high }) => {
		const { gone } = paced(gait, path.total, high, pace);
		return landings({ gait, total: path.total }, high).map((it) => {
			// (It never goes back: so it is there between two seconds at which it is not yet and is already.)
			let [a, b] = [0, to - from];
			for (let i = 0; i < 24; i++) {
				const middle = (a + b) / 2;
				if (gone(middle) < it.gone) a = middle;
				else b = middle;
			}
			return from + b;
		});
	});
	return [...acts.flatMap(({ strikes = [] }) => strikes), ...walked].toSorted(
		(a, b) => a - b,
	);
}

export type AsksNow = {
	sign: Sign;
	/** How far they have bent to look at its foot, and how far their head has gone up again: each 0 to 1. */
	bent: number;
	up: number;
	foot: Spot;
};
/** What is seen of whoever asks it something. */
export function asksAt(all: readonly Asks[], t: number): AsksNow | undefined {
	const now = all.find(({ from, to }) => from <= t && t < to);
	if (!now) return undefined;
	const { from, to, up, sign, foot } = now;
	const low = sign === "stoop";
	// (The head goes up at once as the number is there, and all of them, more slowly, when its foot stands again.)
	return {
		sign,
		foot,
		bent:
			gently((t - from) / (low ? 0.9 : 0.6)) *
			(1 - gently((t - up - (low ? 0 : 0.55)) / (to - up - (low ? 0 : 0.55)))),
		up: low ? 0 : gently((t - up + 0.06) / 0.2),
	};
}
