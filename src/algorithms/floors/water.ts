/** Heights on a grid, and where water stands on them: as high as it gets before it runs off (Priority-Flood; Barnes, Lehman and Mulla 2014). */
import { clamp } from "../vector";

/** Heights at the middles of so many cells, row by row: x along a row, z from row to row, about the middle of all. */
export type Grid = {
	nx: number;
	nz: number;
	cell: number;
	height: Float32Array<ArrayBuffer>;
};
export function gridOf(
	[wide, long]: readonly [number, number],
	cell: number,
	at: (x: number, z: number) => number,
): Grid {
	const [nx, nz] = [wide, long].map((v) =>
		Math.max(2, Math.round(v / cell)),
	) as [number, number];
	const height = new Float32Array(nx * nz);
	for (let j = 0; j < nz; j++)
		for (let i = 0; i < nx; i++)
			height[j * nx + i] = at(
				((i + 0.5) / nx - 0.5) * wide,
				((j + 0.5) / nz - 0.5) * long,
			);
	return { nx, nz, cell: wide / nx, height };
}
/** The height at a place, between the middles of the cells; beyond the edge it is that of the edge. */
export function heightIn(
	{ nx, nz, cell, height }: Grid,
	x: number,
	z: number,
	list: Float32Array = height,
) {
	const a = Math.min(nx - 1.001, Math.max(0, x / cell + nx / 2 - 0.5));
	const b = Math.min(nz - 1.001, Math.max(0, z / cell + nz / 2 - 0.5));
	const [i, j] = [Math.floor(a), Math.floor(b)];
	const k = j * nx + i;
	const [u, v] = [a - i, b - j];
	return (
		(list[k]! * (1 - u) + list[k + 1]! * u) * (1 - v) +
		(list[k + nx]! * (1 - u) + list[k + nx + 1]! * u) * v
	);
}

/** With what stands on it: metres of water over each cell (less than 0: that far over the water), and from each to the nearest water. */
export type Water = Grid & {
	over?: Float32Array<ArrayBuffer>;
	away?: Float32Array<ArrayBuffer>;
};

/** Whether a cell is one into which water runs off, as it does over the edge: a pond. */
type Drains = (cell: number) => boolean;
/** How high water stands over each cell before it runs off. */
export function flooded({ nx, nz, height }: Grid, drains?: Drains) {
	const full = new Float32Array(height.length).fill(Infinity);
	// (A heap of cells, the lowest first.)
	const heap = new Int32Array(height.length);
	let many = 0;
	const push = (cell: number) => {
		const own = full[cell]!;
		let i = many++;
		while (i) {
			const up = (i - 1) >> 1;
			if (full[heap[up]!]! <= own) break;
			heap[i] = heap[up]!;
			i = up;
		}
		heap[i] = cell;
	};
	const pop = () => {
		const top = heap[0]!;
		const last = heap[--many]!;
		const own = full[last]!;
		let i = 0;
		for (;;) {
			let k = 2 * i + 1;
			if (k >= many) break;
			if (k + 1 < many && full[heap[k + 1]!]! < full[heap[k]!]!) k++;
			if (full[heap[k]!]! >= own) break;
			heap[i] = heap[k]!;
			i = k;
		}
		heap[i] = last;
		return top;
	};
	for (let j = 0; j < nz; j++)
		for (let i = 0; i < nx; i++) {
			const cell = j * nx + i;
			const isIn = i && j && i < nx - 1 && j < nz - 1;
			if (isIn && !drains?.(cell)) continue;
			full[cell] = height[cell]!;
			push(cell);
		}
	while (many) {
		const cell = pop();
		const i = cell % nx;
		const j = (cell - i) / nx;
		for (let b = Math.max(0, j - 1); b <= Math.min(nz - 1, j + 1); b++)
			for (let a = Math.max(0, i - 1); a <= Math.min(nx - 1, i + 1); a++) {
				const next = b * nx + a;
				if (full[next] !== Infinity) continue;
				full[next] = Math.max(height[next]!, full[cell]!);
				push(next);
			}
	}
	return full;
}

/** So little water is none, in metres. */
const NONE = 1e-5;
/** The same ground with its hollows so full, 0 to 1. */
export function waterOn(ground: Grid, much: number, drains?: Drains): Water {
	const { nx, nz, cell, height } = ground;
	const over = new Float32Array(height.length).fill(-1);
	if (much > 0) {
		const full = flooded(ground, drains);
		const seen = new Uint8Array(height.length);
		const hollow = new Int32Array(height.length);
		for (let first = 0; first < height.length; first++) {
			if (seen[first] || full[first]! - height[first]! < NONE) continue;
			let [many, low] = [1, height[first]!];
			hollow[0] = first;
			seen[first] = 1;
			for (let k = 0; k < many; k++) {
				const at = hollow[k]!;
				low = Math.min(low, height[at]!);
				const i = at % nx;
				const j = (at - i) / nx;
				for (let b = Math.max(0, j - 1); b <= Math.min(nz - 1, j + 1); b++)
					for (let a = Math.max(0, i - 1); a <= Math.min(nx - 1, i + 1); a++) {
						const next = b * nx + a;
						if (seen[next] || full[next]! - height[next]! < NONE) continue;
						seen[next] = 1;
						hollow[many++] = next;
					}
			}
			// (A bowl holds as the square of how deep it is filled.)
			const level = low + (full[first]! - low) * Math.sqrt(much);
			for (let k = 0; k < many; k++)
				over[hollow[k]!] = level - height[hollow[k]!]!;
		}
	}
	// (What is dry beside it goes by the same level: so the shore is where one meets the other, and not a row of cells.)
	for (let turn = 0; turn < 2; turn++) {
		const was = over.slice();
		for (let j = 0; j < nz; j++)
			for (let i = 0; i < nx; i++) {
				const k = j * nx + i;
				if (was[k] !== -1) continue;
				const by = [i && -1, i < nx - 1 && 1, j && -nx, j < nz - 1 && nx].find(
					(step) => step && was[k + step]! !== -1,
				);
				if (by) over[k] = was[k + by]! + height[k + by]! - height[k]!;
			}
	}
	return { ...ground, over, away: farFrom(over, nx, nz, cell) };
}

/** Metres from each cell to the nearest that is over 0, there and back once. */
function farFrom(over: Float32Array, nx: number, nz: number, cell: number) {
	const far = Float32Array.from(over, (v) => (v > 0 ? 0 : 1e3));
	const across = cell * Math.SQRT2;
	for (const way of [1, -1]) {
		const [i0, j0] = way > 0 ? [0, 0] : [nx - 1, nz - 1];
		for (let j = j0; j >= 0 && j < nz; j += way)
			for (let i = i0; i >= 0 && i < nx; i += way) {
				const k = j * nx + i;
				let least = far[k]!;
				const [before, up] = [i - way, j - way];
				const isIn = before >= 0 && before < nx;
				if (isIn) least = Math.min(least, far[k - way]! + cell);
				if (up >= 0 && up < nz) {
					const row = k - way * nx;
					least = Math.min(least, far[row]! + cell);
					if (isIn) least = Math.min(least, far[row - way]! + across);
					if (i + way >= 0 && i + way < nx)
						least = Math.min(least, far[row + way]! + across);
				}
				far[k] = least;
			}
	}
	return far;
}

/** How far off one looks for how high the ground is all round, in cells. */
const ROUND = 6;
/**
 * How deep water stands over each cell, or, less than 0, how far one is over it, if puddles cover that `share` of the ground, 0
 * to 1: level in each hollow, the deepest first; and of more than the hollows hold, what is low has some too. What `drains`
 * is no ground, and has none.
 */
export function puddlesOver(
	ground: Grid,
	share: number,
	drains?: Drains,
): Float32Array<ArrayBuffer> {
	const { nx, nz, height } = ground;
	const over = waterOn(ground, 1, drains).over!;
	const mean = (list: Float32Array, k: number) => {
		const i = k % nx;
		const j = (k - i) / nx;
		let [sum, many] = [0, 0];
		for (
			let b = Math.max(0, j - ROUND);
			b <= Math.min(nz - 1, j + ROUND);
			b += 3
		)
			for (
				let a = Math.max(0, i - ROUND);
				a <= Math.min(nx - 1, i + ROUND);
				a += 3
			) {
				sum += list[b * nx + a]!;
				many++;
			}
		return sum / many;
	};
	for (let k = 0; k < over.length; k++)
		if (over[k] === -1)
			over[k] = Math.min(-1e-3, mean(height, k) - height[k]!) - 1e-3;
	const sorted = (drains ? over.filter((_, k) => !drains(k)) : over).toSorted();
	if (!sorted.length) return over;
	const line =
		sorted[
			Math.min(
				sorted.length - 1,
				Math.floor((1 - clamp(share)) * sorted.length),
			)
		]!;
	return over.map((v, k) => (drains?.(k) ? -1 : v - line));
}
