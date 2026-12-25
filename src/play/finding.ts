/** Which of the scenes of a work is seen at a second, and where the next one begins. */
import type { Timetable } from "./timetable";

/** The scene of a second: at the very moment that one ends and another begins, the later. */
export const tableAt = (tables: readonly Timetable[], second: number) =>
	tables.findLast(({ from }) => from <= second) ?? tables[0];

/** Seconds after which a scene has been seen, and not only come to. */
const SEEN = 1;
/**
 * Where the scene after the one at a second begins, or the one before it (`by` -1): that is the scene's own beginning,
 * once it has been seen for a moment. Nothing, if there is nowhere to go.
 */
export function sceneFrom(
	tables: readonly { from: number }[],
	second: number,
	by: 1 | -1,
): number | undefined {
	const i = Math.max(
		0,
		tables.findLastIndex(({ from }) => from <= second),
	);
	const own = tables[i]?.from;
	if (by > 0 || own === undefined) return tables[i + 1]?.from;
	if (second > own + SEEN) return own;
	return tables[i - 1]?.from ?? (second > own ? own : undefined);
}
