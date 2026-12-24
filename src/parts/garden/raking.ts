import { randomOf } from "../random";
import { mix } from "../vector";
import { rake } from "./kinds";

/**
 * How the sand of a court may be raked: in rows along the veranda, in long waves, in high surf with a rake whose teeth
 * stand far apart, in raked bands between smooth ones, in scales as the sea is drawn on old stuffs, and in squares whose
 * lines go by turns along the veranda and away from it.
 */
export const beds = [
	"rows",
	"waves",
	"surf",
	"bands",
	"scales",
	"checks",
] as const;
export type Bed = (typeof beds)[number];

/** Rows may run in waves; scales and squares are drawn anew one by one. */
export const patterns = { rows: 0, scales: 1, checks: 2 } as const;
export type Raking = {
	pattern: keyof typeof patterns;
	/** Metres from line to line. */
	apart: number;
	/** The rows' two waves: metres that they go out by, and radians a metre along the veranda; and where they begin. */
	swell: readonly [high: number, turns: number, high: number, turns: number];
	from: readonly [number, number];
	/** Metres from one raked band to the next, and how much of that is smooth: 0 none. */
	band: readonly [every: number, smooth: number];
	/** Metres of a scale's round or of a square. */
	size: number;
	/** Metres of rings round what lies in the sand. */
	rings: number;
};
/** A bed of that sort as a court with that number has it: no two are raked quite alike. */
export function rakingOf(bed: Bed, seed: number): Raking {
	const random = randomOf(seed, 419);
	const of = (least: number, most: number) => mix(least, most, random());
	// Lines that run away from the veranda go by as one walks: half a line at each of 24 pictures a second, they would seem to go back.
	const wide = bed === "scales" || bed === "checks";
	const plain: Raking = {
		pattern: "rows",
		apart: rake.apart * (wide ? of(1.6, 2) : of(1, 1.25)),
		swell: [0, 0, 0, 0],
		from: [of(0, 6.28), of(0, 6.28)],
		band: [1, 0],
		size: 1,
		rings: rake.rings * rake.apart,
	};
	if (bed === "waves")
		return {
			...plain,
			swell: [of(0.32, 0.5), of(0.5, 0.75), of(0.1, 0.2), of(1.2, 1.7)],
		};
	if (bed === "surf")
		return {
			...plain,
			apart: rake.apart * of(3, 4),
			swell: [of(0.7, 1), of(0.55, 0.75), of(0.18, 0.3), of(1.4, 1.9)],
			rings: rake.apart * 9,
		};
	if (bed === "bands") return { ...plain, band: [of(1.5, 2.3), of(0.4, 0.55)] };
	if (bed === "scales")
		return { ...plain, pattern: "scales", size: of(0.95, 1.5) };
	if (bed === "checks")
		return { ...plain, pattern: "checks", size: of(1.3, 2.05) };
	return plain;
}
