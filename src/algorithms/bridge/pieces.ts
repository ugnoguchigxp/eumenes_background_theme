/** Pieces that follow a bridge as it rises and falls: bands along it, bars from place to place, and the caps of posts. */
import {
	type Built,
	bar,
	board,
	corner,
	type Of,
	type P,
	turned,
	frame,
} from "../house/pieces";
import { cross, sub, unit, type V } from "../vector";

/** A bridge is built about its own middle: it goes along x, +z is the side that it is looked at from, and its ends lie at 0. */
export const own = frame([0, 0, 0]);

type Line = (x: number) => number;
/** Four corners round a flat face, to the left as seen from before it; its grain is counted from the bridge's middle. */
export function face(
	out: Built,
	four: readonly [V, V, V, V],
	of: Of,
	upright = false,
) {
	const [a, b, , d] = four;
	const n = unit(cross(sub(b, a), sub(d, a)));
	const flat = Math.abs(n[1]) > 0.75;
	const side = Math.abs(n[0]) > 0.75;
	const grain = ([x, y, z]: V): P =>
		upright && !flat ? [y, side ? z : x] : [side ? z : x, flat ? z : y];
	const first = four.map((p) => corner(out, own, p, n, of, grain(p)));
	out.index.push(
		first[0]!,
		first[1]!,
		first[2]!,
		first[0]!,
		first[2]!,
		first[3]!,
	);
}
/** Places from one to another, no more than so far apart, and all of `also` that lie between them. */
export function places(
	from: number,
	to: number,
	apart = 0.3,
	also: readonly number[] = [],
) {
	const many = Math.max(1, Math.ceil((to - from) / apart));
	const all = Array.from(
		{ length: many + 1 },
		(_, k) => from + ((to - from) * k) / many,
	).filter((x) => also.every((it) => Math.abs(it - x) > 0.02));
	return [...all, ...also.filter((x) => x >= from && x <= to)].toSorted(
		(a, b) => a - b,
	);
}
/** A band along the bridge, from `low` to `top` at each place and from one z to another. `but`: sides that nobody sees. */
export function band(
	out: Built,
	xs: readonly number[],
	low: Line,
	top: Line,
	[z0, z1]: P,
	of: Of,
	but = "",
) {
	for (let i = 1; i < xs.length; i++) {
		const [a, b] = [xs[i - 1]!, xs[i]!];
		const [la, lb, ta, tb] = [low(a), low(b), top(a), top(b)];
		if (!but.includes("f"))
			face(
				out,
				[
					[a, la, z1],
					[b, lb, z1],
					[b, tb, z1],
					[a, ta, z1],
				],
				of,
			);
		if (!but.includes("b"))
			face(
				out,
				[
					[b, lb, z0],
					[a, la, z0],
					[a, ta, z0],
					[b, tb, z0],
				],
				of,
			);
		if (!but.includes("t"))
			face(
				out,
				[
					[a, ta, z1],
					[b, tb, z1],
					[b, tb, z0],
					[a, ta, z0],
				],
				of,
			);
		if (!but.includes("d"))
			face(
				out,
				[
					[a, la, z0],
					[b, lb, z0],
					[b, lb, z1],
					[a, la, z1],
				],
				of,
			);
	}
	if (but.includes("e")) return;
	const [a, b] = [xs[0]!, xs.at(-1)!];
	face(
		out,
		[
			[a, low(a), z0],
			[a, low(a), z1],
			[a, top(a), z1],
			[a, top(a), z0],
		],
		of,
	);
	face(
		out,
		[
			[b, low(b), z1],
			[b, low(b), z0],
			[b, top(b), z0],
			[b, top(b), z1],
		],
		of,
	);
}
/** A post that stands there, square, so high from one height to another. */
export function post(
	out: Built,
	[x, z]: P,
	low: number,
	top: number,
	wide: number,
	of: Of,
	but = "d",
) {
	const half = wide / 2;
	const stands = of.stuff === "timber" || of.stuff === "planks";
	if (!stands)
		return board(
			out,
			own,
			[x - half, low, z - half],
			[x + half, top, z + half],
			of,
			{ but, laid: true },
		);
	board(out, own, [x - half, low, z - half], [x + half, top, z + half], of, {
		but,
	});
}
/** A straight piece from one place to another. */
export const rod = (
	out: Built,
	a: V,
	b: V,
	wide: number,
	high: number,
	of: Of,
) => bar(out, own, a, b, wide, high, of);

/** What stands on top of a post that is so wide. */
const caps = {
	onion: [
		[0.62, 0],
		[0.62, 0.35],
		[0.42, 0.5],
		[0.6, 0.85],
		[0.72, 1.2],
		[0.6, 1.6],
		[0.26, 1.95],
		[0.02, 2.3],
	],
	lotus: [
		[0.5, 0],
		[0.36, 0.16],
		[0.52, 0.34],
		[0.56, 0.95],
		[0.42, 1.2],
		[0.02, 1.36],
	],
	ball: [
		[0.3, 0],
		[0.3, 0.12],
		[0.52, 0.42],
		[0.52, 0.66],
		[0.3, 0.98],
		[0.02, 1.08],
	],
} as const satisfies Record<string, readonly P[]>;
export function cap(
	out: Built,
	[x, z]: P,
	foot: number,
	wide: number,
	kind: keyof typeof caps,
	of: Of,
) {
	turned(
		out,
		own,
		[x, foot, z],
		caps[kind].map(([r, h]) => [r * wide, h * wide] as const),
		of,
		8,
	);
}
