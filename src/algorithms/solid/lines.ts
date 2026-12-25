/** Lines that things are drawn along: a place for every `t` from 0 to 1, by how far along it is. */
import { counted, listed, placed, within } from "../limits";
import { add, dot, length, mix, scale, sub, unit, type V } from "../vector";

export type Way = (t: number) => V;

/** The most places a line may be given by. */
const MANY = 1000;

export const between = (a: V, b: V, t: number): V => [
	mix(a[0], b[0], t),
	mix(a[1], b[1], t),
	mix(a[2], b[2], t),
];

function checked(points: readonly V[]) {
	listed("places of a line", points, 2, MANY);
	for (const [i, point] of points.entries())
		for (const v of point) placed(`place ${i} of a line`, v);
}

/** The way along a row of places, straight from each to the next. */
function along(rows: readonly V[]): Way {
	const gone = [0];
	for (let i = 1; i < rows.length; i++)
		gone.push(gone[i - 1]! + length(sub(rows[i]!, rows[i - 1]!)));
	const whole = gone.at(-1)!;
	if (!(whole > 0))
		throw new RangeError("a line goes from a place to that same place");
	return (t) => {
		const far = Math.min(1, Math.max(0, t)) * whole;
		let [low, high] = [0, rows.length - 1];
		while (high - low > 1) {
			const middle = (low + high) >> 1;
			if (gone[middle]! <= far) low = middle;
			else high = middle;
		}
		const step = Math.max(gone[high]! - gone[low]!, 1e-12);
		return between(rows[low]!, rows[high]!, (far - gone[low]!) / step);
	};
}

/** A smooth line through all of the places. (Catmull and Rom's, by the root of the way between them: it makes no loops.) */
export function line(points: readonly V[], dense = 24): Way {
	checked(points);
	const last = points.length - 1;
	const at = (i: number): V =>
		i < 0
			? add(points[0]!, sub(points[0]!, points[1]!))
			: i > last
				? add(points[last]!, sub(points[last]!, points[last - 1]!))
				: points[i]!;
	const rows: V[] = [];
	for (let i = 0; i < last; i++) {
		const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
		const root = (p: V, q: V) => Math.sqrt(Math.max(length(sub(q, p)), 1e-9));
		const [before, own, after] = [root(a, b), root(b, c), root(c, d)];
		/** How it goes through the middle one of three places. */
		const through = (p: V, q: V, r: V, one: number, two: number) =>
			scale(
				add(
					add(scale(sub(q, p), 1 / one), scale(sub(r, p), 1 / (one + two)), -1),
					scale(sub(r, q), 1 / two),
				),
				own,
			);
		const from = through(a, b, c, before, own);
		const to = through(b, c, d, own, after);
		for (let k = 0; k < dense; k++) {
			const t = k / dense;
			const [t2, t3] = [t * t, t * t * t];
			rows.push(
				add(
					add(
						add(scale(b, 2 * t3 - 3 * t2 + 1), from, t3 - 2 * t2 + t),
						c,
						3 * t2 - 2 * t3,
					),
					to,
					t3 - t2,
				),
			);
		}
	}
	rows.push(points[last]!);
	return along(rows);
}

/**
 * `count` + 1 places on a line from 0 to 1, close together where it bends. `even`: how much they keep to an even
 * distance all the same, 0 to 1.
 */
export function fit(way: Way, count: number, even = 0.2): number[] {
	counted("steps along a line", count, 1, MANY);
	within("how even the steps are", even, 0, 1);
	const dense = 400;
	const places = Array.from({ length: dense + 1 }, (_, i) => way(i / dense));
	const steps = places.slice(1).map((p, i) => sub(p, places[i]!));
	const lengths = steps.map(length);
	const turns = places.map((_, i) => {
		const [a, b] = [steps[i - 1], steps[i]];
		if (!a || !b || !length(a) || !length(b)) return 0;
		return Math.acos(Math.min(1, Math.max(-1, dot(unit(a), unit(b)))));
	});
	const sum = (list: readonly number[]) => list.reduce((a, b) => a + b, 0) || 1;
	const [bent, whole] = [sum(turns), sum(lengths)];
	// (Where there is no bend to be close to, they are even.)
	const own = turns.some((turn) => turn > 1e-4) ? even : 1;
	const weight = [0];
	for (let i = 0; i < dense; i++)
		weight.push(
			weight[i]! +
				((1 - own) * (turns[i]! + turns[i + 1]!)) / 2 / bent +
				(own * lengths[i]!) / whole,
		);
	let k = 0;
	return Array.from({ length: count + 1 }, (_, i) => {
		if (!i || i === count) return i / count;
		const want = (weight[dense]! * i) / count;
		while (k < dense - 1 && weight[k + 1]! < want) k++;
		const step = Math.max(weight[k + 1]! - weight[k]!, 1e-12);
		return Math.min(1, (k + (want - weight[k]!) / step) / dense);
	});
}
