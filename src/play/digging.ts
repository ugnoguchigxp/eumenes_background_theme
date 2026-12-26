/** Digging: stroke by stroke of a shovel a hole comes open, and with the last one what is buried in it is there to be seen. */
import type { PropPlan } from "./registered";
import type { Event, Use } from "./script";
import { shutIn, type Standing } from "./standing";
import type { Lying, Timetable } from "./timetable";

/** Seconds of one stroke; and those in which the shovel is raised before the first, and lowered after the last. */
export const STROKE = 2.7;
export const RAISED = 1;
export const LOWERED = 1.1;
/** So many strokes there are at the least. */
const LEAST = 2;
/**
 * Seconds within a stroke: when its blade strikes the ground, when a foot is on it, when it has been trodden down, from
 * when to when its handle is borne down, so that the ground heaves, when the blade is up with what is on it, when that is
 * flung off, and when all of it has come down again.
 */
export const STROKES = {
	strikes: 0.42,
	treads: 0.8,
	sunk: 1.04,
	bears: 1.14,
	heaved: 1.54,
	up: 1.86,
	flings: 2.14,
	lands: 2.64,
} as const;

/** Seconds that somebody digs who is to do so for that long at the least: in whole strokes. */
export const digLong = (least: number) =>
	RAISED +
	LOWERED +
	STROKE * Math.max(LEAST, Math.ceil((least - RAISED) / STROKE - 1e-9));
/** How many strokes there are in that. */
const strokesIn = (long: number) =>
	Math.round((long - RAISED - LOWERED) / STROKE);
/** Which stroke somebody is at who began `since` seconds ago, and for how long: before the first and after the last they are at the end of none. */
export function strokeAt(since: number, long: number) {
	const t = since - RAISED;
	const stroke = Math.min(
		strokesIn(long) - 1,
		Math.max(0, Math.floor(t / STROKE)),
	);
	return { stroke, at: Math.min(STROKE, Math.max(0, t - stroke * STROKE)) };
}
/** How many strokes a hole comes open in that is so for `long` seconds, from the first of them until all has come down. */
export const strokesTo = (long: number) =>
	Math.round((long - STROKES.lands) / STROKE) + 1;

/** Whether it is a hole to be dug out, and not what one digs with. */
export const isPit = ({ can, uses }: Pick<PropPlan, "can" | "uses">) =>
	can.includes("comeOpen") && !!uses?.includes("dig");
/** Whether a thing is one that this is done to: a top to be wiped, or a hole to be dug; for all else any will do. */
export const suits = (how: Use, plan: PropPlan) =>
	how === "wipe" ? !!plan.wiped : how !== "dig" || isPit(plan);

/**
 * Has the hole come open, stroke by stroke, that somebody digs from then on, for so long; what lies in it is there as the
 * ground heaves for the last time, and what they dig with has earth on it from when it comes up until that is flung off.
 * `lies`: where the hole is.
 */
export function dug(
	{ opens, turns, things }: Pick<Timetable, "opens" | "turns" | "things">,
	{ what, on }: Extract<Event, { do: "use" }>,
	[from, to]: readonly [number, number],
	before: Standing,
	lies: Lying,
) {
	const many = strokesIn(to - from);
	const first = from + RAISED;
	const last = first + (many - 1) * STROKE;
	opens.set(on!, { from: first, to: last + STROKES.lands });
	for (const [inner, stays] of things)
		if (shutIn(inner, before) === on)
			stays.push({ from: last + STROKES.heaved, ...lies, in: on! });
	const { bears, heaved, flings } = STROKES;
	const own = Array.from({ length: many }, (_, i) => {
		const at = first + i * STROKE;
		return [
			{ from: at + bears, to: at + heaved, much: 1 },
			{ from: at + flings - 0.04, to: at + flings + 0.08, much: 0 },
		];
	});
	turns.set(what, [...(turns.get(what) ?? []), ...own.flat()]);
}
