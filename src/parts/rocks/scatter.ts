import {
	scatter as strewn,
	type Pattern,
	type Scatter as Asked,
	type Standing,
} from "../../algorithms/scatter";
import type { RockName } from "./kinds";
import { heaps, rockShape, singles } from "./shape";
import type { Rock } from "./surface";

export type { Pattern } from "../../algorithms/scatter";
export type Scatter = {
	kind: RockName;
	pattern: Pattern;
	random: () => number;
} & Pick<Asked, "at" | "across" | "shape" | "ground">;

/** What laying one of a kind's shapes asks of it. (Worked out only when that one is laid.) */
const standing = (kind: RockName, number: number): Standing => ({
	get foot() {
		const { foot, points } = rockShape(kind, number);
		return foot.map((k) => points[k]!);
	},
	get high() {
		return rockShape(kind, number).high;
	},
});

/** Rocks of a kind as they lie about (../../algorithms/scatter). */
export function scatter({ kind, random, ...asked }: Scatter): Rock[] {
	const of = (number: number) => standing(kind, number);
	return strewn(
		{ ...asked, shapes: singles.map(of), heaps: heaps.map(of) },
		random,
	).map((own) => ({ kind, ...own }));
}
