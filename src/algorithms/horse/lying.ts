/** What lies on a horse, or grows on it: strands of hair, straps, and what is stood on its skin. */
import { add, cross, dot, scale, sub, unit, type V } from "../vector";
import { type Flesh, fourOf, type Skinned } from "./skin";

/** Shapes put together corner by corner, each corner with the bones that have it. */
export function gathered() {
	const position: number[] = [];
	const normal: number[] = [];
	const index: number[] = [];
	const joints: number[] = [];
	const weights: number[] = [];
	const more: Record<string, number[]> = {};
	return {
		/** Adds a corner, and says which it is. */
		corner(
			at: V,
			out: V,
			held: ReadonlyMap<string, number>,
			extra: Readonly<Record<string, number>> = {},
		) {
			position.push(...at);
			normal.push(...out);
			const four = fourOf(held);
			joints.push(...four.joints);
			weights.push(...four.weights);
			for (const [name, it] of Object.entries(extra))
				(more[name] ??= []).push(it);
			return position.length / 3 - 1;
		},
		face(...corners: number[]) {
			for (let k = 2; k < corners.length; k++)
				index.push(corners[0]!, corners[k - 1]!, corners[k]!);
		},
		done(): Skinned {
			return {
				position: Float32Array.from(position),
				normal: Float32Array.from(normal),
				index: Uint32Array.from(index),
				joints: Uint16Array.from(joints),
				weights: Float32Array.from(weights),
				extra: Object.fromEntries(
					Object.entries(more).map(([name, all]) => [
						name,
						{ size: 1 as const, data: Float32Array.from(all) },
					]),
				),
			};
		},
	};
}
export type Gathered = ReturnType<typeof gathered>;

/** Out of the skin at a place. */
export function outOf({ far }: Pick<Flesh, "far">, [x, y, z]: V): V {
	const S = 0.004;
	return unit([
		far(x + S, y, z) - far(x - S, y, z),
		far(x, y + S, z) - far(x, y - S, z),
		far(x, y, z + S) - far(x, y, z - S),
	]);
}
/** The same place, so far off the skin. */
export function setOn(flesh: Pick<Flesh, "far">, at: V, off: number): V {
	let it = at;
	for (let k = 0; k < 3; k++)
		it = add(it, outOf(flesh, it), off - flesh.far(...it));
	return it;
}

/** A strand: where it goes, which way is out of what it lies on, half its width and half its thickness at each place of it. */
export type Strand = {
	line: readonly V[];
	outs: readonly V[];
	wide(t: number): number;
	thick(t: number): number;
	held(t: number, at: V): ReadonlyMap<string, number>;
	extra?: Readonly<Record<string, number>>;
};
const ROUND = 6;
/** Adds a strand as a flat tube that ends in a point. */
export function strand(all: Gathered, it: Strand) {
	const { line, outs, extra } = it;
	const many = line.length;
	let before: number[] | undefined;
	for (let i = 0; i < many; i++) {
		const t = i / (many - 1);
		const way = unit(
			sub(line[Math.min(many - 1, i + 1)]!, line[Math.max(0, i - 1)]!),
		);
		const out = unit(sub(outs[i]!, scale(way, dot(outs[i]!, way))));
		const side = cross(way, out);
		const [w, h] = [it.wide(t), it.thick(t)];
		const held = it.held(t, line[i]!);
		const ring = Array.from({ length: ROUND }, (_, k) => {
			const turn = (k / ROUND) * 2 * Math.PI;
			const [c, s] = [Math.cos(turn), Math.sin(turn)];
			return all.corner(
				add(add(line[i]!, side, c * w), out, s * h),
				unit(add(scale(side, c * h), out, s * w)),
				held,
				{ along: t, ...extra },
			);
		});
		if (before)
			for (let k = 0; k < ROUND; k++) {
				const next = (k + 1) % ROUND;
				all.face(before[k]!, ring[k]!, ring[next]!, before[next]!);
			}
		before = ring;
	}
}
/**
 * Adds a strap that goes through places on the skin, flat on it: `wide` and `thick` in all, and a little off it. It is
 * `closed` if its end goes on in its beginning.
 */
export function strap(
	all: Gathered,
	flesh: Flesh,
	places: readonly V[],
	{
		wide,
		thick,
		closed = false,
		held,
	}: {
		wide: number;
		thick: number;
		closed?: boolean;
		held?: (at: V) => ReadonlyMap<string, number>;
	},
) {
	const many = places.length;
	const rings = places.map((at, i) => {
		const [a, b] = closed
			? [places[(i + many - 1) % many]!, places[(i + 1) % many]!]
			: [places[Math.max(0, i - 1)]!, places[Math.min(many - 1, i + 1)]!];
		const way = unit(sub(b, a));
		const own = outOf(flesh, at);
		const out = unit(sub(own, scale(way, dot(own, way))));
		const side = cross(way, out);
		const on = setOn(flesh, at, 0.002);
		const whose = (held ?? ((it: V) => flesh.held(...it)))(at);
		return [
			[-1, 0, -1],
			[-1, 1, -1],
			[-1, 1, 0],
			[1, 1, 0],
			[1, 1, 1],
			[1, 0, 1],
		].map(([s, h, edge]) =>
			all.corner(
				add(add(on, side, (s! * wide) / 2), out, h! * thick),
				edge ? scale(side, edge) : out,
				whose,
			),
		);
	});
	for (let i = 0; i < (closed ? many : many - 1); i++) {
		const [p, q] = [rings[i]!, rings[(i + 1) % many]!];
		for (const k of [0, 2, 4])
			all.face(p[k]!, q[k]!, q[k + 1]!, p[k + 1]!);
	}
}
/** Where a ray from within comes out of the skin. */
export function comesOut(
	{ far }: Pick<Flesh, "far">,
	from: V,
	way: V,
	most: number,
): V {
	let [low, high] = [0, most];
	for (let k = 0; k < 18; k++) {
		const middle = (low + high) / 2;
		if (far(...add(from, way, middle)) < 0) low = middle;
		else high = middle;
	}
	return add(from, way, low);
}
