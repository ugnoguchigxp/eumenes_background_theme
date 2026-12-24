import { noise2 } from "../value-noise";
import { clamp, mix, smooth, type V } from "../vector";
import { corridor } from "./corridor";
import { LAND } from "./grounds";
import { toPool } from "./pond-shape";
import { fromAbove, type WaterFace } from "./rim";
import type { Span } from "./tour";
import type { Yard } from "./yard";

/**
 * What lies beside a corridor from hall to hall: on the one kind of them moss with shrubs and stones, on the other
 * (`Span.wet`) a pond that it goes over. By `l`, metres along it, and `u`, metres to its right.
 */

/** The pond's face lies there: a little over the land round it, whose banks hold it. */
export const POOL = LAND + 0.05;
/** The land that is shaped beside it goes so far out. */
export const SIDE = { dry: 6, wet: 11.5 } as const;

/** How high the ground lies beside a corridor there: moss in low cushions, a pond's bed and its banks. */
export function sideHigh({ from: a, to: b, wet }: Span, s: number, u: number) {
	const reach = wet ? SIDE.wet : SIDE.dry;
	const out = Math.abs(u);
	const swell = Math.max(0, noise2(s * 0.42, u * 0.42 + 30, 6) - 0.35);
	const ends = Math.min(s - a - 0.6, b - 0.6 - s, 1);
	const cushions = 0.3 * swell * ends * clamp(reach - out, 0, 1);
	if (!wet) return LAND + cushions;
	const off = toPool(s - a, u);
	if (off < 0) return LAND - 0.03 - 0.1 * smooth(0, 0.6, -off);
	return mix(
		LAND + 0.03,
		LAND + cushions + 0.2 * smooth(6, 1.5, off) * smooth(reach, reach - 3, out),
		smooth(0, 1.1, off),
	);
}

/** That pond's face, and the pebbles at its edge. */
export function poolFace(
	put: (l: number, u: number, h: number) => V,
): WaterFace {
	const [from, to, half, step] = [4, 26, 10.5, 0.42];
	const [many, across] = [(to - from) / step, (2 * half) / step].map(
		Math.round,
	) as [number, number];
	const face = {
		places: [] as V[],
		index: [] as number[],
		deep: [] as number[],
		on: [] as V[],
	};
	for (let k = 0; k <= many; k++)
		for (let i = 0; i <= across; i++) {
			const [l, u] = [mix(from, to, k / many), mix(-half, half, i / across)];
			const off = toPool(l, u);
			face.places.push(put(l, u, POOL));
			face.on.push([l, 0, u]);
			face.deep.push(off > 0 ? -off : 0.75 * smooth(0, 1.8, -off));
			if (!k || !i) continue;
			const a = k * (across + 1) + i;
			const b = a - across - 1;
			if ([a, a - 1, b, b - 1].every((one) => face.deep[one]! < -0.98))
				continue;
			face.index.push(b - 1, a - 1, b, b, a - 1, a);
		}
	return fromAbove(face);
}

/** Where shrubs begin beside a corridor: out of its eaves' drip. */
export const CLEAR = corridor.over - 0.15;

/** What grows and stands beside a corridor over moss; `side`: where its basin is not. */
export function mossSide(yard: Yard, side: number, long: number) {
	const { random, clump, tree, shrub, anySort, three } = yard;
	tree("maple", long * 0.36, side * 5.9, 0.56);
	tree("trained", long * 0.7, side * 5.2, 0.9);
	tree("maple", long * 0.52, -side * 6.4, 0.5);
	three(long * 0.27, side * 4.4, 0.95);
	clump(long * 0.16, side * 4.2, 1.9, 6);
	clump(long * 0.44, side * 4.9, 1.7, 6);
	clump(long * 0.88, side * 4.3, 2, 7);
	clump(long * 0.12, -side * 4.6, 1.8, 6);
	clump(long * 0.42, -side * 4.4, 1.9, 7);
	clump(long * 0.62, -side * 4.7, 1.7, 5);
	clump(long * 0.92, -side * 4.5, 1.8, 6);
	for (const u of [-1, 1])
		for (let l = 1.6; l < long - 1.4; l += 1.8 + random())
			shrub(l, u * mix(3, 4.2, random()), mix(0.65, 1.1, random()), anySort());
	behind(yard, long, 7.4);
}

/** The same beside one that goes over a pond: stones and shrubs at its edge, a lantern in the shallows, and trees that lean over it. */
export function pondSide(yard: Yard, long: number) {
	const { random, clump, tree, shrub, stone, thing, anySort } = yard;
	/** Along the edge, about so many metres apart: places on it and the way that the land lies. */
	const edge: { l: number; u: number; out: readonly [number, number] }[] = [];
	for (let k = 0; k < 90; k++) {
		const a = (k / 90) * 2 * Math.PI;
		let r = 1;
		while (r < 14 && toPool(15 + r * Math.cos(a), r * Math.sin(a)) < 0)
			r += 0.05;
		const [l, u] = [15 + r * Math.cos(a), r * Math.sin(a)];
		const e = 0.05;
		const x = toPool(l + e, u) - toPool(l - e, u);
		const y = toPool(l, u + e) - toPool(l, u - e);
		const size = Math.hypot(x, y) || 1;
		edge.push({ l, u, out: [x / size, y / size] });
	}
	const lamp = edge.reduce((a, b) =>
		Math.hypot(b.l - 9.3, b.u + 2.9) < Math.hypot(a.l - 9.3, a.u + 2.9) ? b : a,
	);
	thing(
		"lantern-snow",
		lamp.l + 0.2 * lamp.out[0],
		lamp.u + 0.2 * lamp.out[1],
		{ turn: 0.7, r: 0.5 },
	);
	let last: readonly [number, number] = [99, 99];
	let room = 0;
	for (const { l, u, out } of edge) {
		if (Math.abs(u) < 2.5 || Math.hypot(l - last[0], u - last[1]) < room)
			continue;
		last = [l, u];
		if (random() < 0.62) {
			const size = mix(0.5, 1.35, random() ** 1.5);
			stone(
				random() < 0.8 ? "low" : "tall",
				l + 0.12 * out[0],
				u + 0.12 * out[1],
				[size, size * mix(0.5, 0.8, random()), size * 0.7],
				{ sunk: 0.14, moss: 1.2 },
			);
			room = size * 0.85;
		} else {
			const wide = mix(0.8, 1.6, random());
			shrub(
				l + out[0] * (0.42 * wide + 0.3),
				u + out[1] * (0.42 * wide + 0.3),
				wide,
				anySort(),
			);
			room = wide * 0.8;
		}
	}
	tree("trained", 5.4, 5.6, 0.95);
	tree("trained", 23.8, -4.8, 0.88);
	tree("maple", 24.6, 6.6, 0.52);
	tree("maple", 4.6, -7.6, 0.55);
	clump(3.4, 4.1, 1.7, 6);
	clump(3.6, -4.2, 1.9, 7);
	clump(26.4, 4.2, 1.9, 7);
	clump(26.2, -4.3, 1.8, 6);
	clump(15, 9.6, 1.9, 5);
	clump(15.4, -9.2, 1.8, 5);
	behind(yard, long, 11);
}

/** What closes it off from the wood. */
function behind({ random, shrub }: Yard, long: number, off: number) {
	for (const side of [-1, 1])
		for (const row of [0, 1.7])
			for (let l = 1.4; l < long - 1; l += 1.8 + 0.8 * random())
				shrub(
					l,
					side * (off + row + 0.8 * random()),
					mix(1.8, 2.7, random()),
					random() < 0.7 ? "camellia" : "azalea",
					{ wild: true, tall: 0.68 },
				);
}
