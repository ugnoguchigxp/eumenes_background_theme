import { listed, positive, seeded, within } from "../limits";
import type { DuneKind } from "./kinds";

/** Cells a side: the sums go by the bits of a cell's number, and on fewer the crests are blunt. */
export const grids = [128, 256, 512, 1024] as const;
/** Cells from crest to crest that the swells' shapes are drawn at, at least. */
export const FINE = 10;
const MANY = 8;

/** Stops what no dunes would come of. */
export function check(kind: DuneKind, seed: number) {
	const { metres, cells, lean, swells } = kind;
	positive("metres", metres);
	seeded(seed);
	if (!grids.some((grid) => grid === cells))
		throw new RangeError(`cells is one of ${grids.join(", ")}, not ${cells}`);
	within("lean", lean, 0, 1);
	listed("swells", swells, 1, MANY);
	for (const { length, high, uneven, horns, wander } of swells) {
		within("a swell's length", length, (metres / cells) * FINE, metres / 2);
		// (Sand banked up any higher than this has filled the hollows.)
		within("a swell's high", high, 0, length * 0.3);
		within("uneven", uneven, 0, 1);
		within("horns", horns, 0, 3);
		within("wander", wander, 0, 4);
	}
}
/** Stops land with a place that no sand came to. */
export function checkMade(height: Float32Array) {
	if (!height.every((y) => y >= 0 && y < Infinity))
		throw new RangeError(
			"the crests run so far ahead that sand is missing between them: smaller horns or wander helps",
		);
}
