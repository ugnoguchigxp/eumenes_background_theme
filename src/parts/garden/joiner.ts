import { unit, type V } from "../vector";
import { beam, type Works } from "../works/shape";
import type { Place } from "./kinds";

export type Of = Parameters<typeof beam>[4];
/** Puts beams by the court's own axes. */
export const joiner = (out: Works, place: Place) => {
	const zero = place(0, 0, 0);
	const way = (right: number, up: number, away: number): V => {
		const p = place(right, up, away);
		return unit([p[0] - zero[0], p[1] - zero[1], p[2] - zero[2]]);
	};
	return {
		way,
		/** One from `a` to `b` through its middle, `tall` upwards (or along `up`) and `wide` across. */
		put(
			a: V,
			b: V,
			size: readonly [tall: number, wide: number],
			of: Of,
			up: V = [0, 1, 0],
		) {
			beam(out, place(...a), place(...b), size, { ...of, up: way(...up) });
		},
	};
};
