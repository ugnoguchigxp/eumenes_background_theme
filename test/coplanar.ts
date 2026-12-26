/** Finds faces of what is built (../src/algorithms/house/pieces.ts) that lie in one plane, look the same way and cover each other: which of the two is drawn changes from picture to picture. */
import type { Built } from "../src/algorithms/house/pieces";
import { stuffs } from "../src/algorithms/house/stuffs";

type P = readonly [number, number];
/** `of`: where in the lists its first corner is. */
type Tri = { own: P[]; low: P; high: P; d: number; of: number };
const key = (n: number) => Math.round(n * 250);
/** Closer than this two planes are one, in metres; and so much of them has to be covered, in square metres. */
const [CLOSE, LEAST] = [0.0015, 0.002] as const;

/** What is left of a polygon on the left side of a line. */
function cut(poly: readonly P[], a: P, b: P): P[] {
	const side = ([x, y]: P) =>
		(b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
	return poly.flatMap((p, i) => {
		const q = poly[(i + 1) % poly.length]!;
		const [s, t] = [side(p), side(q)];
		const own: P[] = s >= 0 ? [p] : [];
		if (s >= 0 !== t >= 0) {
			const u = s / (s - t);
			own.push([p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]);
		}
		return own;
	});
}
const areaOf = (poly: readonly P[]) =>
	Math.abs(
		poly.reduce((sum, [x, y], i) => {
			const [u, v] = poly[(i + 1) % poly.length]!;
			return sum + x * v - u * y;
		}, 0),
	) / 2;

export type Doubled = {
	of: string;
	at: readonly number[];
	/** Which way both look. */
	way: readonly number[];
	area: number;
};
type Plane = {
	w: readonly number[];
	x: readonly number[];
	y: readonly number[];
	all: Tri[];
};
/** `most`: no more than so many are told of. */
export function doubled(
	{ position: p, tint, look, index }: Built,
	most = 8,
): Doubled[] {
	const planes = new Map<number, Plane>();
	for (let t = 0; t < index.length; t += 3) {
		const [a, b, c] = [index[t]! * 3, index[t + 1]! * 3, index[t + 2]! * 3];
		const [ux, uy, uz] = [
			p[b]! - p[a]!,
			p[b + 1]! - p[a + 1]!,
			p[b + 2]! - p[a + 2]!,
		];
		const [vx, vy, vz] = [
			p[c]! - p[a]!,
			p[c + 1]! - p[a + 1]!,
			p[c + 2]! - p[a + 2]!,
		];
		let [nx, ny, nz] = [
			uy * vz - uz * vy,
			uz * vx - ux * vz,
			ux * vy - uy * vx,
		];
		const size = Math.hypot(nx, ny, nz);
		if (size < 1e-6) continue;
		[nx, ny, nz] = [nx / size, ny / size, nz / size];
		const name =
			((key(nx) + 300) * 1000 + key(ny) + 300) * 1000 + key(nz) + 300;
		let plane = planes.get(name);
		if (!plane) {
			// (Level, and for what lies level along x.)
			const long = Math.hypot(nx, nz);
			const x = long > 0.01 ? [nz / long, 0, -nx / long] : [1, 0, 0];
			const y = [
				ny * x[2]! - nz * x[1]!,
				nz * x[0]! - nx * x[2]!,
				nx * x[1]! - ny * x[0]!,
			];
			planes.set(name, (plane = { w: [nx, ny, nz], x, y, all: [] }));
		}
		const { w, x, y, all } = plane;
		const along = (i: number, [d, e, f]: readonly number[]) =>
			p[i]! * d! + p[i + 1]! * e! + p[i + 2]! * f!;
		const own: P[] = [
			[along(a, x), along(a, y)],
			[along(b, x), along(b, y)],
			[along(c, x), along(c, y)],
		];
		all.push({
			own,
			low: [
				Math.min(own[0]![0], own[1]![0], own[2]![0]),
				Math.min(own[0]![1], own[1]![1], own[2]![1]),
			],
			high: [
				Math.max(own[0]![0], own[1]![0], own[2]![0]),
				Math.max(own[0]![1], own[1]![1], own[2]![1]),
			],
			d: along(a, w),
			of: a,
		});
	}
	const same = (a: number, b: number) =>
		[0, 1].every((k) => look[a + k] === look[b + k]) &&
		[0, 1, 2].every((k) => tint[a + k] === tint[b + k]);
	const named = (a: number) =>
		`${stuffs[look[a]!]} ${look[a + 1]} ${[0, 1, 2].map((k) => tint[a + k]!.toFixed(3)).join(" ")}`;
	const found: Doubled[] = [];
	for (const { w, x, y, all } of planes.values()) {
		all.sort((a, b) => a.d - b.d);
		for (let from = 0, to = 1; from < all.length; from = to++) {
			while (to < all.length && all[to]!.d - all[to - 1]!.d <= CLOSE) to++;
			if (to - from < 2) continue;
			// (Swept from the left: only those that still go on are looked at.)
			let open: Tri[] = [];
			for (const tri of all
				.slice(from, to)
				.sort((a, b) => a.low[0] - b.low[0])) {
				open = open.filter((it) => it.high[0] > tri.low[0] + 1e-4);
				for (const it of open) {
					if (it.low[1] >= tri.high[1] || tri.low[1] >= it.high[1]) continue;
					if (Math.abs(it.d - tri.d) > CLOSE || same(it.of, tri.of)) continue;
					let poly: P[] = tri.own;
					for (let k = 0; k < 3 && poly.length; k++)
						poly = cut(poly, it.own[k]!, it.own[(k + 1) % 3]!);
					const area = poly.length > 2 ? areaOf(poly) : 0;
					if (area < LEAST) continue;
					const [a, b] = poly[0]!;
					found.push({
						of: `${named(it.of)} / ${named(tri.of)}`,
						area,
						way: w.map((c) => Number(c.toFixed(2))),
						at: [0, 1, 2].map((k) =>
							Number((w[k]! * tri.d + x[k]! * a + y[k]! * b).toFixed(2)),
						),
					});
					if (found.length >= most) return found;
				}
				open.push(tri);
			}
		}
	}
	return found;
}
