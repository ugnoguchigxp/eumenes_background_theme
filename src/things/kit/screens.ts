/** Screens: how large one is, how it is bent, and a flat one with what is round it. */
import {
	block,
	boxed,
	cornered,
	raised,
	rounds,
	type Flat,
} from "../../algorithms/solid";
import { clamp, mix, type V } from "../../algorithms/vector";
import type { StuffName } from "../../parts/household/kinds";
import { type Heap, patch, roundOf, toUp } from "./heap";
import type { To } from "./soft";

const INCH = 0.0254;
/** How wide and how high a screen is that is so many inches from corner to corner. */
export function screenOf(inches: number, [a, b]: Flat, upright = false): Flat {
	const by = (inches * INCH) / Math.hypot(a, b);
	return upright ? [b * by, a * by] : [a * by, b * by];
}
/** Where something so wide is cut into as many pieces of one breadth. */
export const cutsOf = (wide: number, many: number) =>
	Array.from({ length: many - 1 }, (_, i) => wide * ((i + 1) / many - 0.5));
/**
 * Bends all of a heap, so wide, about somebody who sits before the middle of it, and gives where a place on it has gone;
 * `curve`: 1 over how far off they are, in metres. It is made of flat pieces that are no more than `off` metres away from
 * the bend, and all lies on those as it lay before: so nothing that is printed on a screen sinks into it. Only the light
 * falls on it as on a bend.
 */
export function bend(all: Heap, wide: number, curve: number, off: number): To {
	if (!curve) return (at) => at;
	const many = Math.max(2, Math.ceil(wide / Math.sqrt((8 * off) / curve)));
	const step = wide / many;
	// (Written so that it holds as well for a bend that is as good as none.)
	const truly = (x: number, y: number, z: number): V => [
		(1 / curve - z) * Math.sin(x * curve),
		y,
		(2 / curve) * Math.sin((x * curve) / 2) ** 2 + z * Math.cos(x * curve),
	];
	const to: To = ([x, y, z]) => {
		const i = clamp(Math.floor(x / step + many / 2), 0, many - 1);
		const from = (i - many / 2) * step;
		const t = (x - from) / step;
		const [a, b] = [truly(from, y, z), truly(from + step, y, z)];
		return [mix(a[0], b[0], t), y, mix(a[2], b[2], t)];
	};
	all.cut([1, 0, 0], cutsOf(wide, many));
	for (const [, { box }] of all.boxes())
		for (let i = 0; i < box.position.length; i += 3) {
			const [x, y, z] = box.position.slice(i, i + 3) as [
				number,
				number,
				number,
			];
			const [a, , c] = box.normal.slice(i, i + 3) as [number, number, number];
			const [cos, sin] = [Math.cos(x * curve), Math.sin(x * curve)];
			for (const [k, v] of to([x, y, z]).entries()) box.position[i + k] = v;
			box.normal[i] = a * cos - c * sin;
			box.normal[i + 2] = a * sin + c * cos;
		}
	return to;
}

/**
 * A flat screen about the middle of its glass, which looks along +z at 0: the slab that it is in, `edge` wider all round and
 * by `chin` lower, and behind it what is thicker there, where it is held. Gives how far back that goes,
 * and the flat end that it has there: how high its middle is, and how far it goes to each side and up.
 */
export function slab(
	into: Heap,
	[wide, high]: Flat,
	{
		stuff,
		edge,
		chin = edge,
		thick,
		bulge,
		lip = 0.0015,
	}: {
		stuff: StuffName;
		edge: number;
		chin?: number;
		thick: number;
		bulge: number;
		lip?: number;
	},
) {
	const out = into.of(stuff);
	const [x, top, foot] = [wide / 2 + edge, high / 2 + edge, -high / 2 - chin];
	const middle = (top + foot) / 2;
	const round = Math.min(edge * 0.5, 0.004);
	block(
		out,
		[-x, foot, -thick],
		[x, top, -0.0008],
		Math.min(0.003, thick * 0.3),
		["+z"],
	);
	raised(
		out,
		[
			roundOf([0, middle], [2 * x, top - foot], Math.max(0.0008, round), 1),
			roundOf([0, 0], [wide, high], 0.0006, 1),
		],
		[-0.0012, lip],
		{ flush: true },
	);
	patch(
		into.of("black-glass"),
		[-wide / 2, -high / 2],
		[wide / 2, high / 2],
		0,
	);
	const pad = [Math.min(0.62 * wide, 1.1 * high), 0.52 * high] as const;
	/** By how much its end is smaller all round. */
	const less = Math.min(0.7 * bulge, 0.18 * Math.min(...pad));
	if (bulge)
		into.moved(
			() =>
				boxed(
					out,
					cornered(...pad, Math.min(0.03, 0.1 * high, 0.2 * wide), 3),
					rounds([
						[0, 0],
						[-less, bulge],
					]),
					{ open: "below" },
				),
			toUp([0, middle, -thick]),
		);
	return {
		back: thick + bulge,
		end: { middle, wide: pad[0] / 2 - less, high: pad[1] / 2 - less },
	};
}
