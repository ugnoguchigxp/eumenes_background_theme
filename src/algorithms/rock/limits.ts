import { both, counted, positive, seeded, within } from "../limits";
import type { RockForm } from "./kinds";
import type { RockShape } from "./shape";

type Pair = readonly [number, number];
/** How high and deep the blocks of a heap may be, for a width of 1. */
const HEAPED_HIGH: Pair = [0.35, 2];
const HEAPED_DEEP: Pair = [0.4, 2];
/** The least of a rock that is seen above the ground, for a width of 1. */
const SEEN = 0.02;

/** Both of a least and a most, in their order. */
function between(what: string, pair: Pair, [low, high]: Pair) {
	both(what, pair, low, high);
	if (pair[0] > pair[1])
		throw new RangeError(`${what} is the least and then the most, not ${pair}`);
}
/** The same for how many there are of something. */
function betweenCounts(what: string, pair: Pair, [low, high]: Pair) {
	between(what, pair, [low, high]);
	for (const end of pair) counted(what, end, low, high);
}

/** Stops what no sound rock would come of: beyond, it is cut away to nothing, or shows its inside. */
export function check(
	{ chips, bite, lean, high, deep, worn, beds }: RockForm,
	seed: number,
	metres: number,
	heap?: Pair,
) {
	positive("metres", metres);
	seeded(seed);
	// (In a heap, blocks with fewer chips run out to spikes, and flat ones lie wholly in the ground.)
	counted("chips", chips, heap ? 3 : 0, 40);
	between("bite", bite, [0, heap ? 0.5 : 0.65]);
	within("lean", lean, 0, 0.8);
	between("high", high, heap ? HEAPED_HIGH : [0.2, 3]);
	between("deep", deep, heap ? HEAPED_DEEP : [0.3, 3]);
	// No wider than half of what it is worn off, and not at all off beds: they would come apart.
	within("worn", worn, 0, beds ? 0 : Math.min(0.5, high[0], deep[0]));
	if (beds) {
		betweenCounts("beds.count", beds.count, [1, 12]);
		within("beds.step", beds.step, 0, 0.25);
		within("beds.dip", beds.dip, 0, 0.5);
	}
	if (heap) betweenCounts("heap", heap, [2, 20]);
}

/** Stops a rock that has nothing left to stand on, as values within their ranges may still come to together. */
export function checkMade({ foot, triangles, high }: RockShape) {
	if (foot.length < 3 || !triangles.length || !(high > SEEN))
		throw new RangeError(
			"nothing is left of the rock above its foot (fewer chips, less lean or a higher rock helps)",
		);
}
