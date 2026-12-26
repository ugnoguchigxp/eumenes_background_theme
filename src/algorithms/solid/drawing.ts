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
/** Curves are first gone along in steps so much finer than what is asked for, and then the fewest of those are taken. */
const FINER = 25;
/** Where a ring turns by more at one place, it has a corner there; and no line stands for more of a bow than this. */
const TURN = (35 * Math.PI) / 180;
/** What is so many times as long as most steps is no part of a curve. */
const STRAIGHT = 6;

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

/** How far the places of a ring between two of it are off the line from one to the other, to either side; `way`: to which side that counts up. */
function between(ring: readonly Flat[], from: number, to: number) {
	const at = (i: number) => ring[i % ring.length]!;
	const [[a, b], [c, d]] = [at(from), at(to)];
	const long = Math.hypot(c - a, d - b);
	const way: Flat = long ? [(d - b) / long, (a - c) / long] : [0, 0];
	let [least, most] = [0, 0];
	for (let i = from + 1; i < to; i++) {
		const [x, y] = at(i);
		const far = (x - a) * way[0] + (y - b) * way[1];
		[least, most] = [Math.min(least, far), Math.max(most, far)];
	}
	return { least, most, way };
}

/**
 * A ring with few places that is no further than `off` from the one it is made of. Its corners and what is straight stay
 * where they are. Along a bow the places are moved out, so that the lines between them are as far off to both sides.
 */
function fewer(ring: readonly Flat[], off: number): Flat[] {
	const many = ring.length;
	const at = (i: number) => ring[i % many]!;
	const steps = ring.map(([x, y], i): Flat => [
		at(i + 1)[0] - x,
		at(i + 1)[1] - y,
	]);
	const longs = steps.map(([x, y]) => Math.hypot(x, y));
	const straight = STRAIGHT * longs.toSorted((a, b) => a - b)[many >> 1]!;
	const turns = steps.map(([s, t], i) => {
		const [u, v] = steps[(i + many - 1) % many]!;
		return Math.abs(Math.atan2(u * t - v * s, u * s + v * t));
	});
	const isCorner = (i: number) => turns[i % many]! > TURN;
	const stays = (i: number) =>
		isCorner(i) ||
		longs[i % many]! > straight ||
		longs[(i + many - 1) % many]! > straight;
	/** Which places are taken, from `start` on, if a line may be `loose` times as far off as it may be in the end. */
	const taken = (start: number, loose: number) => {
		const own = [start];
		for (let i = start; ; own.push(i)) {
			let to = i + 1;
			let bow = 0;
			while (to < start + many && !isCorner(to)) {
				bow += turns[to % many]!;
				const { least, most } = between(ring, i, to + 1);
				// (Where one end stays, only the other can take its share.)
				const ends = Number(!stays(i)) + Number(!stays(to + 1));
				const room = off * loose * [1, 4 / 3, 2][ends]!;
				if (bow > TURN || most - least > room) break;
				to++;
			}
			if (to >= start + many) return own;
			i = to;
		}
	};
	const moved = (own: readonly number[]) => {
		const lines = own.map((i, n) =>
			between(ring, i, own[n + 1] ?? own[0]! + many),
		);
		return own.map((i, n): Flat => {
			const [x, y] = at(i);
			if (stays(i)) return [x, y];
			const [a, b] = [lines.at(n - 1)!, lines[n]!].map(({ least, most, way }) =>
				way.map((v) => (v * (least + most)) / 4),
			);
			return [x + a![0]! + b![0]!, y + a![1]! + b![1]!];
		});
	};
	/** Whether all of the ring is as near to those lines as it has to be. */
	const isNear = (own: readonly number[], places: readonly Flat[]) =>
		own.every((from, n) => {
			const to = own[n + 1] ?? own[0]! + many;
			const [[a, b], [c, d]] = [places[n]!, places[(n + 1) % own.length]!];
			const room = off * Math.hypot(c - a, d - b);
			for (let i = from; i <= to; i++) {
				const [x, y] = at(i);
				if (Math.abs((c - a) * (y - b) - (d - b) * (x - a)) > room)
					return false;
			}
			return true;
		});
	const start = Math.max(
		0,
		turns.findIndex((turn) => turn > TURN),
	);
	for (let loose = 1; loose > 0.5; loose -= 0.05) {
		const own = taken(start, loose);
		const places = moved(own);
		if (isNear(own, places)) return places;
	}
	return taken(start, 0.5).map(at);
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
 * that are never further off than `off`, as few of them as will do; all in the path's own numbers, so +y is down as it is
 * there.
 */
export function drawn(path: string, off: number): Drawn[] {
	positive("how far off a drawing may be", off);
	const fine = off / FINER;
	const rings: Flat[][] = [];
	let ring: Flat[] = [];
	let at: Flat = [0, 0];
	const isApart = (a: Flat, b: Flat) =>
		Math.hypot(a[0] - b[0], a[1] - b[1]) > off;
	/** What the last curve was drawn to: a smooth one goes on from there. */
	let drawnTo: Flat | undefined;
	const go = (...places: readonly Flat[]) => {
		for (const place of places) {
			// (Paths have specks in them where a line begins or closes: they would look like corners.)
			const last = ring.at(-1);
			if (!last || isApart(place, last)) ring.push(place);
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
		if (!isApart(own[0]!, own.at(-1)!)) own.pop();
		const few = own.length > 2 ? fewer(own, off) : [];
		return few.length > 2 ? [few] : [];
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
