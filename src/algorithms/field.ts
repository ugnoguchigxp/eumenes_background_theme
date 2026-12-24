import { mix } from "./vector";

/** Land as heights on a square grid: +y is up, lengths are metres. */
export type Field = {
	/** Cells a side, and metres a side of the whole square, whose middle is at 0, 0. */
	cells: number;
	metres: number;
	/** The height at each cell's middle, row by row: x along a row, z from row to row. */
	height: Float32Array;
	/** Each edge meets the opposite one: laid side by side, squares of it make land without end. */
	repeats?: true;
};

/** The height between the middles of `n` cells a side; `u` and `v` go from 0 to 1 over the square. */
export function readAt(height: Float32Array, n: number, u: number, v: number) {
	const a = Math.min(n - 1.001, Math.max(0, u * n - 0.5));
	const b = Math.min(n - 1.001, Math.max(0, v * n - 0.5));
	const p = a | 0;
	const q = b | 0;
	const f = a - p;
	const g = b - q;
	const k = q * n + p;
	return (
		(height[k]! * (1 - f) + height[k + 1]! * f) * (1 - g) +
		(height[k + n]! * (1 - f) + height[k + n + 1]! * f) * g
	);
}

/** The height `x`, `z` metres from the middle; beyond the square it is that of the edge, or of the next square if it repeats. */
export function heightAt(
	{ cells: n, metres, height, repeats }: Field,
	x: number,
	z: number,
) {
	const [u, v] = [x / metres + 0.5, z / metres + 0.5];
	if (!repeats) return readAt(height, n, u, v);
	const [a, b] = [u, v].map((t) => (t - Math.floor(t)) * n - 0.5) as [
		number,
		number,
	];
	const [p, q] = [Math.floor(a), Math.floor(b)];
	const at = (i: number, j: number) =>
		height[((q + j + n) % n) * n + ((p + i + n) % n)]!;
	return mix(
		mix(at(0, 0), at(1, 0), a - p),
		mix(at(0, 1), at(1, 1), a - p),
		b - q,
	);
}

/** The mean over a square `reach` cells either way of each cell. */
export function blurred(h: Float32Array, n: number, reach: number) {
	const across = new Float32Array(n * n);
	const out = new Float32Array(n * n);
	const width = reach * 2 + 1;
	for (let y = 0; y < n; y++) {
		let sum = 0;
		for (let x = -reach; x < n; x++) {
			if (x + reach < n) sum += h[y * n + x + reach]!;
			if (x - reach > 0) sum -= h[y * n + x - reach - 1]!;
			if (x >= 0) across[y * n + x] = sum / width;
		}
	}
	for (let x = 0; x < n; x++) {
		let sum = 0;
		for (let y = -reach; y < n; y++) {
			if (y + reach < n) sum += across[(y + reach) * n + x]!;
			if (y - reach > 0) sum -= across[(y - reach - 1) * n + x]!;
			if (y >= 0) out[y * n + x] = sum / width;
		}
	}
	return out;
}
