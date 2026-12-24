/**
 * Mountains, worn out of the land by rivers. `mountain(values, seed)` gives the heights; it reads nothing
 * but its own files, and needs no page and no three.js.
 */
import type { Field } from "../field";
import { MASSIF, erode } from "./erosion";
import type { MountainKind } from "./kinds";
import { check, checkMade, type grids } from "./limits";

export { heightAt, type Field } from "../field";
export { MASSIF } from "./erosion";
export { mountainKinds, type MountainKind, type MountainName } from "./kinds";

/** What a mountain is like, and what it is given out on. */
export type Mountain = MountainKind & {
	/**
	 * Metres a side of the square it stands in; MASSIF if not given. It is as if seen from nearer or
	 * farther: a crater, too, keeps its share of the square.
	 */
	metres?: number;
	/** Cells a side; 256 if not given. Of 1024 it takes about a second. */
	cells?: (typeof grids)[number];
};

/**
 * The mountain these values and this seed make, its foot at height 0 all round the square: to the last bit
 * the same each time, but only on the same engine. It is about as high as its `peak`, a cone only as high as
 * its slopes hold. Values that no sound mountain comes of are told of (./limits.ts).
 */
export function mountain(
	{ metres = MASSIF, cells = 256, ...kind }: Mountain,
	seed: number,
): Field {
	check(kind, seed, metres, cells);
	const k = metres / MASSIF;
	const own = {
		...kind,
		peak: kind.peak / k,
		bed: kind.bed / k,
		ice: kind.ice / k,
		step: kind.step / k,
		cap: kind.cap / k,
	};
	const height = erode(own, seed, cells);
	checkMade(height);
	if (k !== 1) for (let i = 0; i < height.length; i++) height[i]! *= k;
	return { cells, metres, height };
}
