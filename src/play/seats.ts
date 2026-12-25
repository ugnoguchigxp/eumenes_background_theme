/** Sitting down: on what a stage has for it, or on a thing that is there to sit on; from when to when, and how far off that is. */
import { gently } from "../algorithms/vector";
import { type Road, roadAt } from "./driving";
import {
	known,
	own,
	type Perch,
	type Registered,
	type Seat,
	type Spot,
	type StagePlan,
} from "./registered";
import type { Work } from "./script";
import { type Standing, whereOf } from "./standing";
import type { PersonTrack, Timetable } from "./timetable";
import { facing, gap } from "./ways";

/** How somebody sits: on what, how high that is, and how far behind where they stand its middle is (before it, if less than 0). */
export type Sat = Pick<Seat, "kind"> & {
	on: string;
	high: number;
	back: number;
	/** They draw a wheel before them there once they are down, and put it from them before they get up. */
	steers?: true;
};
/** A seat as things stand: from which marks one gets to it, which way whoever sits there looks, and how far they draw it up. */
export type SeatNow = Sat & {
	by: readonly string[];
	yaw: number;
	draws: number;
};

/** Where one sits on a thing, if one can. */
export const sittable =
	({ props: things }: Pick<Work, "props">, props: Registered["props"]) =>
	(what: string, { fixtures = {} }: StagePlan): Perch | undefined => {
		const built = own(fixtures, what);
		const { prop, values = {} } =
			built ?? things.find(({ id }) => id === what) ?? {};
		return prop === undefined
			? undefined
			: known(props, prop, "prop").sits?.(values);
	};

/** Nothing, if nobody can sit there: on a thing that lies on something, floats or is in somebody's hands nobody does. */
export function seatOf(
	on: string,
	stage: StagePlan,
	now: Standing,
	perchOf: ReturnType<typeof sittable>,
): SeatNow | undefined {
	const { marks, fixtures = {} } = stage;
	const seat = own(stage.seats ?? {}, on);
	if (seat) {
		const { by, kind, at, high = 0 } = seat;
		const mark = marks[by]!;
		const [from, to] =
			kind === "chair"
				? [at, mark.at]
				: [mark.at, kind === "edge" ? at : mark.spot];
		return {
			on,
			kind,
			high,
			by: [by],
			yaw: facing(from, to, 0),
			back: gap(mark.at, at) * (kind === "edge" ? -1 : 1),
			draws: 0,
		};
	}
	const built = own(fixtures, on);
	if (!built && !now.at.has(on)) return undefined;
	const perch = perchOf(on, stage);
	if (!perch || now.wears.has(on) || now.toppled.has(on)) return undefined;
	if ([...now.holds.values()].includes(on)) return undefined;
	const { at, by, afloat, high: raised = 0 } = whereOf(on, stage, now);
	if (afloat || raised) return undefined;
	const mark = marks[by[0]]!.at;
	return {
		on,
		kind: "chair",
		high: perch.high,
		// (There is one side from which one sits down on it.)
		by: [by[0]],
		yaw: facing(at, mark, 0),
		back: gap(at, mark) - perch.ahead,
		draws: built?.draws ?? 0,
		...(perch.steers && { steers: true }),
	};
}
/**
 * Metres from where somebody sits to what they get at, and at the least how far before them and how high it is; or how
 * far behind them it may be if it is so far aside.
 */
const REACHES = { far: 0.95, ahead: 0.1, high: 0.3, behind: 0.2, aside: 0.3 };
/** Whether somebody who sits gets at what lies there; `mark`: where they stood. */
export function handy(
	{ kind, yaw, back, draws }: SeatNow,
	mark: Spot,
	{ at, high = 0 }: { at: Spot; high?: number },
): boolean {
	const [x, z] = [at[0] - mark[0], at[1] - mark[1]];
	const ahead =
		x * Math.sin(yaw) + z * Math.cos(yaw) + Math.max(0, back) - draws;
	const aside = x * Math.cos(yaw) - z * Math.sin(yaw);
	return (
		(ahead > REACHES.ahead ||
			(ahead > -REACHES.behind && Math.abs(aside) > REACHES.aside)) &&
		Math.hypot(ahead, aside) < REACHES.far &&
		// (On a chair nobody gets down to the ground.)
		(kind !== "chair" || high > REACHES.high)
	);
}
/** All that one can sit on in a scene as things stand. */
export const seatsIn = (
	stage: StagePlan,
	now: Standing,
	perchOf: ReturnType<typeof sittable>,
) =>
	[
		...Object.keys(stage.seats ?? {}),
		...Object.keys(stage.fixtures ?? {}),
		...now.at.keys(),
	].filter((it) => seatOf(it, stage, now, perchOf) !== undefined);

/** Seconds in which one sits down, draws the seat up, and gets up again. */
const DOWN = { chair: 1.9, edge: 3.2, floor: 2.6 } as const;
const DRAWS = 1.3;
const UP = { chair: 1.7, edge: 3, floor: 2.4 } as const;

/** From when to when somebody sits: when they are down, begin to draw the seat up and have done so; and the same the other way about. */
export type Sits = Sat & {
	yaw: number;
	from: number;
	down: number;
	drawn: number;
	/** Metres that they draw it up. */
	draws: number;
	/** From when on they drive. */
	drives?: number;
	rises?: number;
	returned?: number;
	up?: number;
};

/** Whether somebody has sat down by the end of what they have been given to do, and does not get up. */
export const sitting = ({ sits }: PersonTrack) => {
	const last = sits?.at(-1);
	return last && last.rises === undefined ? last : undefined;
};

/** Metres before those who sit next to each other at which one hands the other something. */
const AHEAD = 0.28;
/** How far before two of them that is on the stage, if either sits. */
export function aheadOf(two: readonly PersonTrack[]): Spot | undefined {
	const sit = two.flatMap((it) => sitting(it) ?? []);
	const sum = (of: (yaw: number) => number) =>
		sit.reduce((all, { yaw }) => all + (AHEAD * of(yaw)) / two.length, 0);
	return sit.length ? [sum(Math.sin), sum(Math.cos)] : undefined;
}

/** Has people sit down and get up: each says when that is over. */
export function sitter(
	table: Timetable,
	turned: (who: string, when: number, yaw: number, at: Spot) => number,
) {
	const slides = (
		on: string,
		from: number,
		to: number,
		by: number,
		yaw: number,
	) => {
		const stays = table.things.get(on);
		const last = stays?.at(-1);
		if (!by || !last || !("at" in last)) return;
		const [x, z] = last.at;
		const at: Spot = [x + by * Math.sin(yaw), z + by * Math.cos(yaw)];
		stays!.push({ ...last, from, at, was: last.at, until: to });
	};
	return {
		sits(
			who: string,
			{ on, kind, high, back, yaw, draws, steers }: SeatNow,
			from: number,
			at: Spot,
		) {
			const begins = turned(who, from, yaw, at);
			const down = begins + DOWN[kind];
			const drawn = down + (draws || steers ? DRAWS : 0);
			const track = table.people.get(who)!;
			(track.sits ??= []).push({
				on,
				kind,
				high,
				back,
				yaw,
				draws,
				...(steers && { steers }),
				from: begins,
				down,
				drawn,
			});
			slides(on, down, drawn, draws, yaw);
			return drawn;
		},
		/** At once, if they do not sit. */
		rises(who: string, from: number) {
			const last = sitting(table.people.get(who)!);
			if (!last) return from;
			last.rises = from;
			last.returned = from + (last.draws || last.steers ? DRAWS : 0);
			last.up = last.returned + UP[last.kind];
			slides(last.on, from, last.returned, -last.draws, last.yaw);
			return last.up;
		},
	};
}

/** How somebody sits at a time. */
export type SatNow = Sat & {
	/** How far they have sat down, 0 to 1, as time goes; and whether they are getting up. */
	how: number;
	rises?: true;
	/** Metres that the seat is drawn up, and how far they are with that, 0 to 1, as time goes. */
	draws: number;
	drawn: number;
	/** How near the wheel is, 0 to 1, as time goes; and, once they have driven off, the road. */
	wheel?: { near: number; road?: Road };
};
export function satAt({ sits }: PersonTrack, t: number): SatNow | undefined {
	const now = sits?.findLast(({ from }) => from <= t);
	if (!now || t >= (now.up ?? Infinity)) return undefined;
	const {
		on,
		kind,
		high,
		back,
		draws,
		steers,
		drives,
		from,
		down,
		drawn,
		rises,
		returned,
		up,
	} = now;
	const part = (a: number, b: number) =>
		b > a ? Math.max(0, Math.min(1, (t - a) / (b - a))) : t < a ? 0 : 1;
	const gets = rises !== undefined && t >= rises;
	const near = gets ? 1 - part(rises, returned!) : part(down, drawn);
	const goes = drives !== undefined && t >= drives;
	return {
		on,
		kind,
		high,
		back,
		how: gets ? 1 - part(returned!, up!) : part(from, down),
		...(gets && { rises: gets }),
		draws,
		drawn: draws ? near : 0,
		...(steers && {
			wheel: {
				near,
				...(goes && { road: roadAt(t - drives, (rises ?? Infinity) - t) }),
			},
		}),
	};
}
/** Where somebody is who has drawn their seat up: so far before the mark. */
export const drawnUp = (
	{ draws, drawn }: SatNow,
	[x, z]: Spot,
	yaw: number,
): Spot => {
	const far = draws * gently(drawn);
	return [x + far * Math.sin(yaw), z + far * Math.cos(yaw)];
};

/** Metres from what somebody sits on up to their eyes, of the metres that these are over the ground as they stand. */
const OVER = 0.49;
/** How high their eyes are over the ground, `eyes` as they stand, once they sit so high; as they stand, if they do not. */
export const eyesAt = (eyes: number, sits: number | undefined) =>
	sits === undefined ? eyes : Math.min(eyes, sits + OVER * eyes);
/** Over which place of the stage somebody's head is, and how high their eyes are over the ground there: `eyes` as they stand. */
export function headOf(
	{ at, yaw, sits }: { at: Spot; yaw: number; sits?: SatNow },
	eyes: number,
): { at: Spot; eyes: number } {
	if (!sits) return { at, eyes };
	const down = gently(sits.how);
	const back = down * Math.max(0, sits.back);
	return {
		at: [at[0] - back * Math.sin(yaw), at[1] - back * Math.cos(yaw)],
		eyes: eyes + (eyesAt(eyes, sits.high) - eyes) * down,
	};
}
