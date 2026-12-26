/** What a veil may be, in numbers and names alone; ./index.ts draws it. */
import type { Values } from "../../algorithms/values";
import type { PropPlan } from "../../play/registered";

/** Metres that it is wide, from the fold on top of the head to its hem before a face, and from there to the one behind. */
export const WIDE = 0.68;
export const FORE = 0.42;
export const BACK = 0.44;
/** Metres that it is wide, high and deep as it lies folded, on hands or on a table. */
export const FOLDED = [0.4, 0.05, 0.2] as const;
/** Metres below a chin at which its hem hangs; above it, with one that ends at the lips. */
export const LOW = { lips: -0.02, chin: 0.03, chest: 0.16 } as const;

/** What may be asked of one. */
export const asks = {
	long: {
		means:
			"how far down it hangs before a face: over the lips, so that all of a beard comes out under it, to just below the chin, or over the breast",
		usual: "chin",
		of: ["lips", "chin", "chest"],
	},
	colour: {
		means: "what colour it is",
		usual: "white",
		of: ["white", "cream", "grey", "red"],
	},
} as const satisfies Values;

export const veil: PropPlan = {
	version: 2,
	means:
		"A veil of thin cloth that hides a face: folded as long as it lies on both hands or on something, and over the head and before the face of whoever has it on; there it can be lifted off the face, and lowered again. Nobody can have one on over a hat",
	can: ["pickUp", "putDown"],
	alike: true,
	wears: "face",
	uses: ["put-on", "take-off", "lower", "lift"],
	states: ["lowered", "raised"],
	values: asks,
	room: () => ({ size: FOLDED }),
};
