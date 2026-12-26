/** The surface of what is known by how far off it is: a net over a grid that is finer where there is more to see. */
import type { Mesh } from "../mesh";
import type { Body, Held } from "./loft";
import type { Form } from "./form";

/** Two that grow together over `k` metres. */
const grown = (a: number, b: number, k: number) => {
	const h = Math.max(0, k - Math.abs(a - b)) / k;
	return Math.min(a, b) - (h * h * k) / 4;
};
const outside = ({ low, high }: Body, x: number, y: number, z: number) => {
	const a = x < low[0] ? low[0] - x : x > high[0] ? x - high[0] : 0;
	const b = y < low[1] ? low[1] - y : y > high[1] ? y - high[1] : 0;
	const c = z < low[2] ? low[2] - z : z > high[2] ? z - high[2] : 0;
	return a + b + c === 0 ? 0 : Math.sqrt(a * a + b * b + c * c);
};
/** How far a place is from all of it. Both sides are the same, and nothing of it is under the ground. */
export function fieldOf({ bodies, cuts }: Form) {
	return (x: number, y: number, z: number) => {
		const side = Math.abs(x);
		let d = 1;
		for (const { body } of bodies) {
			const off = outside(body, side, y, z);
			if (off > d + body.soft) continue;
			d = grown(d, body.far(side, y, z), body.soft);
		}
		for (const cut of cuts) {
			if (outside(cut, side, y, z) > cut.soft - d) continue;
			d = -grown(-d, cut.far(side, y, z), cut.soft);
		}
		return Math.max(d, -y);
	};
}

/** Places along one axis from one end to the other, as far apart as `step` has it there. */
export function places(
	from: number,
	to: number,
	step: (at: number) => number,
): Float64Array {
	const all = [from];
	while (all.at(-1)! < to) all.push(all.at(-1)! + step(all.at(-1)!));
	return Float64Array.from(all);
}

/** `half`: how many of its corners are of the one side; `other`: which is the same on the other side for each of those. */
type Net = Pick<Mesh, "position" | "normal" | "index"> & {
	half: number;
	other: Int32Array;
};
/** So many places of the grid to a block that is looked into only if the surface may be in it. */
const BLOCK = 4;
/**
 * The net: a corner in each box of the grid that the surface goes through, set down on it. `xs` begins at 0: what is on
 * the other side is the same with x the other way.
 */
export function netted(
	far: (x: number, y: number, z: number) => number,
	[xs, ys, zs]: readonly [Float64Array, Float64Array, Float64Array],
): Net {
	const [nx, ny, nz] = [xs.length, ys.length, zs.length];
	const field = new Float32Array(nx * ny * nz).fill(1);
	const at = (i: number, j: number, k: number) => (k * ny + j) * nx + i;
	for (let k0 = 0; k0 < nz - 1; k0 += BLOCK)
		for (let j0 = 0; j0 < ny - 1; j0 += BLOCK)
			for (let i0 = 0; i0 < nx - 1; i0 += BLOCK) {
				const [i1, j1, k1] = [
					Math.min(nx - 1, i0 + BLOCK),
					Math.min(ny - 1, j0 + BLOCK),
					Math.min(nz - 1, k0 + BLOCK),
				];
				const [x, y, z] = [
					(xs[i0]! + xs[i1]!) / 2,
					(ys[j0]! + ys[j1]!) / 2,
					(zs[k0]! + zs[k1]!) / 2,
				];
				const round = Math.hypot(xs[i1]! - x, ys[j1]! - y, zs[k1]! - z);
				const middle = far(x, y, z);
				if (Math.abs(middle) > 1.6 * round) {
					for (let k = k0; k <= k1; k++)
						for (let j = j0; j <= j1; j++)
							for (let i = i0; i <= i1; i++) {
								const o = at(i, j, k);
								if (field[o] === 1) field[o] = middle > 0 ? 2 : -2;
							}
					continue;
				}
				for (let k = k0; k <= k1; k++)
					for (let j = j0; j <= j1; j++)
						for (let i = i0; i <= i1; i++) {
							const o = at(i, j, k);
							const known = field[o]!;
							if (known !== 1 && Math.abs(known) !== 2) continue;
							field[o] = far(xs[i]!, ys[j]!, zs[k]!);
						}
			}
	/** The corner of the half at x >= 0 in each box. */
	const corner = new Int32Array(nx * ny * nz).fill(-1);
	const position: number[] = [];
	const E = 0.0012;
	const settle = (p: [number, number, number]) => {
		const slope = (d: number) =>
			[
				(far(p[0] + E, p[1], p[2]) - d) / E,
				(far(p[0], p[1] + E, p[2]) - d) / E,
				(far(p[0], p[1], p[2] + E) - d) / E,
			] as const;
		const d = far(...p);
		const g = slope(d);
		const by = d / Math.max(0.3, g[0] ** 2 + g[1] ** 2 + g[2] ** 2);
		for (let a = 0; a < 3; a++) p[a]! -= g[a]! * by;
	};
	for (let k = 0; k < nz - 1; k++)
		for (let j = 0; j < ny - 1; j++)
			for (let i = 0; i < nx - 1; i++) {
				let [many, x, y, z] = [0, 0, 0, 0];
				const edge = (
					a: readonly [number, number, number],
					b: readonly [number, number, number],
				) => {
					const [p, q] = [field[at(...a)]!, field[at(...b)]!];
					if (p > 0 === q > 0) return;
					const t = p / (p - q);
					many++;
					x += xs[a[0]]! + (xs[b[0]]! - xs[a[0]]!) * t;
					y += ys[a[1]]! + (ys[b[1]]! - ys[a[1]]!) * t;
					z += zs[a[2]]! + (zs[b[2]]! - zs[a[2]]!) * t;
				};
				const first = field[at(i, j, k)]! > 0;
				let same = true;
				for (let n = 1; n < 8 && same; n++)
					same =
						field[at(i + (n & 1), j + ((n >> 1) & 1), k + (n >> 2))]! > 0 ===
						first;
				if (same) continue;
				for (const [p, q] of [
					[0, 0],
					[1, 0],
					[0, 1],
					[1, 1],
				] as const) {
					edge([i, j + p, k + q], [i + 1, j + p, k + q]);
					edge([i + p, j, k + q], [i + p, j + 1, k + q]);
					edge([i + p, j + q, k], [i + p, j + q, k + 1]);
				}
				const place: [number, number, number] = [x / many, y / many, z / many];
				settle(place);
				corner[at(i, j, k)] = position.length / 3;
				// (Next to the middle they lie on it, for the other side to go on from there.)
				position.push(i === 0 ? 0 : place[0], place[1], place[2]);
			}
	const half = position.length / 3;
	const other = new Int32Array(half);
	let more = half;
	for (let n = 0; n < half; n++) other[n] = position[n * 3] === 0 ? n : more++;
	for (let n = 0; n < half; n++)
		if (other[n] !== n)
			position.push(
				-position[n * 3]!,
				position[n * 3 + 1]!,
				position[n * 3 + 2]!,
			);
	const index: number[] = [];
	const quad = (
		a: number,
		b: number,
		c: number,
		d: number,
		turned: boolean,
	) => {
		if (a < 0 || b < 0 || c < 0 || d < 0) return;
		const [p, q, r, s] = turned ? [a, d, c, b] : [a, b, c, d];
		const three = (u: number, v: number, w: number) => {
			if (u === v || v === w || u === w) return;
			index.push(u, v, w, other[u]!, other[w]!, other[v]!);
		};
		// (Along the shorter way across, so that nothing folds.)
		const long = (u: number, v: number) =>
			(position[u * 3]! - position[v * 3]!) ** 2 +
			(position[u * 3 + 1]! - position[v * 3 + 1]!) ** 2 +
			(position[u * 3 + 2]! - position[v * 3 + 2]!) ** 2;
		if (long(p, r) <= long(q, s)) {
			three(p, q, r);
			three(p, r, s);
		} else {
			three(q, r, s);
			three(q, s, p);
		}
	};
	for (let k = 0; k < nz - 1; k++)
		for (let j = 0; j < ny - 1; j++)
			for (let i = 0; i < nx - 1; i++) {
				const here = field[at(i, j, k)]! > 0;
				const c = (a: number, b: number, d: number) => corner[at(a, b, d)]!;
				if (j > 0 && k > 0 && here !== field[at(i + 1, j, k)]! > 0)
					quad(
						c(i, j - 1, k - 1),
						c(i, j, k - 1),
						c(i, j, k),
						c(i, j - 1, k),
						here,
					);
				if (i > 0 && k > 0 && here !== field[at(i, j + 1, k)]! > 0)
					quad(
						c(i - 1, j, k - 1),
						c(i - 1, j, k),
						c(i, j, k),
						c(i, j, k - 1),
						here,
					);
				if (i > 0 && j > 0 && here !== field[at(i, j, k + 1)]! > 0)
					quad(
						c(i - 1, j - 1, k),
						c(i, j - 1, k),
						c(i, j, k),
						c(i - 1, j, k),
						here,
					);
			}
	const placed = Float32Array.from(position);
	const normal = new Float32Array(placed.length);
	for (let n = 0; n < half; n++) {
		const [x, y, z] = [placed[n * 3]!, placed[n * 3 + 1]!, placed[n * 3 + 2]!];
		// (From a little further off: a crease is as soft as that.)
		const S = 0.004;
		const a = far(x + S, y, z) - far(x - S, y, z);
		const b = far(x, y + S, z) - far(x, y - S, z);
		const c = far(x, y, z + S) - far(x, y, z - S);
		const long = Math.hypot(a, b, c) || 1;
		normal.set([a / long, b / long, c / long], n * 3);
		if (other[n] !== n)
			normal.set([-a / long, b / long, c / long], other[n]! * 3);
	}
	return {
		position: placed,
		normal,
		index: Uint32Array.from(index),
		half,
		other,
	};
}

/** How much each bone has of a place: of all that grows together there, whose is nearest has the most. */
export function heldAt(
	{ bodies }: Form,
	x: number,
	y: number,
	z: number,
): Held {
	const side = Math.abs(x);
	const near = bodies.flatMap(({ body }) => {
		if (outside(body, side, y, z) > 0.12) return [];
		return [{ body, d: body.far(side, y, z) }];
	});
	const least = Math.min(...near.map(({ d }) => d));
	const all: Held = new Map();
	let sum = 0;
	for (const { body, d } of near) {
		const much = Math.exp(-(d - least) / (0.4 * body.soft));
		if (much < 0.004) continue;
		sum += much;
		for (const [bone, part] of body.held(side, y, z))
			all.set(bone, (all.get(bone) ?? 0) + much * part);
	}
	for (const [bone, much] of all) all.set(bone, much / sum);
	return all;
}
