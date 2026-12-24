/** What tests of what is built look for (../src/parts/works/shape.ts). */
import {
	add,
	cross,
	dot,
	length,
	scale,
	sub,
	type V,
} from "../src/parts/vector";
import type { Works } from "../src/parts/works/shape";

/** A face, and the box about it. */
type Face = { at: readonly [V, V, V]; n: V; low: V; high: V };
/** The faces that look the same way within a millimetre of one plane, and overlap in it. */
export function flickering({ position, index }: Works) {
	/** Its corners, counted from its middle: how far a plane lies off is told the finer for it. */
	const middle = [0, 1, 2].map((i) => {
		const all = position.filter((_, k) => k % 3 === i);
		return all.reduce((sum, v) => sum + v, 0) / (all.length || 1);
	}) as unknown as V;
	const p = (k: number) =>
		sub(position.slice(k * 3, k * 3 + 3) as unknown as V, middle);
	const faces = new Map<string, Face[]>();
	for (let k = 0; k < index.length; k += 3) {
		const at = [p(index[k]!), p(index[k + 1]!), p(index[k + 2]!)] as const;
		const whole = cross(sub(at[1], at[0]), sub(at[2], at[0]));
		if (length(whole) < 1e-6) continue;
		const n = scale(whole, 1 / length(whole));
		const key = n.map((v) => Math.round(v * 200)).join();
		const [low, high] = [Math.min, Math.max].map((most) =>
			[0, 1, 2].map((i) => most(at[0][i]!, at[1][i]!, at[2][i]!)),
		) as unknown as [V, V];
		const alike = faces.get(key);
		if (alike) alike.push({ at, n, low, high });
		else faces.set(key, [{ at, n, low, high }]);
	}
	/** Whether some line parts the two, seen square to their plane. */
	const apart = (a: Face, b: Face) =>
		[a, b].some(({ at, n }) =>
			at.some((from, k) => {
				const side = cross(n, sub(at[(k + 1) % 3]!, from));
				const unit = 1 / (length(side) || 1);
				const over = (f: Face) =>
					f.at.map((q) => dot(side, sub(q, from)) * unit);
				const [mine, others] =
					a.at === at ? [over(a), over(b)] : [over(b), over(a)];
				return Math.max(...others) < 0.002 && Math.max(...mine) > 0;
			}),
		);
	/** How far the one's corners lie off the other's plane, at most. */
	const off = (plane: Face, own: Face) =>
		Math.max(...own.at.map((q) => Math.abs(dot(plane.n, sub(q, plane.at[0])))));
	const found: V[] = [];
	for (const alike of faces.values()) {
		// Only those whose boxes meet are looked at closely: they are gone through along the longest way.
		const far = ([0, 1, 2] as const).map(
			(i) =>
				Math.max(...alike.map(({ low }) => low[i])) -
				Math.min(...alike.map(({ low }) => low[i])),
		);
		const along = far.indexOf(Math.max(...far)) as 0 | 1 | 2;
		alike.sort((a, b) => a.low[along] - b.low[along]);
		alike.forEach((a, i) => {
			for (let j = i + 1; j < alike.length; j++) {
				const b = alike[j]!;
				if (b.low[along] > a.high[along] + 0.001) break;
				if (
					b.low.some((v, k) => v > a.high[k]! + 0.001) ||
					a.low.some((v, k) => v > b.high[k]! + 0.001)
				)
					continue;
				// (A small one may lie in a long one's plane, though the long one leaves the small one's further on.)
				if (Math.min(off(a, b), off(b, a)) < 0.001 && !apart(a, b))
					found.push(add(a.at[0], middle));
			}
		});
	}
	return found;
}

/** All as one: what is built of the one may lie in another's faces, too. */
export function joined(...all: Works[]): Works {
	const out: Works = {
		position: [],
		normal: [],
		look: [],
		grain: [],
		index: [],
	};
	for (const own of all) {
		const from = out.position.length / 3;
		out.position.push(...own.position);
		out.normal.push(...own.normal);
		out.look.push(...own.look);
		out.grain.push(...own.grain);
		out.index.push(...own.index.map((i) => i + from));
	}
	return out;
}
/** Where a line from `eye` along `way` goes in and out, metres on, the nearest first. */
export function met({ position, index }: Works, eye: V, way: V) {
	const all: { far: number; into: boolean }[] = [];
	const [ex, ey, ez] = eye;
	const [wx, wy, wz] = way;
	// (Number by number, without a list for each: many lines are laid through tens of thousands of faces.)
	for (let k = 0; k < index.length; k += 3) {
		const [a, b, c] = [index[k]! * 3, index[k + 1]! * 3, index[k + 2]! * 3];
		const ax = position[a]!;
		const ay = position[a + 1]!;
		const az = position[a + 2]!;
		const px = position[b]! - ax;
		const py = position[b + 1]! - ay;
		const pz = position[b + 2]! - az;
		const qx = position[c]! - ax;
		const qy = position[c + 1]! - ay;
		const qz = position[c + 2]! - az;
		const hx = wy * qz - wz * qy;
		const hy = wz * qx - wx * qz;
		const hz = wx * qy - wy * qx;
		const whole = px * hx + py * hy + pz * hz;
		if (Math.abs(whole) < 1e-12) continue;
		const sx = ex - ax;
		const sy = ey - ay;
		const sz = ez - az;
		const u = (sx * hx + sy * hy + sz * hz) / whole;
		if (u < 0 || u > 1) continue;
		const nx = sy * pz - sz * py;
		const ny = sz * px - sx * pz;
		const nz = sx * py - sy * px;
		const v = (wx * nx + wy * ny + wz * nz) / whole;
		if (v < 0 || u + v > 1) continue;
		const far = (qx * nx + qy * ny + qz * nz) / whole;
		if (far > 0) all.push({ far, into: whole > 0 });
	}
	return all.sort((a, b) => a.far - b.far);
}

/** The corners at which a face looks the other way than its corners' own normals say. */
export function reversed({ position, normal, index }: Works) {
	const at = (list: readonly number[], k: number) =>
		list.slice(k * 3, k * 3 + 3) as unknown as V;
	const found: V[] = [];
	for (let k = 0; k < index.length; k += 3) {
		const [a, b, c] = [index[k]!, index[k + 1]!, index[k + 2]!];
		const n = cross(
			sub(at(position, b), at(position, a)),
			sub(at(position, c), at(position, a)),
		);
		if (length(n) < 1e-7) continue;
		if ([a, b, c].some((own) => dot(n, at(normal, own)) < -1e-3 * length(n)))
			found.push(at(position, a));
	}
	return found;
}
