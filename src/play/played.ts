/**
 * How far a work has been played, and all that has made the pictures so far: whoever changes the work meanwhile may
 * change only what is still to come. What there is to see at a time follows from the work alone, so that where all of
 * this is the same, every picture up to then is the same.
 */
import { z } from "zod";
import { check, type Judgement } from "./check";
import { madeOf } from "./own-stages";
import type { Registered } from "./registered";
import { name, type Work } from "./script";
import { tableAt } from "./finding";
import type { Timetable } from "./timetable";
import { usedIn } from "./versions";

/** The last beat that has begun, and its scene; without a beat, only how the scene begins has been seen. */
export const playedForm = z.strictObject({
	scene: name,
	beat: name.optional(),
});
export type Played = z.infer<typeof playedForm>;

/** How far a work has been played at a second of it: nothing, at its very beginning. */
export function playedAt(
	tables: readonly Timetable[],
	second: number,
): Played | undefined {
	const table = tableAt(tables, second);
	if (!table || second <= tables[0]!.from) return undefined;
	const last = table.events.findLast(({ from }) => from < second);
	return { scene: table.scene, ...(last && { beat: last.beat }) };
}

/** Whether all that has been played of `before` is in `after` just as it was. */
export function unchanged(
	before: Work,
	after: Work,
	played: Played,
	registered: Registered,
): boolean {
	const past = pastOf(before, played, registered);
	return past !== undefined && past === pastOf(after, played, registered);
}

/** All of a work that its pictures so far have been made of, in letters; nothing, if it has no such scene or beat. */
function pastOf(
	work: Work,
	{ scene: id, beat }: Played,
	registered: Registered,
): string | undefined {
	const last = work.scenes.findIndex((scene) => scene.id === id);
	if (last < 0) return undefined;
	const { beats } = work.scenes[last]!;
	const count =
		beat === undefined ? 0 : beats.findIndex(({ id }) => id === beat) + 1;
	if (beat !== undefined && !count) return undefined;
	const scenes = work.scenes
		.slice(0, last + 1)
		.map((scene, i) =>
			i < last ? scene : { ...scene, beats: beats.slice(0, count) },
		);
	// (Whether they can be played hangs on the whole work: a stage that comes later may have a mark called like somebody.)
	const { scenes: told = [] } = check(work, registered) as Judgement;
	const judged = told.slice(0, last + 1);
	const here = new Set(
		judged.flatMap(({ opening }) => [...(opening?.at.keys() ?? [])]),
	);
	const seen = {
		...work,
		// In the order of the work: a thing that floats has a beat of its own by its place among them.
		cast: work.cast.filter(({ id }) => here.has(id)),
		props: work.props.filter(({ id }) => here.has(id)),
		scenes,
	};
	return JSON.stringify(
		sorted({
			seed: work.seed,
			sound: work.sound,
			stages: scenes.map(({ stage }) => madeOf(work, stage)),
			cast: seen.cast,
			props: seen.props,
			// (A title is in no picture.)
			scenes: scenes.map((scene) => ({ ...scene, title: "" })),
			judged: judged.map(({ opening, other, plays }, i) => ({
				opening:
					opening &&
					Object.values(opening).map((it: Iterable<unknown>) => [...it]),
				other,
				plays: i < last ? plays : Math.min(plays, count),
			})),
			versions: usedIn(seen, registered).map(({ what, name, had, here }) => [
				what,
				name,
				had ?? here,
			]),
		}),
	);
}
/** The same, whatever order its fields were written in. */
function sorted(it: unknown): unknown {
	if (Array.isArray(it)) return it.map(sorted);
	if (typeof it !== "object" || it === null) return it;
	return Object.fromEntries(
		Object.entries(it)
			.toSorted(([a], [b]) => (a < b ? -1 : 1))
			.map(([key, value]) => [key, sorted(value)]),
	);
}
