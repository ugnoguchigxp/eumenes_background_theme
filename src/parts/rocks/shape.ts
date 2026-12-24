import { shapeOf, type RockShape } from "../../algorithms/rock/shape";
import { rockKinds, type RockName } from "./kinds";

/** The shapes each kind comes in, worked out from their number and kept: a few single rocks, and a few heaps. */
export const singles = [0, 1, 2, 3] as const;
export const heaps = [4, 5, 6] as const;
/** Rocks in a heap, the least and the most. */
const HEAPED = [7, 10] as const;

const made = new Map<string, RockShape>();
export function rockShape(name: RockName, number: number): RockShape {
	const key = `${name} ${number}`;
	let shape = made.get(key);
	if (!shape) {
		const own = Object.keys(rockKinds).indexOf(name) + 1;
		shape = shapeOf(
			rockKinds[name],
			own * 7919 + number * 104729,
			number >= singles.length ? HEAPED : undefined,
		);
		made.set(key, shape);
	}
	return shape;
}
