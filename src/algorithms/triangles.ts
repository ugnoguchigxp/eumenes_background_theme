/** Cuts an outline with holes into triangles, by clipping its ears. */

/** x and z by turns, one ring after another: the outer one first. Gives three corners a triangle, by their number over all the rings, going round to the left as seen from above (+y up, z towards the viewer). */
export function triangulated(rings: readonly ArrayLike<number>[]): number[] {
	const xs: number[] = [];
	const zs: number[] = [];
	const loops = rings.map((ring, r) => {
		const first = xs.length;
		const n = ring.length / 2;
		let area = 0;
		for (let i = 0; i < n; i++) {
			const k = (i + 1) % n;
			area += ring[i * 2]! * ring[k * 2 + 1]! - ring[k * 2]! * ring[i * 2 + 1]!;
			xs.push(ring[i * 2]!);
			zs.push(ring[i * 2 + 1]!);
		}
		const own = Array.from({ length: n }, (_, i) => first + i);
		// The outer one is to go round with a positive area, the holes the other way.
		return area > 0 === (r === 0) ? own : own.toReversed();
	});
	const cross = (a: number, b: number, c: number) =>
		(xs[b]! - xs[a]!) * (zs[c]! - zs[a]!) -
		(zs[b]! - zs[a]!) * (xs[c]! - xs[a]!);
	const [outer, ...holes] = loops;
	if (!outer || outer.length < 3) return [];

	// Each hole is joined to the ring by a cut, from its rightmost corner to one that sees it.
	let loop = outer;
	const right = (hole: number[]) =>
		hole.reduce((a, b) => (xs[b]! > xs[a]! ? b : a));
	for (const hole of holes
		.filter((own) => own.length > 2)
		.toSorted((a, b) => xs[right(b)]! - xs[right(a)]!)) {
		const from = right(hole);
		const [x, z] = [xs[from]!, zs[from]!];
		let [near, at] = [Infinity, -1];
		loop.forEach((a, i) => {
			const b = loop[(i + 1) % loop.length]!;
			const [za, zb] = [zs[a]!, zs[b]!];
			// (Its inside lies to the side of growing z: such an edge goes down past the ray.)
			if (!(za <= z && zb >= z) || za === zb) return;
			const hit = xs[a]! + ((xs[b]! - xs[a]!) * (z - za)) / (zb - za);
			if (hit < x || hit >= near) return;
			near = hit;
			at = xs[a]! > xs[b]! ? i : (i + 1) % loop.length;
		});
		if (at < 0) continue;
		// What stands in between is taken instead: the one closest in direction to the ray.
		const seen = loop[at]!;
		const [px, pz] = [xs[seen]!, zs[seen]!];
		let steep = Infinity;
		const side = (
			ax: number,
			az: number,
			bx: number,
			bz: number,
			cx: number,
			cz: number,
		) => (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
		loop.forEach((own, i) => {
			const [cx, cz] = [xs[own]!, zs[own]!];
			if (own === seen || cx < x || cx > Math.max(near, px)) return;
			const [s, t, u] = [
				side(x, z, near, z, cx, cz),
				side(near, z, px, pz, cx, cz),
				side(px, pz, x, z, cx, cz),
			];
			if (!((s >= 0 && t >= 0 && u >= 0) || (s <= 0 && t <= 0 && u <= 0)))
				return;
			const lean = Math.abs(cz - z) / (cx - x || 1e-9);
			if (lean < steep) [steep, at] = [lean, i];
		});
		const turn = hole.indexOf(from);
		loop = [
			...loop.slice(0, at + 1),
			...hole.slice(turn),
			...hole.slice(0, turn + 1),
			...loop.slice(at),
		];
	}

	const n = loop.length;
	const next = Int32Array.from(loop, (_, i) => (i + 1) % n);
	const last = Int32Array.from(loop, (_, i) => (i + n - 1) % n);
	const out: number[] = [];
	const bent = (i: number) =>
		cross(loop[last[i]!]!, loop[i]!, loop[next[i]!]!) <= 0;
	const isEar = (i: number) => {
		const [a, b, c] = [loop[last[i]!]!, loop[i]!, loop[next[i]!]!];
		if (cross(a, b, c) <= 0) return false;
		const [x0, x1] = [
			Math.min(xs[a]!, xs[b]!, xs[c]!),
			Math.max(xs[a]!, xs[b]!, xs[c]!),
		];
		const [z0, z1] = [
			Math.min(zs[a]!, zs[b]!, zs[c]!),
			Math.max(zs[a]!, zs[b]!, zs[c]!),
		];
		for (let k = next[next[i]!]!; k !== last[i]; k = next[k]!) {
			const p = loop[k]!;
			const [x, z] = [xs[p]!, zs[p]!];
			if (x < x0 || x > x1 || z < z0 || z > z1) continue;
			// (The two ends of a cut lie in the same place as corners of others.)
			if (
				(x === xs[a] && z === zs[a]) ||
				(x === xs[b] && z === zs[b]) ||
				(x === xs[c] && z === zs[c])
			)
				continue;
			if (
				bent(k) &&
				cross(a, b, p) >= 0 &&
				cross(b, c, p) >= 0 &&
				cross(c, a, p) >= 0
			)
				return false;
		}
		return true;
	};
	let left = n;
	let i = 0;
	let idle = 0;
	while (left > 3) {
		// (An outline that crosses itself has no more ears at last: then what is next is cut off.)
		if (isEar(i) || idle > left) {
			const [a, b, c] = [loop[last[i]!]!, loop[i]!, loop[next[i]!]!];
			if (cross(a, b, c) > 0) out.push(a, c, b);
			next[last[i]!] = next[i]!;
			last[next[i]!] = last[i]!;
			left--;
			idle = 0;
			i = next[next[i]!]!;
		} else {
			idle++;
			i = next[i]!;
		}
	}
	const [a, b, c] = [loop[last[i]!]!, loop[i]!, loop[next[i]!]!];
	if (cross(a, b, c) > 0) out.push(a, c, b);
	return out;
}
