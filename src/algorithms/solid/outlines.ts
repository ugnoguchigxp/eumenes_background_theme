/** What is done with outlines before they become things: each drawn in or out, many that lie over one another made one. */
import { mix } from "../vector";
import type { Drawn } from "./drawing";
import type { Flat } from "./sections";

/** How much of the room to the other side a line that is drawn in takes at the most, and how fast that may grow along it. */
const SHARE = 0.55;
const GROWS = 0.5;

/** Twice what is within a ring: more than 0, if it goes round to the left. */
const turnOf = (ring: readonly Flat[]) =>
	ring.reduce((sum, [a, b], i) => {
		const [c, d] = ring[(i + 1) % ring.length]!;
		return sum + a * d - c * b;
	}, 0);

export type Walked = {
	at: readonly Flat[];
	long: readonly number[];
	looks: readonly Flat[];
};
/** A ring as it is walked round with the thing to the left: its places, and the way each side of it looks. */
export function walked(ring: readonly Flat[], hole: boolean): Walked {
	const at = turnOf(ring) > 0 === hole ? ring.toReversed() : ring;
	const long = at.map(([a, b], i) => {
		const [c, d] = at[(i + 1) % at.length]!;
		return Math.hypot(c - a, d - b);
	});
	const looks = at.map(([a, b], i): Flat => {
		const [c, d] = at[(i + 1) % at.length]!;
		if (!(long[i]! > 0))
			throw new RangeError(`places ${i} and the next of a drawing are one`);
		return [(d - b) / long[i]!, (a - c) / long[i]!];
	});
	return { at, long, looks };
}

/** An edge of a ring: its number, that of the ring, its two ends and how far it goes along x. */
type Side = {
	ring: number;
	nth: number;
	a: Flat;
	b: Flat;
	low: number;
	high: number;
};
/** Has `found` told of all edges that cross one another, and how far along each that is; in one ring too, if `within`. */
function crossings(
	rings: readonly (readonly Flat[])[],
	found: (one: Side, two: Side, t: number, u: number) => void,
	within = false,
) {
	const sides = rings
		.flatMap((ring, k) =>
			ring.map((a, nth): Side => {
				const b = ring[(nth + 1) % ring.length]!;
				const [low, high] = [Math.min(a[0], b[0]), Math.max(a[0], b[0])];
				return { ring: k, nth, a, b, low, high };
			}),
		)
		.toSorted((one, two) => one.low - two.low);
	for (const [i, one] of sides.entries()) {
		const { a, b } = one;
		const [ux, uy] = [b[0] - a[0], b[1] - a[1]];
		const [low, high] = [Math.min(a[1], b[1]), Math.max(a[1], b[1])];
		for (let k = i + 1; k < sides.length; k++) {
			const two = sides[k]!;
			if (two.low > one.high) break;
			const { a: c, b: d } = two;
			if ((c[1] > high && d[1] > high) || (c[1] < low && d[1] < low)) continue;
			// (Those that meet at a corner do no more than that.)
			if (one.ring === two.ring && (!within || a === d || b === c)) continue;
			const [vx, vy] = [d[0] - c[0], d[1] - c[1]];
			const by = ux * vy - uy * vx;
			if (!by) continue;
			const [wx, wy] = [c[0] - a[0], c[1] - a[1]];
			const [t, u] = [(wx * vy - wy * vx) / by, (wx * uy - wy * ux) / by];
			if (t > 0 && t < 1 && u > 0 && u < 1) found(one, two, t, u);
		}
	}
}

/** Where lines that are drawn in would cross, they go so much less far, and so often at the most that is tried. */
const LESS = 0.6;
const TRIES = 16;
/**
 * How each place of these rings goes in, if their sides do by `by`: the way there, and how much of it, for where there is
 * little room it is less, and nowhere so much that they would cross. `share`: of that room, at the most; `thorn`: no
 * corner goes further than so many times as far as its sides.
 */
export function drawnIn(
	rings: readonly Walked[],
	by: number,
	share = SHARE,
	thorn = Infinity,
) {
	/** Places all along the edges, none so far from the next that it could be slipped through; `side`: which edge that is. */
	const all = rings.flatMap(({ at, long }, ring) =>
		at.flatMap(([a, b], side) => {
			const [c, d] = at[(side + 1) % at.length]!;
			const many = by ? Math.min(100, Math.ceil(long[side]! / by)) : 1;
			return Array.from({ length: many }, (_, k) => ({
				a: mix(a, c, k / many),
				b: mix(b, d, k / many),
				ring,
				side,
				isEnd: !k,
			}));
		}),
	);
	const out = rings.map(({ at, long, looks }, nth) => {
		const many = at.length;
		const last = (i: number) => (i + many - 1) % many;
		/** From each place straight in, so far that both of its sides are one further in. */
		const ways = looks.map((own, i): Flat => {
			const before = looks[last(i)]!;
			const by = Math.max(0.1, 1 + own[0] * before[0] + own[1] * before[1]);
			const way: Flat = [
				-(own[0] + before[0]) / by,
				-(own[1] + before[1]) / by,
			];
			const less = Math.min(1, thorn / (Math.hypot(...way) || 1));
			return less < 1 ? [way[0] * less, way[1] * less] : way;
		});
		const much = at.map(([x, y], i) => {
			const [wx, wy] = ways[i]!;
			const far = Math.hypot(wx, wy);
			if (!by || far < 1e-6) return 0;
			// The largest circle that touches the edge here and has nothing of the edge in it.
			let room = Infinity;
			for (const { a, b, ring, side, isEnd } of all) {
				// (The two edges that meet here are what it touches: only where they end is something else.)
				if (!isEnd && ring === nth && (side === i || side === last(i)))
					continue;
				const ahead = ((a - x) * wx + (b - y) * wy) / far;
				if (ahead > 1e-9)
					room = Math.min(room, ((a - x) ** 2 + (b - y) ** 2) / (2 * ahead));
			}
			return Math.min(by, (share * room) / far);
		});
		/** Nowhere does it change by much from one place to the next. */
		const evened = () => {
			for (let k = 1; k < 2 * many; k++) {
				const [i, j] = [k % many, 2 * many - 1 - k];
				much[i] = Math.min(much[i]!, much[last(i)]! + GROWS * long[last(i)]!);
				const own = j % many;
				much[own] = Math.min(
					much[own]!,
					much[(own + 1) % many]! + GROWS * long[own]!,
				);
			}
		};
		evened();
		/** Where its places are then. */
		const inner = () =>
			at.map(([x, y], i): Flat => [
				x + ways[i]![0] * much[i]!,
				y + ways[i]![1] * much[i]!,
			]);
		return { ways, much, evened, inner };
	});
	for (let left = by ? TRIES : 0; left > 0; left--) {
		const tight = new Set<number>();
		crossings(
			out.map(({ inner }) => inner()),
			(...sides) => {
				for (const { ring, nth } of sides.slice(0, 2) as Side[])
					for (const i of [nth, (nth + 1) % rings[ring]!.at.length])
						tight.add(ring * 1e6 + i);
			},
			true,
		);
		if (!tight.size) break;
		for (const own of tight) {
			const [ring, i] = [Math.floor(own / 1e6), own % 1e6];
			out[ring]!.much[i]! *= left > 1 ? LESS : 0;
		}
		for (const { evened } of out) evened();
	}
	return out.map(({ ways, much, inner }) => ({ ways, much, inner: inner() }));
}

/** A corner that is drawn out goes no further than so many times as far as its sides do: it would become a thorn. */
const THORN = 1.6;
/** A drawing with all of its lines so much broader, or slimmer if `by` is less than 0. Nothing in it closes up or goes away. */
export function grown(drawing: Drawn, by: number): Drawn {
	if (!by) return drawing;
	const out = by > 0;
	const rings = drawing.map((ring, i) => walked(ring, i > 0 !== out));
	return drawnIn(rings, Math.abs(by), SHARE, THORN).map(({ inner }) => inner);
}

/** How far places go along x (0) or y (1). */
function endsOf(places: readonly Flat[], k: 0 | 1): readonly [number, number] {
	let [from, to] = [Infinity, -Infinity];
	for (const place of places) {
		from = Math.min(from, place[k]);
		to = Math.max(to, place[k]);
	}
	return [from, to];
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

/** Rings that do not cross, as the drawings that they are: each with the holes in it, and what lies in a hole by itself. */
export function pieced(rings: readonly (readonly Flat[])[]): Drawn[] {
	/** Those that a ring lies in. */
	const about = rings.map((own) =>
		rings.filter((other) => other !== own && isIn(own[0]!, other)),
	);
	return rings.flatMap((own, i) =>
		about[i]!.length % 2
			? []
			: [
					[
						own,
						// (Those right in it, and not in what lies in a hole of it.)
						...rings.filter(
							(other, k) =>
								about[k]!.includes(own) &&
								about[k]!.length === about[i]!.length + 1,
						),
					],
				],
	);
}

/** Of how large all of it is: two rings never have an edge in just the same place, and what is smaller than a speck goes. */
const NUDGE = 1e-7;
const SPECK = 1e-5;

/** All that rings go round at least once, those that go to the left more often than those to the right, as drawings. */
function covered(outlines: readonly (readonly Flat[])[]): Drawn[] {
	const flat = outlines.flat();
	const large = [0, 1].reduce((sum, k) => {
		const [from, to] = endsOf(flat, k as 0 | 1);
		return sum + to - from;
	}, 0);
	const places: Flat[] = [];
	/** Each ring, moved aside by hardly anything. */
	const rings = outlines.map((ring, nth) => {
		const [dx, dy] = [nth * 0.618 + 0.3, nth * 0.414 + 0.7].map(
			(v) => (v % 1) * NUDGE * large,
		) as [number, number];
		const first = places.length;
		places.push(...ring.map(([x, y]): Flat => [x + dx, y + dy]));
		const at = places.slice(first);
		return { first, at, ends: [endsOf(at, 0), endsOf(at, 1)] as const };
	});
	/** Where each edge is cut, from its beginning on. */
	const cuts = new Map<number, { t: number; at: number }[]>();
	const crossed = new Set<number>();
	crossings(
		rings.map(({ at }) => at),
		({ ring, nth, a, b }, two, t, u) => {
			const at = places.push([mix(a[0], b[0], t), mix(a[1], b[1], t)]) - 1;
			for (const [k, i, far] of [
				[ring, nth, t],
				[two.ring, two.nth, u],
			] as const) {
				const from = rings[k]!.first + i;
				cuts.set(from, [...(cuts.get(from) ?? []), { t: far, at }]);
				crossed.add(k);
			}
		},
		true,
	);

	/** An edge stays where nothing goes round what is on its right, and one ring round what is on its left. */
	const isOuter = (from: number, to: number, ring: number, nth: number) => {
		const [[a, b], [c, d]] = [places[from]!, places[to]!];
		// (Counted along a line that goes off from its middle, across it, more or less.)
		const upright = Math.abs(d - b) >= Math.abs(c - a);
		const [k, j] = upright ? ([0, 1] as const) : ([1, 0] as const);
		const place = [(a + c) / 2, (b + d) / 2] as const;
		const [far, at] = [place[k], place[j]];
		let sum = 0;
		for (const [other, { at: own, ends }] of rings.entries()) {
			const [low, high] = ends[j];
			if (at < low || at > high || far > ends[k][1]) continue;
			for (const [i, p] of own.entries()) {
				const q = own[(i + 1) % own.length]!;
				if (p[j] > at === q[j] > at || (other === ring && i === nth)) continue;
				if (p[k] + ((q[k] - p[k]) * (at - p[j])) / (q[j] - p[j]) > far)
					sum += q[j] > p[j] === upright ? 1 : -1;
			}
		}
		// (That is how it is on the side where the line goes: this is its right, if it goes up, or if it goes to the left.)
		const isRight = upright ? d > b : c < a;
		return sum === (isRight ? 0 : 1);
	};
	const kept: Flat[][] = [];
	for (const [nth, { first, at }] of rings.entries())
		if (!crossed.has(nth) && isOuter(first, first + 1, nth, 0)) kept.push(at);
	const next = new Map<number, number>();
	for (const ring of crossed) {
		const { first, at: own } = rings[ring]!;
		for (const nth of own.keys()) {
			const all = [
				first + nth,
				...(cuts.get(first + nth) ?? [])
					.toSorted((a, b) => a.t - b.t)
					.map(({ at }) => at),
				first + ((nth + 1) % own.length),
			];
			for (const [k, a] of all.slice(0, -1).entries())
				if (isOuter(a, all[k + 1]!, ring, nth)) next.set(a, all[k + 1]!);
		}
	}
	const speck = SPECK * large;
	while (next.size) {
		const ring: Flat[] = [];
		const [start] = next.keys();
		for (let at: number | undefined = start; at !== undefined;) {
			const place = places[at]!;
			const last = ring.at(-1);
			if (!last || Math.hypot(place[0] - last[0], place[1] - last[1]) > speck)
				ring.push(place);
			const to: number | undefined = next.get(at);
			next.delete(at);
			at = to;
		}
		// (It ends where it began.)
		const [[a, b], [c, d]] = [ring[0]!, ring.at(-1)!];
		if (ring.length > 1 && Math.hypot(a - c, b - d) <= speck) ring.pop();
		if (ring.length > 2 && Math.abs(turnOf(ring)) > speck * large)
			kept.push(ring);
	}
	return pieced(kept);
}

/**
 * Drawings that may lie over one another, as the drawings of all that they cover together. None of them crosses itself.
 */
export const merged = (drawings: readonly Drawn[]): Drawn[] =>
	covered(
		drawings.flatMap((rings) => rings.map((ring, i) => walked(ring, i > 0).at)),
	);

/** Corners that turn by more than this are cut off when they go out: the cosine. And how far a round one goes at a time. */
const POINTED = -0.2;
const ROUNDLY = Math.PI / 5;
/** No two edges go out by just as much as one another: what would close up just so is a little open, or over itself. */
const APART = 1e-6;
/**
 * All that is within `by` of drawings, or if that is less than 0 what of them is as far as that from everything else.
 * What is slimmer than that goes away, what is nearer to one another grows into one, and holes close.
 */
export function bordered(drawings: readonly Drawn[], by: number): Drawn[] {
	const rings = drawings.flatMap((drawing) =>
		drawing.map((ring, nth) => {
			const { at, long, looks } = walked(ring, nth > 0);
			return at.flatMap(([x, y], i): Flat[] => {
				const last = (i + at.length - 1) % at.length;
				const [[a, b], [c, d]] = [looks[last]!, looks[i]!];
				const [was, own] = [last, i].map(
					(k) => by * (1 + APART * ((k * 0.618) % 1)),
				) as [number, number];
				const [turn, same] = [a * d - b * c, a * c + b * d];
				/** Where both edges meet when they have gone out. */
				const meet: Flat = [
					x + (was * a + own * c) / (1 + same),
					y + (was * b + own * d) / (1 + same),
				];
				const [from, to]: Flat[] = [
					[x + was * a, y + was * b],
					[x + own * c, y + own * d],
				];
				if (turn * by <= 0) {
					// (If they are too short to meet, they go back to where they were, round what counts less than nothing.)
					const far = Math.abs(by * turn) / (1 + same);
					const isNear = far < 0.5 * Math.min(long[last]!, long[i]!);
					return isNear ? [meet] : [from!, [x, y], to!];
				}
				if (same > POINTED) return [meet];
				const all = Math.atan2(turn, same);
				const many = Math.ceil(Math.abs(all) / ROUNDLY);
				return Array.from({ length: many + 1 }, (_, k): Flat => {
					const [e, f] = [
						Math.cos((all * k) / many),
						Math.sin((all * k) / many),
					];
					return [x + by * (a * e - b * f), y + by * (a * f + b * e)];
				});
			});
		}),
	);
	return covered(rings);
}
