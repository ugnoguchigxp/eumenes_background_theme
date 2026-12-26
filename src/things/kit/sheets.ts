/** What pictures on screens are drawn on (./pictures.ts, ./desks.ts), and lines of writing on it. */
import type { Flat } from "../../algorithms/solid";
import type { StuffName } from "../../parts/household/kinds";

export type Lit = Extract<StuffName, `lit-${string}`>;

/** Pictures are drawn on a sheet that goes from 0 to `w` and from 0 to `h`, its foot at 0. */
export type Sheet = {
	w: number;
	h: number;
	/** A length that goes with how large the picture is, upright or not. */
	u: number;
	chance: () => number;
	/** `layer`: how many of the others it lies on. */
	flat(stuff: Lit, layer: number, places: readonly Flat[], name?: string): void;
	box(stuff: Lit, layer: number, a: Flat, b: Flat, name?: string): void;
	/** A line from place to place, so broad. */
	drawn(
		stuff: Lit,
		layer: number,
		places: readonly Flat[],
		broad: number,
	): void;
	/** Colours that go over into one another on what has a name. */
	wash(name: string, stuff: Lit, from: Flat, to: Flat): void;
};

/** A line of writing: words, each a bar, from `x` on for so far at the most. */
export function words(
	{ box, chance }: Sheet,
	layer: number,
	[x, y]: Flat,
	far: number,
	tall: number,
	colours: readonly Lit[],
	full = 1,
) {
	const end = x + far * full;
	for (let at = x; at < end - tall;) {
		const long = Math.min(end - at, tall * (1.4 + 4.2 * chance()));
		const colour = colours[Math.floor(chance() * colours.length)]!;
		box(colour, layer, [at, y], [at + long, y + tall * 0.62]);
		at += long + tall * 0.55;
	}
}
