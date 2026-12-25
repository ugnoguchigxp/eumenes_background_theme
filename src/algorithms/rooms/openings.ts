/**
 * What an opening looks like from before it, whatever it ends in above: how high its edges are at a place along the wall,
 * its outline, and a frame that goes round it. A wall is cut by it, and a window fills it, with the same numbers.
 */
import type { Mesh } from "../mesh";
import { cross, dot, sub, type V } from "../vector";
import type { Head, P } from "./kinds";

/** An opening in its wall: `at` is its middle. */
export type Shaped = {
	at: number;
	wide: number;
	high: number;
	low: number;
	head: Head;
};
/** So many pieces make an arch, and twice as many a circle: an even number, for its top to be a corner. */
const ARC = 24;
/** How much wider than its jambs a horseshoe is. */
const SWELL = 1.18;

/** What it does end in: too low for its width, it is an arch whatever was asked. */
export const endOf = ({ wide, high, head }: Shaped): Head =>
	(head === "round" && high < wide * 0.6) ||
	(head === "horseshoe" && high < wide * 0.85) ||
	(head === "pointed" && high < wide * 0.7)
		? "arch"
		: head;

/**
 * What it ends in, `less` metres within its edge: half of its width, how high it springs, and how far from the middle its
 * edge is above and below at a place `x` metres from that, or nowhere.
 */
function headOf(o: Shaped, less: number) {
	const { wide, high, low } = o;
	const head = endOf(o);
	const half = wide / 2;
	const top = low + high;
	if (head === "round") {
		const middle = top - half;
		return { half, middle, round: half - less };
	}
	if (head === "horseshoe") {
		const jamb = half / SWELL;
		return { half: jamb, middle: top - half, round: half - less };
	}
	if (head === "pointed") {
		// (Two circles, each with its middle on the other side, meet in a point.)
		const up = Math.min(Math.max(half * 1.05, wide * 0.82), high * 0.8);
		const off = Math.max(0, (up * up - half * half) / (2 * half));
		return { half, middle: top - up, up, off };
	}
	const up = head === "arch" ? Math.min(half, high * 0.45) : 0;
	return { half, middle: top - up, up };
}

/** How high its lower and its upper edge are `less` metres within it, at places along the wall, and how far it goes at a height. */
export function edges(o: Shaped, less = 0) {
	const h = headOf(o, less);
	const head = endOf(o);
	const foot = o.low + (o.low > 0 ? less : 0);
	const jamb = h.half - less;
	const off = (a: number) => Math.abs(a - o.at);
	const circle = (x: number) =>
		Math.sqrt(Math.max(0, h.round! ** 2 - Math.min(x, h.round!) ** 2));
	const upper = (x: number) => {
		if (h.round !== undefined) return circle(x);
		if (h.off !== undefined) {
			const r = h.half + h.off - less;
			return Math.sqrt(Math.max(0, r * r - (x + h.off) ** 2));
		}
		return h.up
			? (h.up - less) * Math.sqrt(Math.max(0, 1 - (x / jamb) ** 2))
			: -less;
	};
	return {
		low(a: number) {
			const x = off(a);
			if (head === "round") return Math.max(foot, h.middle - circle(x));
			return head === "horseshoe" && x > jamb
				? Math.max(foot, h.middle - circle(x))
				: foot;
		},
		high: (a: number) => h.middle + upper(off(a)),
		/** From where to where it is open at a height. */
		across(y: number): P {
			let half = jamb;
			if (h.round !== undefined) {
				const up = Math.min(h.round, Math.abs(y - h.middle));
				const wide = Math.sqrt(h.round ** 2 - up * up);
				half =
					head === "horseshoe" && y < h.middle ? Math.max(jamb, wide) : wide;
			} else if (y > h.middle && h.up) {
				if (h.off === undefined)
					half =
						jamb *
						Math.sqrt(Math.max(0, 1 - ((y - h.middle) / (h.up - less)) ** 2));
				else {
					const r = h.half + h.off - less;
					half = Math.max(
						0,
						Math.sqrt(Math.max(0, r * r - (y - h.middle) ** 2)) - h.off,
					);
				}
			}
			return [o.at - half, o.at + half];
		},
		/** How high it springs from its jambs. */
		springs: head === "flat" ? o.low + o.high : h.middle,
	};
}

/**
 * Its outline `less` metres within its edge, round by the right: as many places whatever that is. What stands on the
 * floor begins with its two corners there.
 */
export function outlineOf(o: Shaped, less = 0): P[] {
	const h = headOf(o, less);
	const head = endOf(o);
	const foot = o.low + (o.low > 0 ? less : 0);
	const jamb = h.half - less;
	const arc = (from: number, to: number, many: number, of: (a: number) => P) =>
		Array.from({ length: many + 1 }, (_, i) =>
			of(from + ((to - from) * i) / many),
		);
	const jambs: P[] = [
		[o.at - jamb, foot],
		[o.at + jamb, foot],
	];
	if (h.round !== undefined) {
		const r = h.round;
		const on = (a: number): P => [
			o.at + r * Math.cos(a),
			h.middle + r * Math.sin(a),
		];
		if (head === "round") {
			// (Where the floor cuts it off it has two corners there.)
			const down = h.middle - o.low;
			if (down > o.wide / 2 - 1e-6)
				return arc(-Math.PI / 2, 1.5 * Math.PI, ARC * 2, on).slice(0, -1);
			const from = Math.asin(Math.max(-1, (foot - h.middle) / r));
			return arc(from, Math.PI - from, ARC * 2, on)
				.toSpliced(0, 0, on(Math.PI - from))
				.slice(0, -1);
		}
		const from = -Math.acos(Math.min(1, jamb / r));
		return [...jambs, ...arc(from, Math.PI - from, ARC, on)];
	}
	if (head === "flat")
		return [
			...jambs,
			[o.at + jamb, o.low + o.high - less],
			[o.at - jamb, o.low + o.high - less],
		];
	if (h.off !== undefined) {
		const r = h.half + h.off - less;
		const tip = Math.acos(h.off / r);
		const right = arc(0, tip, ARC / 2, (a) => [
			o.at + r * Math.cos(a) - h.off!,
			h.middle + r * Math.sin(a),
		]);
		return [
			...jambs,
			...right,
			...right
				.slice(0, -1)
				.toReversed()
				.map(([x, y]): P => [2 * o.at - x, y]),
		];
	}
	return [
		...jambs,
		...arc(0, Math.PI, ARC, (a) => [
			o.at + jamb * Math.cos(a),
			h.middle + (h.up! - less) * Math.sin(a),
		]),
	];
}
/** Whether its outline is all round, and does not stand on anything with two corners. */
export const isCircle = (o: Shaped) =>
	endOf(o) === "round" && o.high > o.wide - 1e-6;

/** The same opening so much wider on both sides and higher, on the same foot if that is the floor. */
export const grown = (o: Shaped, by: number) => outlineOf(o, -by);

/** How far it is round an outline. */
const aroundOf = (outline: readonly P[]) =>
	outline.reduce((sum, a, i) => {
		const b = outline[(i + 1) % outline.length]!;
		return sum + Math.hypot(b[0] - a[0], b[1] - a[1]);
	}, 0);

/** No further round goes what lies on its stuff in one piece: numbers stay small, for whoever draws it to pack them. */
const LONGEST = 12.8;
/** Where on its stuff each side of an outline begins: one goes on where that before it ends, round the middle of all of it; and of a very large one each lies by itself. */
export function startsOf(outline: readonly P[]): number[] {
	const all = aroundOf(outline);
	let along = -all / 2;
	return outline.map((a, i) => {
		const b = outline[(i + 1) % outline.length]!;
		const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
		const start = along;
		along += long;
		return all > LONGEST ? -long / 2 : start;
	});
}

/** What a wall wants to know of a hole. */
export type Hole = Pick<ReturnType<typeof edges>, "low" | "high"> & {
	from: number;
	to: number;
	/** Where its edges bend or jump. */
	breaks: readonly number[];
	outline: readonly P[];
};
export function holeOf(o: Shaped): Hole {
	const { low, high } = edges(o);
	const outline = outlineOf(o);
	return {
		low,
		high,
		from: o.at - o.wide / 2,
		to: o.at + o.wide / 2,
		breaks: endOf(o) === "flat" ? [] : outline.map(([x]) => x),
		outline,
	};
}

/**
 * A frame between two outlines that have as many corners, from `back` to `front`. `open`: its first side is the floor, and
 * there is none. `extra.on` says where each corner lies on what it is of, its grain round the frame.
 */
export function framed(
	outer: readonly P[],
	inner: readonly P[],
	[back, front]: P,
	open = false,
): Mesh {
	const position: number[] = [];
	const normal: number[] = [];
	const on: number[] = [];
	const index: number[] = [];
	const quad = (
		four: readonly [V, V, V, V],
		look: V,
		[s, t]: P,
		from: number,
	) => {
		const k = position.length / 3;
		const places = [
			[0, 0],
			[s, 0],
			[s, t],
			[0, t],
		] as const;
		four.forEach((at, i) => {
			position.push(...at);
			normal.push(...look);
			on.push(from + places[i]![0], places[i]![1], 0);
		});
		const [a, b, c] = four;
		const way = dot(look, cross(sub(b, a), sub(c, a)));
		index.push(
			...(way > 0
				? [k, k + 1, k + 2, k, k + 2, k + 3]
				: [k, k + 2, k + 1, k, k + 3, k + 2]),
		);
	};
	const n = outer.length;
	const starts = startsOf(outer);
	for (let i = open ? 1 : 0; i < n; i++) {
		const [a, b] = [outer[i]!, outer[(i + 1) % n]!];
		const [d, c] = [inner[i]!, inner[(i + 1) % n]!];
		const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
		if (long < 1e-6) continue;
		const along = starts[i]!;
		const out: V = [(b[1] - a[1]) / long, -(b[0] - a[0]) / long, 0];
		const wide = Math.hypot(a[0] - d[0], a[1] - d[1]);
		const v = ([x, y]: P, z: number): V => [x, y, z];
		const face = [long, wide] as const;
		const side = [long, front - back] as const;
		quad(
			[v(a, front), v(b, front), v(c, front), v(d, front)],
			[0, 0, 1],
			face,
			along,
		);
		quad(
			[v(a, back), v(b, back), v(c, back), v(d, back)],
			[0, 0, -1],
			face,
			along,
		);
		quad([v(a, back), v(b, back), v(b, front), v(a, front)], out, side, along);
		// (Within, a corner may have come to nothing.)
		if (Math.hypot(c[0] - d[0], c[1] - d[1]) > 1e-6)
			quad(
				[v(d, back), v(c, back), v(c, front), v(d, front)],
				[-out[0], -out[1], 0],
				side,
				along,
			);
	}
	return {
		position: Float32Array.from(position),
		normal: Float32Array.from(normal),
		index: Uint32Array.from(index),
		extra: { on: { size: 3, data: Float32Array.from(on) } },
	};
}
