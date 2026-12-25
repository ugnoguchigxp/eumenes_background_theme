/**
 * The way that lightning takes from one place to another: halved again and again, each middle put a little aside, with
 * branches that leave it and end in the air.
 */
import { placed, seeded, within } from "../limits";
import { randomOf } from "../random";
import { add, length, mix, scale, sub, unit, type V } from "../vector";

export type Bolt = {
	/** From where it leaps to where it strikes: metres. */
	from: V;
	to: V;
	/** How many branches leave it; 5 if it is not said. */
	branches?: number;
	/** How far it is thrown aside, for its length: 0 is a straight line, and 0.16 usual. */
	rough?: number;
};
/** One line of it, from place to place; `thick` at its beginning, the whole of it being 1, and `ends` at its end. */
export type Streak = { line: V[]; thick: number; ends: number };

/** So many times it is halved, and a branch of it. */
const HALVED = 6;
const BRANCH = 4;
/** How rough a branch is, and how thick where it leaves. */
const BRANCHED = { rough: 0.18, thick: 0.42 };

function halved(
	a: V,
	b: V,
	times: number,
	rough: number,
	chance: () => number,
) {
	if (!times) return [a];
	const t = mix(0.42, 0.58, chance());
	const aside = 2 * rough * length(sub(b, a));
	const off: V = [chance() - 0.5, chance() - 0.5, chance() - 0.5];
	const middle = add(add(a, sub(b, a), t), off, aside);
	const out: V[] = [
		...halved(a, middle, times - 1, rough, chance),
		...halved(middle, b, times - 1, rough, chance),
	];
	return out;
}

/** The first streak is the bolt itself, all the way; the others are its branches. The same values and seed give the same. */
export function bolt(
	{ from, to, branches = 5, rough = 0.16 }: Bolt,
	seed: number,
): Streak[] {
	seeded(seed);
	for (const v of [...from, ...to]) placed("a place of the bolt", v);
	within("branches", branches, 0, 40);
	within("rough", rough, 0, 0.5);
	const chance = randomOf(seed, 5);
	const line = [...halved(from, to, HALVED, rough, chance), to];
	const way = unit(sub(to, from));
	const out: Streak[] = [{ line, thick: 1, ends: 1 }];
	for (let k = 0; k < Math.round(branches); k++) {
		const at = line[Math.floor(mix(0.12, 0.87, chance()) * line.length)]!;
		const left = length(sub(to, at));
		// (They go on as it does, and rather down than up; the nearer to its end, the shorter.)
		const aside: V = [chance() - 0.5, chance() - 0.55, chance() - 0.5];
		const end = add(
			add(at, way, left * mix(0.25, 0.55, chance())),
			scale(aside, 0.3 * length(sub(to, from))),
		);
		out.push({
			line: [...halved(at, end, BRANCH, BRANCHED.rough, chance), end],
			thick: BRANCHED.thick,
			ends: 0,
		});
	}
	return out;
}
