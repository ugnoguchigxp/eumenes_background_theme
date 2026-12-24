/** What a recipe is, and how what a command line asks of one is read. */
import type { Hands } from "./kit";

/** What a value is if nothing else is asked for, and how far it may go. */
export type Value = readonly [usual: number, least: number, most: number];
export type Recipe<V extends Record<string, Value> = Record<string, Value>> = {
	/** Metres, unless their name says otherwise. */
	values: V;
	/** The seed if none is given: what else chance decides. */
	seed: number;
	/** What the finished file may come to. */
	limits: { kilobytes: number; triangles: number };
	/** Puts the thing together out of the shapes of src/algorithms and of the parts. The same values and seed make the same. */
	make: (
		values: { [K in keyof V]: number },
		seed: number,
		hands: Hands,
	) => void;
};
export const recipe = <const V extends Record<string, Value>>(own: Recipe<V>) =>
	own as unknown as Recipe;

/** The values and the seed that `--name=number` of a command line give; what the recipe has no such value of, or is out of its range, is told of. */
export function asked(
	{ values, seed }: Pick<Recipe, "values" | "seed">,
	options: readonly string[],
) {
	const own = Object.fromEntries(
		Object.entries(values).map(([name, [usual]]) => [name, usual]),
	);
	let from = seed;
	for (const option of options) {
		const [name, text] = option.replace(/^--/, "").split("=") as [
			string,
			string?,
		];
		const value = text?.trim() ? Number(text) : Number.NaN;
		if (name === "seed") {
			if (!Number.isSafeInteger(value))
				throw new Error(`--seed is a whole number, not ${text}`);
			from = value;
			continue;
		}
		const range = Object.hasOwn(values, name) ? values[name] : undefined;
		if (!range)
			throw new Error(
				`no value is called ${name}: there are ${[...Object.keys(values), "seed"].join(", ")}`,
			);
		const [, least, most] = range;
		if (!(value >= least && value <= most))
			throw new Error(`--${name} goes from ${least} to ${most}, not ${text}`);
		own[name] = value;
	}
	return { values: own, seed: from };
}
