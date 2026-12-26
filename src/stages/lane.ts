/** The ways of a stage whose marks stand in a row along x, with room to walk before them. */
import type { StagePlan } from "../play";

type Spot = StagePlan["marks"][string]["at"];

/** Metres along the row over which one steps out into the lane and back. */
const STEP = 0.5;
/** So much of the way out to the lane does one go who only changes places with a neighbour. */
const BOW = 0.25;
/** Metres of a lane with bends in it that are gone straight on. */
const STRAIGHT = 3;

/**
 * From every mark to every other by a lane along x at `z`, so that nobody has to pass through whoever stands between.
 * (Were the way to a neighbour straight, one place after the other would be the shortest way along the row.) A lane that
 * bends is told by where it lies at each x.
 */
export function lane(
	marks: StagePlan["marks"],
	z: number | ((x: number) => number),
): StagePlan["ways"] {
	const lies = typeof z === "number" ? () => z : z;
	/** The places between two of the lane, both of them with it. */
	const along = (from: number, to: number): Spot[] => {
		const many =
			typeof z === "number"
				? 1
				: Math.max(1, Math.ceil((to - from) / STRAIGHT));
		return Array.from({ length: many + 1 }, (_, i): Spot => {
			const x = from + ((to - from) * i) / many;
			return [x, lies(x)];
		});
	};
	const row = Object.entries(marks).sort(([, a], [, b]) => a.at[0] - b.at[0]);
	return row.flatMap(([a, { at: from }], i) =>
		row.slice(i + 1).map(([b, { at: to }]) => {
			const by: Spot[] =
				to[0] - from[0] > 2 * STEP
					? along(from[0] + STEP, to[0] - STEP)
					: [
							[
								(from[0] + to[0]) / 2,
								((from[1] + to[1]) / 2) * (1 - BOW) +
									lies((from[0] + to[0]) / 2) * BOW,
							],
						];
			return { between: [a, b] as const, by };
		}),
	);
}
