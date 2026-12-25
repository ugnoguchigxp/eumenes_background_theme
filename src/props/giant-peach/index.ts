/** The giant peach that comes down the river: it floats, and takes both arms to lift. */
import type { PropDrawn } from "../../player/drawn";
import { celled } from "../cel";
import { BELOW, fruit, grips, leaves } from "./shape";

/** Metres that its middle floats above the water: more than half of it is under. */
const FLOATS = 0.045;

const rgb = (r: number, g: number, b: number) =>
	[r / 255, g / 255, b / 255] as const;
const flesh = {
	from: rgb(231, 205, 170),
	to: rgb(214, 143, 132),
	shade: [0.62, 0.45, 0.47],
} as const;
const green = {
	from: rgb(116, 134, 92),
	to: rgb(158, 166, 122),
	shade: [0.5, 0.52, 0.5],
	thin: true,
} as const;

export function createGiantPeach(): PropDrawn {
	const { object, dispose } = celled([
		[fruit(), flesh],
		...leaves().map((leaf) => [leaf, green] as const),
	]);
	return { object, grips, lies: BELOW, floats: FLOATS, dispose };
}
