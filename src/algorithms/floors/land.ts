/** Ground whose heights are on a grid (./water.ts), as a shape: large faces where it is even, and small ones where it is not. */
import type { Mesh } from "../mesh";
import { fbm2, noise2 } from "../value-noise";
import { PLAIN } from "./sheet";
import { type Grid, heightIn } from "./water";

/** How ground lies before anybody goes on it: about so high, by a place. */
export const lands = {
	/** Laid by people: nearly level. */
	laid: (x: number, z: number, seed: number) =>
		0.045 * fbm2(x * 0.62, z * 0.62, seed) +
		0.0012 * noise2(x * 5, z * 5, seed),
	/** Blown into drifts. */
	drifts: (x: number, z: number, seed: number) =>
		0.16 * fbm2(x * 0.5, z * 0.8, seed) + 0.01 * noise2(x * 3 + z, z * 9, seed),
	/** Ripples, steep on the side away from the wind. */
	ripples(x: number, z: number, seed: number) {
		const on =
			(x * 0.35 +
				z +
				0.16 * noise2(x * 1.6, z * 1.6, seed) +
				0.05 * noise2(x * 6, z * 6, seed + 1)) /
			0.085;
		const t = on - Math.floor(on);
		return (
			0.05 * fbm2(x * 0.5, z * 0.5, seed + 2) +
			0.0075 *
				(t < 0.68 ? t / 0.68 : (1 - t) / 0.32) *
				(0.5 + 0.7 * noise2(x * 1.3, z * 2, seed + 3))
		);
	},
	/** Trodden and washed by rain. */
	churned: (x: number, z: number, seed: number) =>
		0.06 * fbm2(x * 0.9, z * 0.9, seed) + 0.016 * fbm2(x * 4, z * 4, seed + 1),
} as const;
export type LandName = keyof typeof lands;

/** The largest face is so many of the smallest wide: a power of two. */
const LARGE = 16;
/**
 * The top of it, its sides and its underside, `off` metres from what the grid says anywhere at the most. `foot`: how high
 * the ground is over its underside where the grid is 0.
 */
export function groundOf(
	grid: Grid,
	[wide, long]: readonly [number, number],
	{ off, foot }: { off: number; foot: number },
): Mesh {
	const [nx, nz] = [grid.nx, grid.nz].map(
		(n) => Math.max(1, Math.round(n / LARGE)) * LARGE,
	) as [number, number];
	const row = nx + 1;
	const xOf = (i: number) => (i / nx - 0.5) * wide;
	const zOf = (j: number) => (j / nz - 0.5) * long;
	const high = new Float32Array(row * (nz + 1));
	for (let j = 0; j <= nz; j++)
		for (let i = 0; i <= nx; i++)
			high[j * row + i] = foot + heightIn(grid, xOf(i), zOf(j));
	/** Corners that some face has. */
	const used = new Uint8Array(high.length);
	const faces: number[] = [];
	const even = (i: number, j: number, n: number) => {
		const [a, b, c, d] = [
			high[j * row + i]!,
			high[j * row + i + n]!,
			high[(j + n) * row + i]!,
			high[(j + n) * row + i + n]!,
		];
		for (let q = 0; q <= n; q++)
			for (let p = 0; p <= n; p++) {
				const [u, v] = [p / n, q / n];
				const as = (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
				if (Math.abs(as - high[(j + q) * row + i + p]!) > off) return false;
			}
		return true;
	};
	const split = (i: number, j: number, n: number): void => {
		if (n > 1 && !even(i, j, n)) {
			const m = n / 2;
			for (const [p, q] of [
				[0, 0],
				[m, 0],
				[0, m],
				[m, m],
			] as const)
				split(i + p, j + q, m);
			return;
		}
		faces.push(i, j, n);
		for (const [p, q] of [
			[0, 0],
			[n, 0],
			[0, n],
			[n, n],
		] as const)
			used[(j + q) * row + i + p] = 1;
	};
	for (let j = 0; j < nz; j += LARGE)
		for (let i = 0; i < nx; i += LARGE) split(i, j, LARGE);
	const position: number[] = [];
	const normal: number[] = [];
	const on: number[] = [];
	const index: number[] = [];
	const ids = new Int32Array(high.length).fill(-1);
	const corner = (i: number, j: number) => {
		const k = j * row + i;
		if (ids[k]! >= 0) return ids[k]!;
		const [x, z] = [xOf(i), zOf(j)];
		position.push(x, high[k]!, z);
		const reach = 1.5 * grid.cell;
		const [dx, dz] = [
			heightIn(grid, x + reach, z) - heightIn(grid, x - reach, z),
			heightIn(grid, x, z + reach) - heightIn(grid, x, z - reach),
		];
		const size = Math.hypot(dx, dz, 2 * reach);
		normal.push(-dx / size, (2 * reach) / size, -dz / size);
		on.push(x, z, 0, 0);
		return (ids[k] = position.length / 3 - 1);
	};
	for (let f = 0; f < faces.length; f += 3) {
		const [i, j, n] = [faces[f]!, faces[f + 1]!, faces[f + 2]!];
		// (Smaller faces beside it have corners on its edges: it has them too, or one would see through between the two.)
		const rim: [number, number][] = [];
		for (let k = 0; k < n; k++) if (used[j * row + i + k]) rim.push([i + k, j]);
		for (let k = 0; k < n; k++)
			if (used[(j + k) * row + i + n]) rim.push([i + n, j + k]);
		for (let k = n; k > 0; k--)
			if (used[(j + n) * row + i + k]) rim.push([i + k, j + n]);
		for (let k = n; k > 0; k--)
			if (used[(j + k) * row + i]) rim.push([i, j + k]);
		const all = rim.map(([p, q]) => corner(p, q));
		if (all.length === 4) {
			index.push(all[0]!, all[2]!, all[1]!, all[0]!, all[3]!, all[2]!);
			continue;
		}
		const middle = corner(i + n / 2, j + n / 2);
		for (let k = 0; k < all.length; k++)
			index.push(middle, all[(k + 1) % all.length]!, all[k]!);
	}
	const wall = (
		places: readonly (readonly [number, number])[],
		way: readonly [number, number, number],
	) => {
		const kept = places.filter(([i, j]) => used[j * row + i]);
		const first = position.length / 3;
		for (const [i, j] of kept)
			for (const top of [high[j * row + i]!, 0]) {
				position.push(xOf(i), top, zOf(j));
				normal.push(...way);
				on.push(xOf(i), zOf(j), PLAIN, 0);
			}
		for (let k = 1; k < kept.length; k++) {
			const [a, b, c, d] = [-2, -1, 0, 1].map((v) => first + 2 * k + v) as [
				number,
				number,
				number,
				number,
			];
			index.push(a, b, c, c, b, d);
		}
	};
	const upTo = (n: number) => Array.from({ length: n + 1 }, (_, k) => k);
	wall(
		upTo(nx).map((i) => [i, nz]),
		[0, 0, 1],
	);
	wall(
		upTo(nx).map((i) => [nx - i, 0]),
		[0, 0, -1],
	);
	wall(
		upTo(nz).map((j) => [nx, nz - j]),
		[1, 0, 0],
	);
	wall(
		upTo(nz).map((j) => [0, j]),
		[-1, 0, 0],
	);
	const under = position.length / 3;
	for (const [i, j] of [
		[0, 0],
		[nx, 0],
		[nx, nz],
		[0, nz],
	] as const) {
		position.push(xOf(i), 0, zOf(j));
		normal.push(0, -1, 0);
		on.push(xOf(i), zOf(j), PLAIN, 0);
	}
	index.push(under, under + 1, under + 2, under, under + 2, under + 3);
	return {
		position: new Float32Array(position),
		normal: new Float32Array(normal),
		index: new Uint32Array(index),
		extra: { on: { size: 4, data: new Float32Array(on) } },
	};
}
