/** Places and outlines on the flat: metres from Columbus Circle, x across the island to the east, z along it to the south, as its avenues run. */
export type Point = readonly [x: number, z: number];
export type Ring = Point[];

const FOOT = 1200 / 3937;
const RAD = Math.PI / 180;
/** New York State Plane, Long Island (EPSG:2263): Lambert's cone, which the city measures by, in its feet. */
const cone = (() => {
	const e = Math.sqrt(0.00669438002290079);
	const m = (at: number) =>
		Math.cos(at) / Math.sqrt(1 - (e * Math.sin(at)) ** 2);
	const t = (at: number) =>
		Math.tan(Math.PI / 4 - at / 2) /
		((1 - e * Math.sin(at)) / (1 + e * Math.sin(at))) ** (e / 2);
	const [one, two, zero] = [41 + 2 / 60, 40 + 2 / 3, 40 + 1 / 6].map(
		(degrees) => degrees * RAD,
	) as [number, number, number];
	const n = Math.log(m(one) / m(two)) / Math.log(t(one) / t(two));
	const f = m(one) / (n * t(one) ** n);
	const far = (at: number) => (6378137 * f * t(at) ** n) / FOOT;
	return (lon: number, lat: number): Point => {
		const turn = n * (lon + 74) * RAD;
		const r = far(lat * RAD);
		return [300000 / FOOT + r * Math.sin(turn), far(zero) - r * Math.cos(turn)];
	};
})();
const middle = cone(-73.98192, 40.76806);
/** The avenues run 29 degrees east of north. */
const [sin, cos] = [Math.sin(28.9 * RAD), Math.cos(28.9 * RAD)];
/** From the city's feet. */
export function placeOf(east: number, north: number): Point {
	const [e, n] = [(east - middle[0]) * FOOT, (north - middle[1]) * FOOT];
	return [e * cos - n * sin, -(e * sin + n * cos)];
}
export const fromDegrees = ([lon, lat]: readonly number[]) =>
	placeOf(...cone(lon!, lat!));
export const metres = (feet: number) => feet * FOOT;

export function areaOf(ring: readonly Point[]) {
	let sum = 0;
	for (let i = 0, j = ring.length - 1; i < ring.length; j = i++)
		sum += ring[j]![0] * ring[i]![1] - ring[i]![0] * ring[j]![1];
	return sum / 2;
}
export function holds(ring: readonly Point[], x: number, z: number) {
	let within = false;
	for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
		const [ax, az] = ring[i]!;
		const [bx, bz] = ring[j]!;
		if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax)
			within = !within;
	}
	return within;
}
export function middleOf(ring: readonly Point[]): Point {
	let [x, z] = [0, 0];
	for (const [px, pz] of ring) {
		x += px;
		z += pz;
	}
	return [x / ring.length, z / ring.length];
}

/** How far a place is from the edge of a ring. */
export function offEdge(ring: readonly Point[], [x, z]: Point) {
	let near = Infinity;
	for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
		const [ax, az] = ring[j]!;
		const [ux, uz] = [ring[i]![0] - ax, ring[i]![1] - az];
		const along = ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1);
		const t = Math.min(1, Math.max(0, along));
		near = Math.min(near, Math.hypot(ax + ux * t - x, az + uz * t - z));
	}
	return near;
}

/** Which corners of a closed ring are to stay, so that none that goes lay farther than `off` from what is left (Douglas and Peucker). */
export function cornersKept(ring: readonly Point[], off: number) {
	const n = ring.length;
	const keep = new Uint8Array(n);
	let far = 0;
	let most = 0;
	ring.forEach(([x, z], i) => {
		const d = Math.hypot(x - ring[0]![0], z - ring[0]![1]);
		if (d > most) [most, far] = [d, i];
	});
	keep[0] = keep[far] = 1;
	const spans: [number, number][] = [
		[0, far],
		[far, n],
	];
	while (spans.length) {
		const [from, to] = spans.pop()!;
		const [ax, az] = ring[from]!;
		const [bx, bz] = ring[to % n]!;
		const long = Math.hypot(bx - ax, bz - az);
		let worst = off;
		let at = -1;
		for (let i = from + 1; i < to; i++) {
			const [x, z] = ring[i]!;
			const d =
				long < 1e-9
					? Math.hypot(x - ax, z - az)
					: Math.abs((bx - ax) * (z - az) - (bz - az) * (x - ax)) / long;
			if (d > worst) [worst, at] = [d, i];
		}
		if (at < 0) continue;
		keep[at] = 1;
		spans.push([from, at], [at, to]);
	}
	return [...keep.keys()].filter((i) => keep[i]);
}
export const simpler = (ring: Ring, off: number) =>
	cornersKept(ring, off).map((i) => ring[i]!);

/** Finds what lies at a place, out of many things each with a square round it. */
export class Finder<T extends { ring: readonly Point[] }> {
	private readonly cells = new Map<number, T[]>();
	constructor(
		things: Iterable<T>,
		private readonly size = 24,
	) {
		for (const thing of things) {
			let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
			for (const [x, z] of thing.ring) {
				x0 = Math.min(x0, x);
				x1 = Math.max(x1, x);
				z0 = Math.min(z0, z);
				z1 = Math.max(z1, z);
			}
			for (let i = this.cell(x0); i <= this.cell(x1); i++)
				for (let k = this.cell(z0); k <= this.cell(z1); k++) {
					const key = i * 65536 + k;
					const own = this.cells.get(key);
					if (own) own.push(thing);
					else this.cells.set(key, [thing]);
				}
		}
	}
	private cell(v: number) {
		return Math.floor(v / this.size) + 32768;
	}
	*at(x: number, z: number) {
		for (const thing of this.cells.get(this.cell(x) * 65536 + this.cell(z)) ??
			[])
			if (holds(thing.ring, x, z)) yield thing;
	}
}
