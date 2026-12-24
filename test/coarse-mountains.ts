import type { Stock } from "../src/parts/mountains";
import { mountain } from "../src/algorithms/mountain";

/** Has a theme's stock made at once and coarse, for tests: the same mountains, less waiting. */
export function raiseCoarse(
	stock: readonly Stock[],
	set: (index: number, height: Float32Array) => void,
) {
	stock.forEach(({ kind, seed }, i) =>
		set(i, mountain({ ...kind, cells: 128 }, seed).height),
	);
}
