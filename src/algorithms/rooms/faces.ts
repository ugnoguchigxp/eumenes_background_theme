/**
 * The large faces of a room: walls with holes in them, floors and ceilings. They are cut into fields, for shade to lie in
 * their corners, and where a hole, a ridge or another stuff begins.
 */
import type { V } from "../vector";
import { triangulated } from "../triangles";
import type { P } from "./kinds";
import { type Hole, startsOf } from "./openings";
import { after, boundsOf, doubled, inside } from "./outline";
import { growing } from "./pieces";

const CELL = 0.12;
/** What two places have the same of, if they are the same to a hundredth of a millimetre. */
const keyOf = (a: number, b: number) =>
	Math.round(a * 1e5) * 4e6 + Math.round(b * 1e5) + 1e6;

/** What of a shape is on that side of a line on which `keeps` is more than 0. */
function cut(shape: readonly P[], keeps: (p: P) => number): P[] {
	return shape.flatMap((a, i): P[] => {
		const b = after(shape, i);
		const [s, t] = [keeps(a), keeps(b)];
		const between: P = [
			a[0] + ((b[0] - a[0]) * s) / (s - t),
			a[1] + ((b[1] - a[1]) * s) / (s - t),
		];
		if (s >= 0) return t >= 0 ? [a] : [a, between];
		return t > 0 ? [between] : [];
	});
}

/** A floor that looks up, or a ceiling that looks down: `up` is how high it is, and `side` on which side of a ridge. */
export function level(
	outline: readonly P[],
	cell: number,
	{
		up = () => 0,
		looks = 1,
		side,
		turned = false,
	}: {
		up?: (p: P) => number;
		looks?: 1 | -1;
		side?: ((p: P) => number) | undefined;
		/** Whether its stuff lies along z, not along x. */
		turned?: boolean;
	} = {},
) {
	const out = growing();
	const { left, right, back, front } = boundsOf(outline);
	const ids = new Map<number, number>();
	/** Whether a wall goes through a field. */
	const crossed = (x: number, z: number) =>
		outline.some(([ax, az], i) => {
			const [bx, bz] = after(outline, i);
			return (
				Math.min(ax, bx) <= x + cell &&
				Math.max(ax, bx) >= x &&
				Math.min(az, bz) <= z + cell &&
				Math.max(az, bz) >= z
			);
		});
	const lay = (shape: readonly P[], half: 0 | 1) => {
		if (shape.length < 3 || Math.abs(doubled(shape)) < 2e-7) return;
		// (It leans the same way all over a field.)
		const mean = [0, 1].map(
			(k) => shape.reduce((sum, p) => sum + p[k]!, 0) / shape.length,
		) as [number, number];
		const h = 1e-4;
		const slope = (x: number, z: number) =>
			(up([mean[0] + x, mean[1] + z]) - up([mean[0] - x, mean[1] - z])) /
			(2 * h);
		const [sx, sz] = [slope(h, 0), slope(0, h)];
		const by = looks / Math.hypot(sx, 1, sz);
		const look: V = [-sx * by, by, -sz * by];
		const own = shape.map((p) => {
			const key = keyOf(p[0] - left, p[1] - back) * 2 + half;
			const there =
				ids.get(key) ??
				out.corner([p[0], up(p), p[1]], look, [
					p[turned ? 1 : 0],
					p[turned ? 0 : 1],
					0,
				]);
			ids.set(key, there);
			return there;
		});
		const all = triangulated([shape.flat()]);
		for (let i = 0; i < all.length; i += 3) {
			const [a, b, c] = [0, 1, 2].map((k) => own[all[i + k]!]!) as [
				number,
				number,
				number,
			];
			out.index.push(a, ...(looks > 0 ? [b, c] : [c, b]));
		}
	};
	const [nx, nz] = [
		Math.ceil((right - left) / cell),
		Math.ceil((front - back) / cell),
	];
	for (let i = 0; i < nx; i++)
		for (let j = 0; j < nz; j++) {
			const [x, z] = [left + i * cell, back + j * cell];
			let shape: P[] = [
				[x, z],
				[x, z + cell],
				[x + cell, z + cell],
				[x + cell, z],
			];
			if (crossed(x, z)) {
				shape = [...outline].toReversed();
				for (const keeps of [
					(p: P) => p[0] - x,
					(p: P) => x + cell - p[0],
					(p: P) => p[1] - z,
					(p: P) => z + cell - p[1],
				])
					shape = cut(shape, keeps);
			} else if (!inside(outline, [x + cell / 2, z + cell / 2])) continue;
			if (!side) lay(shape, 0);
			else {
				lay(cut(shape, side), 0);
				lay(
					cut(shape, (p) => -side(p)),
					1,
				);
			}
		}
	return out.mesh();
}

/** What a wall is asked for by. */
type Face = {
	long: number;
	holes: readonly Hole[];
	/** How high the ceiling is over a place along it, and where that bends. */
	roof: (a: number) => number;
	ridges: readonly number[];
	/** Heights at which another stuff begins. */
	bands: readonly number[];
	/** Where its left end lies on its stuff. */
	from: number;
	/** How far the way it looks is turned to the left at both its ends: a piece of a curve. */
	bends: P;
	/** How large its fields are. */
	cell?: number;
};

/** A wall seen from within, a shape for each of its bands from the lowest up. */
export function face({
	long,
	holes,
	roof,
	ridges,
	bands,
	from,
	bends,
	cell = CELL,
}: Face) {
	const outs = Array.from({ length: bands.length + 1 }, growing);
	const ids = outs.map(() => new Map<number, number>());
	const marks = [
		0,
		long,
		...ridges,
		...holes.flatMap((h) => [h.from, h.to, ...h.breaks]),
	]
		.filter((a) => a >= 0 && a <= long)
		.toSorted((a, b) => a - b)
		.filter((a, i, all) => !i || a - all[i - 1]! > 1e-5);
	const corner = (band: number, a: number, up: number) => {
		const key = keyOf(a, up);
		const own = ids[band]!;
		const turn = bends[0] + ((bends[1] - bends[0]) * a) / long;
		const there =
			own.get(key) ??
			outs[band]!.corner(
				[a, up, 0],
				[Math.sin(turn), 0, Math.cos(turn)],
				[from + a, up, 0],
			);
		own.set(key, there);
		return there;
	};
	const rows = (low: number, high: number) => {
		const all: number[] = bands.filter((b) => b > low && b < high);
		for (let k = Math.floor(low / cell) + 1; k * cell < high; k++)
			if (all.every((b) => Math.abs(b - k * cell) > 0.02)) all.push(k * cell);
		return all.toSorted((a, b) => a - b);
	};
	/** Between two lines, from one height at either to another. */
	const strip = (a: number, b: number, low: P, high: P) => {
		let [left, right] = low;
		if (high[0] - left < 1e-5 && high[1] - right < 1e-5) return;
		for (const row of [
			...rows(Math.min(left, right), Math.max(...high)),
			Infinity,
		]) {
			const [l, r] = [
				Math.min(high[0], Math.max(left, row)),
				Math.min(high[1], Math.max(right, row)),
			];
			const middle = (left + right + l + r) / 4;
			const band = bands.filter((b) => b < middle).length;
			const own = [
				corner(band, a, left),
				corner(band, b, right),
				corner(band, b, r),
				corner(band, a, l),
			] as const;
			if (r > right + 1e-9) outs[band]!.index.push(own[0], own[1], own[2]);
			if (l > left + 1e-9) outs[band]!.index.push(own[0], own[2], own[3]);
			[left, right] = [l, r];
		}
	};
	for (const [i, end] of marks.slice(1).entries()) {
		const start = marks[i]!;
		const half = (start + end) / 2;
		const hole = holes.find((h) => half > h.from && half < h.to);
		// (The edge of a hole may be a curve.)
		const many = Math.ceil((end - start) / (hole ? CELL : cell) - 1e-6);
		for (let k = 0; k < many; k++) {
			const [a, b] = [k, k + 1].map(
				(n) => start + ((end - start) * n) / many,
			) as [number, number];
			const roofs: P = [roof(a), roof(b)];
			if (!hole) {
				strip(a, b, [0, 0], roofs);
				continue;
			}
			// (Right at a jamb an edge jumps: on this side it is as it is a hair further in.)
			const at = (edge: (a: number) => number): P => {
				const [p, q] = [edge(a + 1e-7), edge(b - 1e-7)];
				return [p, q];
			};
			strip(a, b, [0, 0], at(hole.low));
			strip(a, b, at(hole.high), roofs);
		}
	}
	return outs.map((out) => out.mesh());
}

/** The sides of a hole, as deep as a wall is thick. */
export function reveal({ outline }: Hole, thick: number) {
	const out = growing();
	const starts = startsOf(outline);
	for (const [i, a] of outline.entries()) {
		const b = after(outline, i);
		const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
		if (long < 1e-6) continue;
		const look: V = [-(b[1] - a[1]) / long, (b[0] - a[0]) / long, 0];
		const [s, t] = [starts[i]!, starts[i]! + long];
		out.quad(
			[
				[a[0], a[1], 0],
				[b[0], b[1], 0],
				[b[0], b[1], -thick],
				[a[0], a[1], -thick],
			],
			look,
			[
				[s, 0, 0],
				[t, 0, 0],
				[t, -thick, 0],
				[s, -thick, 0],
			],
		);
	}
	return out.mesh();
}
