import type { Atmosphere } from "../../parts/climate/atmosphere";

/** Metres above the survey's nought about which the sea goes up and down here, and how far it does under a half moon, and a full or new one. */
const [MIDDLE, NEAP, SPRING] = [0.5, 2.6, 5.7] as const;
/** So far to the side, of 1, the moon stands at most: where it rises and sets. */
const SIDE = 0.958;

/**
 * How high the sea stands before the island. High water comes some six hours after the moon has stood highest, or lowest:
 * so as it rises, and again as it sets; and it comes over the sands only about the full moon and the new.
 */
export function tideAt({ sky: { moon, month } }: Pick<Atmosphere, "sky">) {
	const side = Math.min(1, (moon[0] / SIDE) ** 2);
	const together = Math.cos(2 * Math.PI * month) ** 2;
	return MIDDLE + (NEAP + (SPRING - NEAP) * together) * (2 * side - 1);
}
