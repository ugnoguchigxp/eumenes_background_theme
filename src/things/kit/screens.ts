/** Screens: how large one is, how it is bent, and a flat one with what is round it. */
import {
	block,
	boxed,
	cornered,
	raised,
	rounds,
	type Flat,
} from "../../algorithms/solid";
import { clamp, mix, unit, type V } from "../../algorithms/vector";
import type { StuffName } from "../../parts/household/kinds";
import { heap, type Heap, patch, roundOf, sheet, toUp } from "./heap";
import { pictured, type Shows } from "./pictures";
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

/** How round the corners of a tube's glass are, that is so high. */
const roundsOff = (high: number) => 0.05 * high;
/**
 * The face of what has a tube in it, about the middle of the glass, from z = 0 on: `size`, and where its `middle` is, are
 * those of the face. Its hole is a little larger than the glass, and its sides go down to that.
 */
export function framed(
	into: Heap,
	[wide, high]: Flat,
	{
		stuff,
		other,
		size,
		middle,
		face,
		round = 0.014,
		steps = 3,
		bevel = 0.004,
		flush = true,
	}: {
		stuff: StuffName;
		other: StuffName;
		size: Flat;
		middle: Flat;
		face: number;
		round?: number;
		steps?: number;
		bevel?: number;
		/** Whether what is behind it hides its back all round. */
		flush?: boolean;
	},
) {
	const [w, h, r] = [wide + 0.02, high + 0.02, roundsOff(high) + 0.01];
	raised(
		into.of(stuff),
		[roundOf(middle, size, round, steps), roundOf([0, 0], [w, h], r, 3)],
		[0, face],
		{ bevel, flush },
	);
	into.moved(
		() =>
			boxed(
				into.of(other),
				cornered(w, h, r, 3),
				[
					[0, face - bevel - 0.0005, -0.8, 0.6],
					[-0.012, -0.004, -0.8, 0.6],
				],
				{ open: "both" },
			),
		([a, b, c]) => [a, -c, b],
	);
}
/**
 * The glass of a tube with what it shows, about its middle: it stands out there, and goes on behind its frame. It is made of
 * flat pieces, and all lies on those as it lay before, as on a screen that is bent: only the light falls on it as on what is round.
 */
export function glassOf(
	into: Heap,
	[wide, high]: Flat,
	shows: Shows,
	chance: () => number,
	{
		lift,
		grey = false,
		pieces: [across, along] = [3, 3],
	}: {
		lift: number;
		grey?: boolean;
		/** Of how many flat pieces it is, from side to side and up. */
		pieces?: readonly [number, number];
	},
) {
	const picture = heap();
	const round = roundsOff(high);
	sheet(
		picture.of(shows === "nothing" ? "tube-glass" : "black-glass"),
		[roundOf([0, 0], [wide + 0.009, high + 0.009], round, 3)],
		0,
	);
	pictured(picture, shows, [wide, high], chance, {
		lift,
		old: true,
		round,
		grey,
	});
	const half = Math.hypot(wide, high) / 2;
	const much = clamp(0.09 * half, 0.01, 0.018);
	picture.cut([1, 0, 0], cutsOf(wide, across));
	picture.cut([0, 1, 0], cutsOf(high, along));
	/** The square of how far off the middle something is, as it is on the piece there: right at its ends, and straight between them. */
	const squared = (at: number, all: number, many: number) => {
		const step = all / many;
		const i = clamp(Math.floor(at / step + many / 2), 0, many - 1);
		const from = (i - many / 2) * step;
		return from ** 2 + (at - from) * (2 * from + step);
	};
	const falls = much / half ** 2;
	for (const [, { box }] of picture.boxes())
		for (let i = 0; i < box.position.length; i += 3) {
			const [x, y] = [box.position[i]!, box.position[i + 1]!];
			box.position[i + 2]! +=
				much -
				0.003 -
				falls * (squared(x, wide, across) + squared(y, high, along));
			const look = unit([2 * falls * x, 2 * falls * y, 1]);
			for (const [k, v] of look.entries()) box.normal[i + k] = v;
		}
	into.take(picture, (at) => at);
}
