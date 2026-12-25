/** The work of every day: eating something, wiping, stirring what is in a cup, washing hands or things, writing, and mending. */
import type { Mark, PropPlan, Spot, StagePlan, Tabletop } from "./registered";
import type { Event, Use } from "./script";
import { whereOf, type Standing } from "./standing";
import type { Lying } from "./timetable";
import { gap } from "./ways";

export type Chore = "eat" | "wipe" | "stir" | "wash" | "write" | "mend";
/** Seconds that each takes, at a table. */
export const CHORES: Readonly<Record<Chore, number>> = {
	eat: 4.8,
	wipe: 6.4,
	stir: 5.6,
	wash: 7.2,
	write: 7.6,
	mend: 7.2,
};
/** The part of it in which a bite is gone; the others leave all as it was. */
export const BITES: Readonly<Record<Chore, readonly [number, number]>> = {
	eat: [0.33, 0.39],
	wipe: [0, 0],
	stir: [0, 0],
	wash: [0, 0],
	write: [0, 0],
	mend: [0, 0],
};
export const chores = (how: Use): how is Chore => Object.hasOwn(CHORES, how);
/** Up to so many metres one has to get right down to a thing; and seconds that this takes them, and as many up again. */
const LOW = 0.4;
const DOWN = { table: 1.6, ground: 2.5 };
/** Seconds in which somebody bends to where they do it. */
export const bendsIn = (lies: Lying) =>
	DOWN[(lies.high ?? lies.top ?? 0) < LOW ? "ground" : "table"];
/** Seconds that it takes there, all in all. */
export const choreLong = (how: Chore, lies: Lying | undefined) =>
	CHORES[how] + (lies ? 2 * (bendsIn(lies) - DOWN.table) : 0);

/** Whether one can wash in it: it has water in it, or running from it, in its second state. */
export const isBasin = ({ uses, states }: PropPlan) =>
	!!states && !!uses?.includes("wash");

/**
 * Metres by which a cloth goes to one side or the other of what stands where it would wipe, that it keeps from that, and
 * that it is before somebody at the most: nobody lies on a table to wipe it.
 */
const ASIDE = 0.3;
const CLEAR = 0.26;
const AHEAD = 0.48;
/** Metres from the end of a table to the middle of a cloth, at the least. */
const WITHIN = 0.1;
/** Where a cloth wipes, for somebody at that mark who looks that way: before them, or beside what stands there, and on the `table` if there is one. */
function wiped(
	{ at: [x, z], spot, wipes = spot }: Mark,
	yaw: number,
	others: readonly Spot[],
	table?: Tabletop,
): Spot {
	const aside = table
		? Math.min(ASIDE, Math.max(0, table.aside - WITHIN))
		: ASIDE;
	const [dx, dz] = [wipes[0] - x, wipes[1] - z];
	const near = Math.min(1, AHEAD / Math.hypot(dx, dz));
	const goes = [0, 1, -1].map((to): Spot => [
		x + near * dx + to * aside * Math.cos(yaw),
		z + near * dz - to * aside * Math.sin(yaw),
	]);
	const free = (it: Spot) =>
		Math.min(CLEAR, ...others.map((other) => gap(it, other)));
	return goes.reduce((best, it) => (free(it) > free(best) ? it : best));
}

/**
 * How a thing lies where it is used that somebody has, if they say nothing of what they use it on: a cloth on the table
 * before them, what they write with there or on the ground, and what they wash in the water there. `down`: how it would lie if they put it down.
 */
export function choreLies(
	{ who, what, how }: Extract<Event, { do: "use" }>,
	before: Standing,
	stage: StagePlan,
	down: (event: Extract<Event, { do: "putDown" }>) => Lying,
): Lying | undefined {
	if (how !== "wipe" && how !== "wash" && how !== "write") return undefined;
	const lies = down({ id: "", do: "putDown", who, what });
	const mark = stage.marks[before.at.get(who)!]!;
	if (how === "wash") return { ...lies, ...mark.water, afloat: false };
	const others = [...before.at.keys()]
		.filter(
			(it) => it !== what && !before.people.has(it) && !before.bears.has(it),
		)
		.map((it) => whereOf(it, stage, before).at);
	const [, table] =
		[...before.bears].find(
			([it]) => before.at.get(it) === before.at.get(who),
		) ?? [];
	return { ...lies, at: wiped(mark, lies.yaw, others, table) };
}
