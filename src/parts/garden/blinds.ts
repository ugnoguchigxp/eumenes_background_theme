import { randomOf } from "../random";
import { mix } from "../vector";
import { tube, works, type Works } from "../works/shape";
import { posts } from "./built";
import { joiner } from "./joiner";
import { type Place, veranda } from "./kinds";

/** Metres: how far below the beam a blind is let down, how thick what is rolled up of it is, and how far in from the posts it ends. */
const DOWN = [0.3, 0.5] as const;
const ROLL = 0.042;
const IN = 0.16;

/**
 * Blinds of split bamboo between a veranda's outer posts, rolled up so far that one looks out under them; none between
 * the first two or the last two, where a lantern hangs.
 */
export function blindsOf(place: Place, seed: number): Works {
	const out = works();
	const { put } = joiner(out, place);
	const random = randomOf(seed, 547);
	const all = posts();
	const [top, away] = [veranda.beam, -0.34];
	for (const [k, from] of all.entries()) {
		if (!k || k > all.length - 3) continue;
		const [a, b] = [from + IN, all[k + 1]! - IN];
		const low = top - mix(...DOWN, random());
		const middle = (top - 0.004 + low) / 2;
		// (Its strips lie level, as the grain does; the knots' lines across them are the threads that hold them.)
		put([a, middle, away], [b, middle, away], [top - 0.004 - low, 0.012], {
			stuff: "bamboo",
			shade: 0.8,
			seed: k + 3,
		});
		tube(
			out,
			[
				[place(a - 0.03, low - ROLL + 0.004, away), ROLL],
				[place(b + 0.03, low - ROLL + 0.004, away), ROLL],
			],
			{ stuff: "plank", shade: 1.02, seed: k + 9, sides: 9 },
		);
		// The cords that hold it, a little before it.
		for (const share of [0.14, 0.5, 0.86]) {
			const right = mix(a, b, share);
			put(
				[right, top - 0.01, away + 0.064],
				[right, low - 0.13, away + 0.064],
				[0.012, 0.022],
				{ stuff: "rope", shade: 0.7, seed: 4 },
				[0, 0, 1],
			);
		}
	}
	return out;
}
