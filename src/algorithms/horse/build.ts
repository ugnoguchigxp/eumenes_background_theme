/** What is asked of a horse, in the numbers that it is built by: parts of its height at the withers, but for that itself. */
import { smooth } from "../vector";
import { breeds, type Build, type HorseAsked } from "./values";

export type Measures = Build & {
	/** How much of a foal it still is, and how old it has grown, 0 to 1. */
	foal: number;
	old: number;
	fat: number;
};
/** The breed, and what is asked for besides, one on top of the other; and what its years make of it. */
export function measuresOf(asked: HorseAsked): Measures {
	const own: Build = breeds[asked.breed];
	const foal = 1 - smooth(0, 3, asked.age);
	const old = smooth(16, 29, asked.age);
	const sum = (
		name: "leggy" | "long" | "neck" | "head" | "dish" | "crest" | "croup",
	) => own[name] + asked[name];
	const most = (it: number, low: number, high: number) =>
		Math.min(high, Math.max(low, it));
	return {
		high: own.high * asked.size * (1 - 0.4 * foal),
		heavy: most(own.heavy + asked.heavy * 0.6 - foal * 0.7, -1.2, 1.4),
		leggy: most(sum("leggy") + foal * 1.7, -1.6, 2.2),
		long: most(sum("long") - foal * 1.5, -2, 1.8),
		neck: most(sum("neck") - foal * 0.8, -1.8, 1.5),
		head: most(sum("head") + foal * 0.2, -1.2, 1.6),
		dish: most(sum("dish") + foal * 0.5, -1.4, 1.5),
		crest: most(sum("crest") - foal * 1.2 - old * 0.3, -1.4, 1.6),
		croup: most(sum("croup") - foal * 0.6 - old * 0.5, -1.4, 1.6),
		hair: most((own.hair + asked.hair * 0.5) * (1 - 0.8 * foal), 0, 1.3),
		feather: most((own.feather + asked.feather * 0.6) * (1 - foal), 0, 1.3),
		fat: asked.fat - old * 0.3,
		foal,
		old,
	};
}
