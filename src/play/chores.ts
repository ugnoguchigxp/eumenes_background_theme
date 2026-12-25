/** The work of every day: eating something, wiping, stirring what is in a cup, and washing hands or things. */
import type { PropPlan, Spot, StagePlan } from "./registered";
import type { Event, Use } from "./script";
import { whereOf, type Standing } from "./standing";
import type { Lying } from "./timetable";

export type Chore = "eat" | "wipe" | "stir" | "wash";
/** Seconds that each takes. */
export const CHORES: Readonly<Record<Chore, number>> = {
	eat: 4.8,
	wipe: 5.6,
	stir: 4.8,
	wash: 6.4,
};
/** The part of it in which a bite is gone; the others leave all as it was. */
export const BITES: Readonly<Record<Chore, readonly [number, number]>> = {
	eat: [0.33, 0.39],
	wipe: [0, 0],
	stir: [0, 0],
	wash: [0, 0],
};
export const chores = (how: Use): how is Chore => Object.hasOwn(CHORES, how);

/** Whether one can wash in it: it has water in it, or running from it, in its second state. */
export const isBasin = ({ uses, states }: PropPlan) =>
	!!states && !!uses?.includes("wash");

/** Metres by which a cloth goes to one side or the other of what stands where it would wipe, and that it keeps from that. */
const ASIDE = 0.3;
const CLEAR = 0.2;
/** Where a cloth wipes that would lie `at` that place, for somebody who looks that way: there, or beside what stands there. */
function wiped(
	at: Spot,
	yaw: number,
	what: string,
	stage: StagePlan,
	now: Standing,
): Spot {
	const others = [...now.at.keys()]
		.filter((it) => it !== what && !now.people.has(it))
		.map((it) => whereOf(it, stage, now).at);
	const goes = [0, 1, -1].map((to): Spot => [
		at[0] + to * ASIDE * Math.cos(yaw),
		at[1] - to * ASIDE * Math.sin(yaw),
	]);
	const free = ([x, z]: Spot) =>
		Math.min(CLEAR, ...others.map(([a, b]) => Math.hypot(a - x, b - z)));
	return goes.reduce((best, it) => (free(it) > free(best) ? it : best));
}

/**
 * How a thing lies where it is used that somebody has, if they say nothing of what they use it on: a cloth on the table
 * before them, and what they wash in the water there. `down`: how it would lie if they put it down.
 */
export function choreLies(
	{ who, what, how }: Extract<Event, { do: "use" }>,
	before: Standing,
	stage: StagePlan,
	down: (event: Extract<Event, { do: "putDown" }>) => Lying,
): Lying | undefined {
	if (how !== "wipe" && how !== "wash") return undefined;
	const lies = down({ id: "", do: "putDown", who, what });
	const { water } = stage.marks[before.at.get(who)!]!;
	if (how === "wash") return { ...lies, ...water, afloat: false };
	return { ...lies, at: wiped(lies.at, lies.yaw, what, stage, before) };
}
