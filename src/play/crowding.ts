/** Whether there is room for all that stands at one mark, and for what lies on a table there. */
import type { Fault } from "./check";
import type { Known } from "./doable";
import { placeOf, type StagePlan } from "./registered";
import type { Event } from "./script";
import { insideOf, type Standing } from "./standing";
import { said, type Said } from "./wrong";

/** What an event makes of whoever it is cast at, if it makes a thing of them. */
export const becomes = (event: Event) =>
	(event.do === "cast" && event.into) || [];

/** In metres, as whoever asked for it reads it. */
export const inMetres = (all: readonly number[]) =>
	all.map((much) => much.toFixed(2)).join(" × ");
/** Of two things at one mark, how the one lies on the other: not at all if they are in each other's way, and `wrong` if it is too large for that. */
function borne(
	[one, other]: readonly [string, string],
	{ can, sits, room, lost }: Known,
	stage: StagePlan,
	/** Those that stood there as the scene began: under what somebody turns into nothing comes to lie. */
	bears: Standing["bears"],
): { wrong?: Said } | undefined {
	const [table, on] = bears.has(one) ? [one, other] : [other, one];
	const top = bears.get(table);
	// (Whoever has a chair and a table at one mark means it to stand at that, and not on it.)
	if (!top || lost.has(on) || !can(on).includes("pickUp") || sits(on, stage))
		return undefined;
	const [wide, , deep] = room(on)?.size ?? [0, 0, 0];
	if (wide <= top.wide && deep <= top.deep) return {};
	const [size, most] = [inMetres([wide, deep]), inMetres([top.wide, top.deep])];
	return { wrong: said("overhangs", [on, table, size, most]) };
}
/** A mark has room for one person and one thing, and for another on that if it is a table; a place for one thing: tells of all that are at one with another, but not of those `before`. */
export function crowded(
	now: Standing,
	known: Known,
	scene: string,
	faults: Fault[],
	{
		before,
		events,
		stage,
	}: { before?: Standing; events?: readonly Event[]; stage: StagePlan },
) {
	const { cast, things } = known;
	const pairs = (standing: Standing) => {
		const { at, holds, wears, keeps } = standing;
		const held = new Set([...holds.values(), ...wears.keys(), ...keeps.keys()]);
		return [cast, things].flatMap((all) =>
			all
				.filter(
					(id) =>
						at.has(id) && !held.has(id) && insideOf(id, standing) === undefined,
				)
				.flatMap((id, i, there) =>
					there
						.slice(0, i)
						.filter((other) => at.get(other) === at.get(id))
						// (What is behind whoever is there is in the way of nothing before them.)
						.filter(
							(other) => standing.backs.has(id) === standing.backs.has(other),
						)
						// (A rug is in the way of nothing but another.)
						.filter(
							(other) => standing.rugs.has(id) === standing.rugs.has(other),
						)
						// (Nor is a hole in the way of what lies beside it.)
						.filter(
							(other) => standing.pits.has(id) === standing.pits.has(other),
						)
						.map((other) => ({ id, other, mark: at.get(id)! })),
				),
		);
	};
	const old = new Set(
		before && pairs(before).map((pair) => JSON.stringify(pair)),
	);
	for (const pair of pairs(now)) {
		if (old.has(JSON.stringify(pair))) continue;
		const { id, other, mark } = pair;
		const event = events?.findLast(
			(event) =>
				("who" in event && [id, other].includes(event.who ?? "")) ||
				("what" in event && [id, other].includes(event.what)) ||
				[id, other].includes(`${becomes(event)}`),
		);
		// (What is put down may lie somewhere else that is as near.)
		const at = event?.do === "putDown" && now.at.get(event.who);
		const taken = things.map((it) => now.at.get(it));
		const free = at
			? Object.keys(stage.places ?? {}).filter(
					(it) => placeOf(stage, it)!.by.includes(at) && !taken.includes(it),
				)
			: [];
		const lies = things.includes(id)
			? borne([id, other], known, stage, now.bears)
			: undefined;
		if (lies) {
			const { wrong } = lies;
			if (wrong) faults.push({ step: 3, of: event?.id ?? scene, ...wrong });
			continue;
		}
		const wrong = said(
			"crowded",
			[other, id, mark],
			free.length ? free : undefined,
		);
		faults.push({ step: 4, of: event?.id ?? scene, ...wrong });
	}
}
