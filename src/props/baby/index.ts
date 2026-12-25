/** A newborn, wrapped up, who sleeps: light enough to lie in both hands. */
import type { PropDrawn } from "../../player/drawn";
import { celled } from "../cel";
import { BELOW, grips, hair, head, hems, lines, wrapped } from "./shape";

/** Metres that its middle would float above the water. */
const FLOATS = 0.02;

const rgb = (r: number, g: number, b: number) =>
	[r / 255, g / 255, b / 255] as const;
const wrap = {
	from: rgb(205, 196, 180),
	to: rgb(226, 219, 204),
	shade: [0.6, 0.57, 0.62],
} as const;
const hem = {
	from: rgb(150, 92, 84),
	to: rgb(170, 106, 96),
	shade: [0.55, 0.45, 0.5],
	thin: true,
} as const;
const skin = {
	from: rgb(236, 203, 178),
	to: rgb(224, 150, 138),
	shade: [0.72, 0.52, 0.5],
} as const;
const ink = {
	from: rgb(74, 52, 46),
	to: rgb(74, 52, 46),
	shade: [0.8, 0.8, 0.8],
	thin: true,
} as const;
const black = {
	from: rgb(58, 48, 46),
	to: rgb(92, 78, 72),
	shade: [0.6, 0.6, 0.65],
	thin: true,
} as const;

export function createBaby(): PropDrawn {
	const { object, dispose } = celled([
		[wrapped(), wrap],
		...hems().map((it) => [it, hem] as const),
		[head(), skin],
		...lines().map((it) => [it, ink] as const),
		...hair().map((it) => [it, black] as const),
	]);
	const { left, right } = grips;
	const long = {
		from: [left.palm[0], 0, 0],
		to: [right.palm[0], 0, 0],
		round: BELOW,
	} as const;
	return {
		object,
		grips,
		lies: BELOW,
		floats: FLOATS,
		bulks: () => [long],
		dispose,
	};
}
