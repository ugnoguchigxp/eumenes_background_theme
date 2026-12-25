/** The steps of a layout: how many there are, where each has its edge, and how high one stands. */
import { clamp } from "../vector";
import { type Layout, RISE } from "./layouts/kind";

export type Step = {
	/** Its edge lies here across the way up, and what is behind that is so high. */
	z: number;
	high: number;
};
/** The edges of all steps from the lowest up, if the back is `high` metres higher. */
export function stairsOf({ stairs }: Pick<Layout, "stairs">, high: number) {
	if (!stairs || !high) return [];
	const many = Math.max(1, Math.round(high / RISE));
	const rise = high / many;
	let gone = 0;
	return stairs.flights.flatMap(({ from, share }) => {
		const own = Math.round(many * share);
		return Array.from({ length: own }, (_, k): Step => {
			gone++;
			return { z: from - k * stairs.tread, high: gone * rise };
		});
	});
}
/** Beside its steps the ground goes up as a slope does, over so many metres. */
const SLOPE = 0.4;
/** How high the ground is there, by its steps alone. */
export function upAt(
	steps: readonly Step[],
	half: number,
	x: number,
	z: number,
) {
	const { length } = steps;
	if (!length) return 0;
	if (Math.abs(x) <= half) {
		let k = 0;
		while (k < length && z <= steps[k]!.z) k++;
		return k ? steps[k - 1]!.high : 0;
	}
	const [first, last] = [steps[0]!, steps[length - 1]!];
	const from = first.z + SLOPE;
	return last.high * clamp((from - z) / (from - last.z + SLOPE));
}
