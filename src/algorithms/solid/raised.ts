/** Drawings that have become flat things: cut out, with the holes in them, and their edges taken off. */
import { counted, listed, positive, within } from "../limits";
import { triangulated } from "../triangles";
import { dot, mix, type V } from "../vector";
import type { Drawn } from "./drawing";
import { drawnIn, walked } from "./outlines";
import { corner, face, four, taken, type Solid } from "./pieces";
import type { Flat } from "./sections";

/** How the edges of a raised drawing are taken off: rounded in so many steps, or cut off flat (`cut`). */
type Edges = {
	steps?: number;
	cut?: boolean;
	/** How much of the room to its other side it may take, where a thing is slim. */
	share?: number;
};

/**
 * A drawing (an outline and the holes in it, as [x, y]) raised to a flat thing from `from` to `to` along z. `bevel`: metres
 * taken off its edges, less where it is slim or comes to a point; how, `edges` says. Where an outline turns by less than
 * `soft` degrees, its side looks round. `flush`: it lies on something with its back, which nobody sees and is left out.
 * `front`: the box for its front with the edges round that, if they are to be of something else.
 */
export function raised(
	out: Solid,
	drawing: Drawn,
	[from, to]: readonly [number, number],
	{
		bevel = 0,
		soft = 35,
		flush = false,
		edges: { steps = 1, cut = false, share } = {},
		front = out,
	}: {
		bevel?: number;
		soft?: number;
		flush?: boolean;
		edges?: Edges;
		front?: Solid;
	} = {},
) {
	listed("rings of a drawing", drawing, 1, 1000);
	positive("how thick a raised drawing is", to - from);
	within("its bevel", bevel, 0, (to - from) / 2);
	counted("steps over its edge", steps, 1, 24);
	const rings = drawing.map((ring, i) => walked(ring, i > 0));
	const all = drawnIn(rings, bevel, share);
	const least = Math.cos((soft * Math.PI) / 180);
	const inside: Flat[][] = [];
	const [fronts, backs]: [number[], number[]] = [[], []];
	for (const [nth, { at, looks }] of rings.entries()) {
		const { ways, much, inner } = all[nth]!;
		const many = at.length;
		const last = (i: number) => (i + many - 1) % many;
		/**
		 * Corners along its side, over its edge as far as `turn` (0: still on the side, to a quarter of a circle: on the
		 * flat of it), and looking `lean` that way: the number of each as the side after it has it, and as the one before.
		 */
		const side = (box: Solid, way: 1 | -1, turn: number, lean = turn) => {
			const [c, s] = [Math.cos(turn), Math.sin(turn)];
			const [flat, over] = [Math.cos(lean), way * Math.sin(lean)];
			const next: number[] = [];
			const before = at.map(([x, y], i) => {
				const [own, other] = [looks[i]!, looks[last(i)]!];
				const [far, up] = [much[i]! * (1 - c), much[i]! * (1 - s)];
				const place: V = [
					x + ways[i]![0] * far,
					y + ways[i]![1] * far,
					way > 0 ? to - up : from + (flush ? 0 : up),
				];
				const look = ([a, b]: Flat): V => {
					const long = Math.hypot(a, b);
					return [(a / long) * flat, (b / long) * flat, over];
				};
				if (own[0] * other[0] + own[1] * other[1] > least)
					return (next[i] = corner(
						box,
						place,
						look([own[0] + other[0], own[1] + other[1]]),
					));
				next[i] = corner(box, place, look(own));
				return corner(box, place, look(other));
			});
			return { next, before };
		};
		/** What is left of the flat of it. */
		const flat = (box: Solid, z: number, look: 1 | -1) =>
			inner.map(([x, y]) => corner(box, [x, y, z], [0, 0, look]));
		type Rim = ReturnType<typeof side>;
		/** From rim to rim over an edge, and the flat after it. */
		const edge = (box: Solid, way: 1 | -1, first: Rim) => {
			const quarter = Math.PI / 2;
			const pairs: [Rim, Rim][] = [];
			if (cut && bevel)
				pairs.push([
					side(box, way, 0, quarter / 2),
					side(box, way, quarter, quarter / 2),
				]);
			else
				for (let k = 1, was = first; k < steps && bevel; k++) {
					const own = side(box, way, (k / steps) * quarter);
					pairs.push([was, own]);
					was = own;
				}
			const cap = flat(box, way > 0 ? to : from, way);
			if (!cut && bevel)
				pairs.push([pairs.at(-1)?.[1] ?? first, { next: cap, before: cap }]);
			return { pairs, cap };
		};
		const low = side(out, -1, 0);
		const high = side(out, 1, 0);
		const top = edge(front, 1, front === out ? high : side(front, 1, 0));
		const foot = flush ? undefined : edge(out, -1, low);
		for (let i = 0; i < many; i++) {
			const j = (i + 1) % many;
			const between = (box: Solid, a: Rim, b: Rim) =>
				four(box, a.next[i]!, a.before[j]!, b.before[j]!, b.next[i]!);
			between(out, low, high);
			for (const [a, b] of top.pairs) between(front, a, b);
			for (const [a, b] of foot?.pairs ?? []) between(out, a, b);
		}
		inside.push(inner);
		fronts.push(...top.cap);
		if (foot) backs.push(...foot.cap);
	}
	const cuts = triangulated(inside.map((ring) => ring.flat()));
	for (const [box, own] of [
		[front, fronts],
		[out, backs],
	] as const)
		for (let t = 0; t < cuts.length && own.length; t += 3)
			face(box, own[cuts[t]!]!, own[cuts[t + 1]!]!, own[cuts[t + 2]!]!);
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
