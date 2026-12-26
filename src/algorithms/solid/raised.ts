/** Drawings that have become flat things: cut out, with the holes in them, and their edges taken off. */
import { listed, positive, within } from "../limits";
import { triangulated } from "../triangles";
import { dot, mix, type V } from "../vector";
import type { Drawn } from "./drawing";
import { corner, face, four, taken, type Solid } from "./pieces";
import type { Flat } from "./sections";

/** How much of the room to the other side of a thing its bevel takes at the most, and how fast it may grow along an edge. */
const SHARE = 0.55;
const GROWS = 0.5;

/** A ring as it is walked round with the thing to the left: its places, and the way each side of it looks. */
function walked(ring: readonly Flat[], hole: boolean) {
	const area = ring.reduce((sum, [a, b], i) => {
		const [c, d] = ring[(i + 1) % ring.length]!;
		return sum + a * d - c * b;
	}, 0);
	const at = area > 0 === hole ? ring.toReversed() : ring;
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

/**
 * A drawing (an outline and the holes in it, as [x, y]) raised to a flat thing from `from` to `to` along z. `bevel`: metres
 * taken off its edges, less where it is slim or comes to a point. Where an outline turns by less than `soft` degrees, its
 * side looks round. `flush`: it lies on something with its back, which nobody sees and is left out.
 */
export function raised(
	out: Solid,
	drawing: Drawn,
	[from, to]: readonly [number, number],
	{
		bevel = 0,
		soft = 35,
		flush = false,
	}: { bevel?: number; soft?: number; flush?: boolean } = {},
) {
	listed("rings of a drawing", drawing, 1, 1000);
	positive("how thick a raised drawing is", to - from);
	within("its bevel", bevel, 0, (to - from) / 2);
	const rings = drawing.map((ring, i) => walked(ring, i > 0));
	/** Places all along its edges, none so far from the next that a bevel could slip through; `side`: which edge that is. */
	const all = rings.flatMap(({ at, long }, ring) =>
		at.flatMap(([a, b], side) => {
			const [c, d] = at[(side + 1) % at.length]!;
			const many = bevel ? Math.min(100, Math.ceil(long[side]! / bevel)) : 1;
			return Array.from({ length: many }, (_, k) => ({
				a: mix(a, c, k / many),
				b: mix(b, d, k / many),
				ring,
				side,
				isEnd: !k,
			}));
		}),
	);
	const least = Math.cos((soft * Math.PI) / 180);
	const [front, back]: [Flat[][], number[]] = [[], []];
	const fronts: number[] = [];
	for (const [nth, { at, long, looks }] of rings.entries()) {
		const many = at.length;
		const last = (i: number) => (i + many - 1) % many;
		/** From each place straight in, so far that both of its sides are one further in. */
		const ways = looks.map((own, i): Flat => {
			const before = looks[last(i)]!;
			const by = Math.max(0.1, 1 + own[0] * before[0] + own[1] * before[1]);
			return [-(own[0] + before[0]) / by, -(own[1] + before[1]) / by];
		});
		const much = at.map(([x, y], i) => {
			const [wx, wy] = ways[i]!;
			const far = Math.hypot(wx, wy);
			if (!bevel || far < 1e-6) return 0;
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
			return Math.min(bevel, (SHARE * room) / far);
		});
		for (let k = 1; k < 2 * many; k++) {
			const [i, j] = [k % many, 2 * many - 1 - k];
			much[i] = Math.min(much[i]!, much[last(i)]! + GROWS * long[last(i)]!);
			const own = j % many;
			much[own] = Math.min(
				much[own]!,
				much[(own + 1) % many]! + GROWS * long[own]!,
			);
		}
		/** The place that is left of the flat of it. */
		const inner = at.map(([x, y], i): Flat => [
			x + ways[i]![0] * much[i]!,
			y + ways[i]![1] * much[i]!,
		]);
		/** Corners along its side, so high: the number of each as the side after it has it, and as the one before. */
		const side = (up: (i: number) => number) => {
			const next: number[] = [];
			const before = at.map(([x, y], i) => {
				const [own, other] = [looks[i]!, looks[last(i)]!];
				const place: V = [x, y, up(i)];
				if (own[0] * other[0] + own[1] * other[1] > least)
					return (next[i] = corner(out, place, [
						own[0] + other[0],
						own[1] + other[1],
						0,
					]));
				next[i] = corner(out, place, [...own, 0]);
				return corner(out, place, [...other, 0]);
			});
			return { next, before };
		};
		const flat = (z: number, look: 1 | -1) =>
			inner.map(([x, y]) => corner(out, [x, y, z], [0, 0, look]));
		const low = side((i) => from + (flush ? 0 : much[i]!));
		const high = side((i) => to - much[i]!);
		const top = flat(to, 1);
		const foot = flush ? undefined : flat(from, -1);
		for (let i = 0; i < many; i++) {
			const j = (i + 1) % many;
			four(out, low.next[i]!, low.before[j]!, high.before[j]!, high.next[i]!);
			if (!bevel) continue;
			four(out, high.next[i]!, high.before[j]!, top[j]!, top[i]!);
			if (foot) four(out, low.next[i]!, low.before[j]!, foot[j]!, foot[i]!);
		}
		front.push(inner);
		fronts.push(...top);
		if (foot) back.push(...foot);
	}
	const cut = triangulated(front.map((ring) => ring.flat()));
	for (const own of flush ? [fronts] : [fronts, back])
		for (let t = 0; t < cut.length; t += 3)
			face(out, own[cut[t]!]!, own[cut[t + 1]!]!, own[cut[t + 2]!]!);
}

/** Cuts every triangle through which a plane goes, `far` along `way`: a colour can change there. */
export function scored(out: Solid, way: V, far: number) {
	const off = Array.from(
		{ length: out.position.length / 3 },
		(_, i) => dot(taken(out.position, i), way) - far,
	);
	const near = 1e-7;
	const cuts = new Map<string, number>();
	const between = (i: number, k: number) => {
		const [a, b] = i < k ? [i, k] : [k, i];
		const name = `${a} ${b}`;
		let own = cuts.get(name);
		if (own === undefined) {
			const t = off[a]! / (off[a]! - off[b]!);
			const on = (list: readonly number[]) => {
				const [p, q] = [taken(list, a), taken(list, b)];
				return p.map((v, n) => mix(v, q[n]!, t)) as unknown as V;
			};
			own = corner(out, on(out.position), on(out.normal));
			cuts.set(name, own);
		}
		return own;
	};
	const was = out.index;
	out.index = [];
	for (let t = 0; t < was.length; t += 3) {
		const own = [was[t]!, was[t + 1]!, was[t + 2]!] as const;
		const sides = own.map((i) =>
			Math.abs(off[i]!) < near ? 0 : Math.sign(off[i]!),
		);
		if (!(sides.includes(1) && sides.includes(-1))) {
			out.index.push(...own);
			continue;
		}
		for (const side of [1, -1]) {
			const loop = own.flatMap((i, n) => {
				const m = (n + 1) % 3;
				return [
					...(sides[n] === -side ? [] : [i]),
					...(sides[n]! * sides[m]! < 0 ? [between(i, own[m]!)] : []),
				];
			});
			if (loop.length === 4) four(out, loop[0]!, loop[1]!, loop[2]!, loop[3]!);
			else face(out, loop[0]!, loop[1]!, loop[2]!);
		}
	}
}
