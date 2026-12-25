/** Outlines out of a drawing: the words of an SVG path, as places one after another. */
import { positive } from "../limits";
import type { Flat } from "./sections";

/** An outline, and then the holes in it. */
export type Drawn = readonly (readonly Flat[])[];

/** How many numbers each word of a path takes. */
const TAKES: Readonly<Record<string, number>> = {
	m: 2,
	l: 2,
	h: 1,
	v: 1,
	c: 6,
	s: 4,
	q: 4,
	a: 7,
	z: 0,
};
/** So many places a line is drawn with, at the most: beyond, it is a slip. */
const MANY = 400;
const steps = (many: number) => Math.min(MANY, Math.max(1, Math.ceil(many)));

/** The words of a path, each with its numbers. After the first pair of an `m` there are lines. */
function wordsOf(path: string) {
	const words: { word: string; own: number[] }[] = [];
	const number = /[\s,]*([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)/iy;
	/** The two of an arc that are only yes or no may stand without a space after them. */
	const flag = /[\s,]*([01])/y;
	const letter = /[\s,]*([a-z])/iy;
	let at = 0;
	const next = (what: RegExp) => {
		what.lastIndex = at;
		const found = what.exec(path)?.[1];
		if (found !== undefined) at = what.lastIndex;
		return found;
	};
	let word = "";
	while (path.slice(at).trim()) {
		const said = next(letter);
		if (said) word = said;
		else if (word === "m") word = "l";
		else if (word === "M") word = "L";
		const many = TAKES[word.toLowerCase()];
		if (many === undefined || (!said && !many))
			throw new RangeError(
				`a path has "${word || path.slice(at, at + 8)}" in it, which is not known here`,
			);
		const own = Array.from({ length: many }, (_, i) => {
			const isFlag = many === 7 && (i === 3 || i === 4);
			const found = Number(next(isFlag ? flag : number) ?? Number.NaN);
			if (Number.isNaN(found))
				throw new RangeError(`a path ends within its "${word}", at ${at}`);
			return found;
		});
		words.push({ word, own });
	}
	return words;
}

/** The places of an arc after its first, as SVG has them: by its two radii, how far it is turned, and which of the four it is. */
function arc(
	[x0, y0]: Flat,
	[rx, ry, turned, large, sweep, x1, y1]: readonly number[],
	fine: number,
): Flat[] {
	const to: Flat = [x1!, y1!];
	let [a, b] = [Math.abs(rx!), Math.abs(ry!)];
	if (!a || !b) return [to];
	const [c, s] = [
		Math.cos((turned! * Math.PI) / 180),
		Math.sin((turned! * Math.PI) / 180),
	];
	const [dx, dy] = [(x0 - x1!) / 2, (y0 - y1!) / 2];
	const [x, y] = [c * dx + s * dy, c * dy - s * dx];
	// (One too small to get there is made as large as it takes.)
	const short = Math.sqrt((x / a) ** 2 + (y / b) ** 2);
	if (short > 1) [a, b] = [a * short, b * short];
	const under = (a * y) ** 2 + (b * x) ** 2;
	if (!under) return [to];
	const far =
		Math.sqrt(Math.max(0, (a * b) ** 2 / under - 1)) *
		(large === sweep ? -1 : 1);
	const [mx, my] = [(far * a * y) / b, (-far * b * x) / a];
	const middle: Flat = [
		c * mx - s * my + (x0 + x1!) / 2,
		s * mx + c * my + (y0 + y1!) / 2,
	];
	const from = Math.atan2((y - my) / b, (x - mx) / a);
	let goes = Math.atan2((-y - my) / b, (-x - mx) / a) - from;
	if (sweep && goes < 0) goes += 2 * Math.PI;
	if (!sweep && goes > 0) goes -= 2 * Math.PI;
	const each = 2 * Math.acos(Math.max(0, 1 - fine / Math.max(a, b)));
	const many = steps(Math.abs(goes) / each);
	return Array.from({ length: many }, (_, i): Flat => {
		if (i === many - 1) return to;
		const at = from + (goes * (i + 1)) / many;
		const [u, v] = [a * Math.cos(at), b * Math.sin(at)];
		return [middle[0] + c * u - s * v, middle[1] + s * u + c * v];
	});
}

/** The places after its first of a curve that two others draw to them. */
function bow(p: Flat, q: Flat, r: Flat, s: Flat, fine: number): Flat[] {
	const bend = (a: Flat, b: Flat, c: Flat) =>
		Math.hypot(a[0] - 2 * b[0] + c[0], a[1] - 2 * b[1] + c[1]);
	const many = steps(
		Math.sqrt((0.75 * Math.max(bend(p, q, r), bend(q, r, s))) / fine),
	);
	return Array.from({ length: many }, (_, i): Flat => {
		if (i === many - 1) return s;
		const t = (i + 1) / many;
		const on = (k: 0 | 1) =>
			(1 - t) ** 3 * p[k] +
			3 * (1 - t) ** 2 * t * q[k] +
			3 * (1 - t) * t * t * r[k] +
			t ** 3 * s[k];
		return [on(0), on(1)];
	});
}

/** Whether a place is within a ring. */
function isIn([x, y]: Flat, ring: readonly Flat[]) {
	let inside = false;
	for (const [i, [a, b]] of ring.entries()) {
		const [c, d] = ring[(i + 1) % ring.length]!;
		if (b > y !== d > y && x < a + ((c - a) * (y - b)) / (d - b))
			inside = !inside;
	}
	return inside;
}

/**
 * What an SVG path (its `d`) draws, filled: its pieces, each with the holes in it. Curves are drawn with straight lines
 * that are never further off than `fine`; all in the path's own numbers, so +y is down as it is there.
 */
export function drawn(path: string, fine: number): Drawn[] {
	positive("how fine a drawing is", fine);
	const rings: Flat[][] = [];
	let ring: Flat[] = [];
	let at: Flat = [0, 0];
	/** What the last curve was drawn to: a smooth one goes on from there. */
	let drawnTo: Flat | undefined;
	const go = (...places: readonly Flat[]) => {
		for (const place of places) {
			const last = ring.at(-1);
			if (!last || Math.hypot(place[0] - last[0], place[1] - last[1]) > fine)
				ring.push(place);
		}
		at = places.at(-1)!;
	};
	for (const { word, own } of wordsOf(path)) {
		const kind = word.toLowerCase();
		const [ox, oy] = word === kind ? at : [0, 0];
		const place = (i: number): Flat => [own[i]! + ox, own[i + 1]! + oy];
		const before = drawnTo;
		drawnTo = undefined;
		if (kind === "m") {
			rings.push((ring = []));
			go(place(0));
		} else if (kind === "z") {
			const start = ring[0]!;
			rings.push((ring = []));
			// (What comes after without an `m` goes on from there.)
			go(start);
		} else if (kind === "l") go(place(0));
		else if (kind === "h") go([own[0]! + ox, at[1]]);
		else if (kind === "v") go([at[0], own[0]! + oy]);
		else if (kind === "a") {
			go(...arc(at, [...own.slice(0, 5), ...place(5)], fine));
		} else if (kind === "q") {
			const [q, to] = [place(0), place(2)];
			const near = (end: Flat): Flat => [
				end[0] + ((q[0] - end[0]) * 2) / 3,
				end[1] + ((q[1] - end[1]) * 2) / 3,
			];
			go(...bow(at, near(at), near(to), to, fine));
		} else {
			const smooth = kind === "s";
			const q: Flat = !smooth
				? place(0)
				: before
					? [2 * at[0] - before[0], 2 * at[1] - before[1]]
					: at;
			const [r, to] = smooth ? [place(0), place(2)] : [place(2), place(4)];
			go(...bow(at, q, r, to, fine));
			drawnTo = r;
		}
	}
	const whole = rings.flatMap((own) => {
		const [first, last] = [own[0]!, own.at(-1)!];
		if (Math.hypot(first[0] - last[0], first[1] - last[1]) <= fine) own.pop();
		return own.length > 2 ? [own] : [];
	});
	if (!whole.length) throw new RangeError("a path draws nothing");
	/** Those that a ring lies in. */
	const about = whole.map((own) =>
		whole.filter((other) => other !== own && isIn(own[0]!, other)),
	);
	return whole.flatMap((own, i) =>
		about[i]!.length % 2
			? []
			: [
					[
						own,
						// (Those right in it, and not in what lies in a hole of it.)
						...whole.filter(
							(other, k) =>
								about[k]!.includes(own) &&
								about[k]!.length === about[i]!.length + 1,
						),
					],
				],
	);
}
