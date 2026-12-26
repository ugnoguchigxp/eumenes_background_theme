/** Where someone may walk on what was built: over floors and steps, under what is high enough, and through nothing. */
import type { Built } from "../src/algorithms/house/pieces";
import type { V } from "../src/algorithms/vector";

/** Metres from one place to the next; the highest step; and how high up nothing may be in the way. */
const [CELL, STEP, HEAD] = [0.2, 0.24, 1.75] as const;
const CHESTS = [0.45, 0.95, 1.4];
type Triangle = readonly [V, V, V];

export function walkable(shapes: readonly Built[]) {
	const cells = new Map<number, Triangle[]>();
	const key = (i: number, k: number) => (i + 4096) * 8192 + (k + 4096);
	const cell = (v: number) => Math.floor(v / CELL);
	for (const { position, index } of shapes) {
		const at = (i: number): V => [
			position[i * 3]!,
			position[i * 3 + 1]!,
			position[i * 3 + 2]!,
		];
		for (let t = 0; t < index.length; t += 3) {
			const own = [
				at(index[t]!),
				at(index[t + 1]!),
				at(index[t + 2]!),
			] as const;
			const [xs, zs] = [own.map(([x]) => x), own.map(([, , z]) => z)];
			for (let i = cell(Math.min(...xs)); i <= cell(Math.max(...xs)); i++)
				for (let k = cell(Math.min(...zs)); k <= cell(Math.max(...zs)); k++) {
					const list = cells.get(key(i, k));
					if (list) list.push(own);
					else cells.set(key(i, k), [own]);
				}
		}
	}
	/** Heights at which the upright line there goes through anything, and whether one could stand on it. */
	const heights = new Map<number, (readonly [y: number, floor: boolean])[]>();
	const through = (i: number, k: number, line: 0 | 1) => {
		const known = heights.get(key(i, k) * 2 + line);
		if (known) return known;
		// (A little off the middle: no line goes along the edge of two triangles.)
		const [x, z] = line
			? [(i + 0.2713) * CELL, (k + 0.7319) * CELL]
			: [(i + 0.5137) * CELL, (k + 0.4871) * CELL];
		const found = (cells.get(key(i, k)) ?? []).flatMap(([a, b, c]) => {
			const area =
				(b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]);
			if (Math.abs(area) < 1e-9) return [];
			const u = ((b[0] - x) * (c[2] - z) - (c[0] - x) * (b[2] - z)) / area;
			const v = ((c[0] - x) * (a[2] - z) - (a[0] - x) * (c[2] - z)) / area;
			const w = 1 - u - v;
			if (u < 0 || v < 0 || w < 0) return [];
			const long = Math.hypot(
				area,
				(b[1] - a[1]) * (c[2] - a[2]) - (c[1] - a[1]) * (b[2] - a[2]),
				(b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]),
			);
			// (Seen from above it goes round to the left: it looks up.)
			return [[u * a[1] + v * b[1] + w * c[1], -area / long > 0.9] as const];
		});
		heights.set(key(i, k) * 2 + line, found);
		return found;
	};
	/** Whether anything stands between two places next to each other, from the knees up. */
	const between = (i: number, k: number, di: number, dk: number, y: number) => {
		const [x0, z0] = [(i + 0.5137) * CELL, (k + 0.4871) * CELL];
		const own = [
			...(cells.get(key(i, k)) ?? []),
			...(cells.get(key(i + di, k + dk)) ?? []),
		];
		const way: V = [di * CELL, 0, dk * CELL];
		return CHESTS.some((up) =>
			own.some(([a, b, c]) => {
				const [e, f] = [
					[b[0] - a[0], b[1] - a[1], b[2] - a[2]],
					[c[0] - a[0], c[1] - a[1], c[2] - a[2]],
				] as [V, V];
				const p: V = [
					way[1] * f[2] - way[2] * f[1],
					way[2] * f[0] - way[0] * f[2],
					way[0] * f[1] - way[1] * f[0],
				];
				const det = e[0] * p[0] + e[1] * p[1] + e[2] * p[2];
				if (Math.abs(det) < 1e-12) return false;
				const o: V = [x0 - a[0], y + up - a[1], z0 - a[2]];
				const u = (o[0] * p[0] + o[1] * p[1] + o[2] * p[2]) / det;
				if (u < 0 || u > 1) return false;
				const q: V = [
					o[1] * e[2] - o[2] * e[1],
					o[2] * e[0] - o[0] * e[2],
					o[0] * e[1] - o[1] * e[0],
				];
				const v = (way[0] * q[0] + way[1] * q[1] + way[2] * q[2]) / det;
				if (v < 0 || u + v > 1) return false;
				const t = (f[0] * q[0] + f[1] * q[1] + f[2] * q[2]) / det;
				return t >= 0 && t <= 1;
			}),
		);
	};
	/** The floor there that is nearest to a height, if one can stand on it. */
	const floorAt = (
		i: number,
		k: number,
		y: number,
		most: number = STEP,
		line: 0 | 1 = 0,
	): number | undefined => {
		const all = through(i, k, line);
		let found: number | undefined;
		for (const [at, floor] of all)
			if (
				floor &&
				Math.abs(at - y) <= most &&
				(found === undefined || at > found) &&
				!all.some(([it]) => it > at + STEP + 0.02 && it < at + HEAD)
			)
				found = at;
		// (A joint of a centimetre between two floors is nothing one falls into.)
		return found === undefined && !line ? floorAt(i, k, y, most, 1) : found;
	};
	/** Which of some places on floors one gets to from another. */
	return ([x, y, z]: V, places: readonly V[]) => {
		const seen = new Set<string>();
		const name = (i: number, k: number, at: number) =>
			`${i},${k},${Math.round(at / 0.4)}`;
		const start = floorAt(cell(x), cell(z), y, 0.4);
		const todo: [number, number, number][] = [];
		if (start !== undefined) {
			todo.push([cell(x), cell(z), start]);
			seen.add(name(cell(x), cell(z), start));
		}
		const found = places.map(() => false);
		let left = places.length;
		for (let n = 0; n < todo.length && left; n++) {
			const [i, k, at] = todo[n]!;
			for (const [own, [px, py, pz]] of places.entries())
				if (
					!found[own] &&
					Math.abs(i - cell(px)) <= 2 &&
					Math.abs(k - cell(pz)) <= 2 &&
					Math.abs(at - py) < 0.3
				) {
					found[own] = true;
					left--;
				}
			for (const [di, dk] of [
				[1, 0],
				[-1, 0],
				[0, 1],
				[0, -1],
			] as const) {
				const next = floorAt(i + di, k + dk, at);
				if (next === undefined || seen.has(name(i + di, k + dk, next)))
					continue;
				if (between(i, k, di, dk, Math.max(at, next))) continue;
				seen.add(name(i + di, k + dk, next));
				todo.push([i + di, k + dk, next]);
			}
		}
		return found;
	};
}
