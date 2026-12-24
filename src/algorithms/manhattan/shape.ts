/** The city's numbers as shapes: its buildings square by square, its ground, and what lies on that. */
import type { Mesh } from "../mesh";
import { triangulated } from "../triangles";
import {
	groundAt,
	type City,
	type CityBuilding,
	type Outline,
	type Relief,
} from "./city";
import { lookOf, type CityLook } from "./looks";

/** Numbers one after another, in room that doubles when it is full. */
class Numbers<T extends Float32Array | Uint32Array> {
	length = 0;
	constructor(private room: T) {}
	push(...own: number[]) {
		if (this.length + own.length > this.room.length) {
			const wider = new (this.room.constructor as new (n: number) => T)(
				this.room.length * 2,
			);
			wider.set(this.room);
			this.room = wider;
		}
		for (const v of own) this.room[this.length++] = v;
	}
	all() {
		return this.room.slice(0, this.length) as T;
	}
}

/** Collects corners and triangles. */
class Heap {
	readonly position = new Numbers(new Float32Array(3072));
	readonly normal = new Numbers(new Float32Array(3072));
	readonly uv = new Numbers(new Float32Array(2048));
	readonly own = new Numbers(new Float32Array(1024));
	readonly index = new Numbers(new Uint32Array(3072));
	corner(
		x: number,
		y: number,
		z: number,
		nx: number,
		ny: number,
		nz: number,
		u: number,
		v: number,
		own: number,
	) {
		this.position.push(x, y, z);
		this.normal.push(nx, ny, nz);
		this.uv.push(u, v);
		this.own.push(own);
		return this.own.length - 1;
	}
	mesh(): Mesh {
		return {
			position: this.position.all() as Mesh["position"],
			normal: this.normal.all() as Mesh["normal"],
			uv: this.uv.all() as Mesh["position"],
			index: this.index.all() as Mesh["index"],
			extra: {
				own: { size: 1, data: this.own.all() as Mesh["position"] },
			},
		};
	}
}

/** Walls go on below the ground by so much: it slopes. */
const FOOTING = 3;
/** What is narrower has no windows. */
const NARROW = 2.4;

function raise(
	heap: Heap,
	{ ground, roofs }: CityBuilding,
	{ place, high, face }: City["corners"],
	look: CityLook,
	own: number,
) {
	for (const { from, count, base, level } of roofs) {
		const low = base > 0 ? base : -FOOTING;
		const [rx, rh, rz]: number[][] = [[], [], []];
		for (let i = from; i < from + count; i++) {
			rx!.push(place[i * 2]!);
			rz!.push(place[i * 2 + 1]!);
			rh!.push(high[i]!);
		}
		const cuts = triangulated([place.subarray(from * 2, (from + count) * 2)]);
		if (level) {
			const first = heap.own.length;
			for (let i = 0; i < count; i++)
				heap.corner(rx![i]!, ground + rh![i]!, rz![i]!, 0, 1, 0, 0, 0, own);
			for (const i of cuts) heap.index.push(first + i);
		} else
			for (let t = 0; t < cuts.length; t += 3) {
				const [a, b, c] = [cuts[t]!, cuts[t + 1]!, cuts[t + 2]!];
				const [ux, uy, uz] = [
					rx![b]! - rx![a]!,
					rh![b]! - rh![a]!,
					rz![b]! - rz![a]!,
				];
				const [vx, vy, vz] = [
					rx![c]! - rx![a]!,
					rh![c]! - rh![a]!,
					rz![c]! - rz![a]!,
				];
				const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
				const long = Math.hypot(...n) || 1;
				// One that is nearly upright is a wall that leans, with windows.
				const steep = Math.abs(n[1]!) < long * 0.5;
				const flat = Math.hypot(n[0]!, n[2]!) || 1;
				const u = (i: number) =>
					(rx![i]! * n[2]! - rz![i]! * n[0]!) / flat / look.bay;
				for (const i of [a, b, c])
					heap.index.push(
						heap.corner(
							rx![i]!,
							ground + rh![i]!,
							rz![i]!,
							n[0]! / long,
							n[1]! / long,
							n[2]! / long,
							steep ? u(i) : 0,
							steep ? rh![i]! / look.storey : 0,
							own,
						),
					);
			}
		for (let i = 0; i < count; i++) {
			const sort = face[from + i]!;
			if (sort === 2) continue;
			const k = (i + 1) % count;
			const [ax, az, bx, bz] = [rx![i]!, rz![i]!, rx![k]!, rz![k]!];
			const [ah, bh] = [rh![i]!, rh![k]!];
			if (Math.max(ah, bh) - low < 0.05) continue;
			const long = Math.hypot(bx - ax, bz - az);
			const [nx, nz] = [(bz - az) / long, -(bx - ax) / long];
			// Seen from outside, it goes from its left to its right against the ring's way.
			const bays =
				sort === 1 || long < NARROW
					? 0
					: Math.max(1, Math.round(long / look.bay));
			const v = (y: number) => (bays ? y / look.storey : 0);
			// (Windows are told from bare wall by `v`: a wall without any has 0 all over.)
			const corners = [
				[bx, low, bz, 0],
				[ax, low, az, bays],
				[ax, ah, az, bays],
				[bx, bh, bz, 0],
			] as const;
			const at = corners.map(([x, y, z, u]) =>
				heap.corner(x, ground + y, z, nx, 0, nz, u, v(y), own),
			);
			heap.index.push(at[0]!, at[1]!, at[2]!, at[0]!, at[2]!, at[3]!);
		}
	}
}

/** The buildings in squares of so many metres, so that only those in sight need to be drawn. `extra.own` is the building's number in the city; `uv` counts bays and storeys of a wall with windows, and is 0 elsewhere. */
export function buildingsOf(city: City, looks: CityLook[], metres = 1000) {
	const heaps = new Map<string, Heap>();
	city.buildings.forEach((building, own) => {
		const { from } = building.roofs[0]!;
		const key = [0, 1]
			.map((k) => Math.floor(city.corners.place[from * 2 + k]! / metres))
			.join();
		let heap = heaps.get(key);
		if (!heap) heaps.set(key, (heap = new Heap()));
		raise(heap, building, city.corners, looks[own]!, own);
	});
	return [...heaps.values()].map((heap) => heap.mesh());
}
export const looksOf = ({ buildings }: City, seed: number) =>
	buildings.map((building, at) => lookOf(building, at, seed));

/** Lays outlines on the ground: cut along the two halves of its squares, they lie on it without a gap. */
export function laidOn(relief: Relief, outlines: Outline[]): Mesh {
	const { x, z, metres } = relief;
	const position: number[] = [];
	const index: number[] = [];
	/** What of a flat shape lies where a x + b z <= c. */
	const cut = (ring: number[], a: number, b: number, c: number) => {
		const out: number[] = [];
		for (let i = 0; i < ring.length; i += 2) {
			const k = (i + 2) % ring.length;
			const px = ring[i]!;
			const pz = ring[i + 1]!;
			const qx = ring[k]!;
			const qz = ring[k + 1]!;
			const p = a * px + b * pz - c;
			const q = a * qx + b * qz - c;
			if (p <= 0) out.push(px, pz);
			if (p < 0 !== q < 0 && p !== 0 && q !== 0) {
				const t = p / (p - q);
				out.push(px + (qx - px) * t, pz + (qz - pz) * t);
			}
		}
		return out;
	};
	for (const rings of outlines) {
		const all = rings.flatMap((ring) => [...ring]);
		const cuts = triangulated(rings);
		for (let t = 0; t < cuts.length; t += 3) {
			const ring = [0, 1, 2].flatMap((k) => [
				(all[cuts[t + k]! * 2]! - x) / metres,
				(all[cuts[t + k]! * 2 + 1]! - z) / metres,
			]);
			const vs = ring.filter((_, i) => i % 2 === 1);
			for (let k = Math.floor(Math.min(...vs)); k < Math.max(...vs); k++) {
				const row = cut(cut(ring, 0, -1, -k), 0, 1, k + 1);
				if (row.length < 6) continue;
				const along = row.filter((_, i) => i % 2 === 0);
				for (
					let i = Math.floor(Math.min(...along));
					i < Math.max(...along);
					i++
				) {
					const square = cut(cut(row, -1, 0, -i), 1, 0, i + 1);
					if (square.length < 6) continue;
					for (const half of [1, -1]) {
						const piece = cut(square, half, half, half * (i + k + 1));
						if (piece.length < 6) continue;
						const first = position.length / 3;
						for (let p = 0; p < piece.length; p += 2) {
							const [px, pz] = [
								x + piece[p]! * metres,
								z + piece[p + 1]! * metres,
							];
							position.push(px, groundAt(relief, px, pz), pz);
						}
						for (let p = 2; p < piece.length / 2; p++)
							index.push(first, first + p - 1, first + p);
					}
				}
			}
		}
	}
	return {
		position: Float32Array.from(position),
		normal: slopesOf(relief, position),
		index: Uint32Array.from(index),
		extra: {},
	};
}
function slopesOf(relief: Relief, position: number[]) {
	const { metres } = relief;
	const normal = new Float32Array(position.length);
	for (let i = 0; i < position.length; i += 3) {
		const [x, z] = [position[i]!, position[i + 2]!];
		const dx =
			groundAt(relief, x - metres / 2, z) - groundAt(relief, x + metres / 2, z);
		const dz =
			groundAt(relief, x, z - metres / 2) - groundAt(relief, x, z + metres / 2);
		const long = Math.hypot(dx, metres, dz);
		normal[i] = dx / long;
		normal[i + 1] = metres / long;
		normal[i + 2] = dz / long;
	}
	return normal;
}

/** The walls along the water, from the ground's edge down below it. */
export function quaysOf(relief: Relief, shores: Outline[]): Mesh {
	const heap = new Heap();
	for (const rings of shores)
		rings.forEach((ring, r) => {
			let area = 0;
			for (let i = 0; i < ring.length; i += 2) {
				const k = (i + 2) % ring.length;
				area += ring[i]! * ring[k + 1]! - ring[k]! * ring[i + 1]!;
			}
			const turned = area > 0 !== (r === 0);
			for (let i = 0; i < ring.length; i += 2) {
				const k = (i + 2) % ring.length;
				const [a, b] = turned ? [k, i] : [i, k];
				const [ax, az, bx, bz] = [
					ring[a]!,
					ring[a + 1]!,
					ring[b]!,
					ring[b + 1]!,
				];
				const long = Math.hypot(bx - ax, bz - az);
				if (long < 0.01) continue;
				const [nx, nz] = [(bz - az) / long, -(bx - ax) / long];
				// In pieces, as the ground's edge goes up and down.
				const parts = Math.ceil(long / relief.metres);
				for (let p = 0; p < parts; p++) {
					const [s, t] = [p / parts, (p + 1) / parts];
					const [sx, sz] = [ax + (bx - ax) * s, az + (bz - az) * s];
					const [tx, tz] = [ax + (bx - ax) * t, az + (bz - az) * t];
					const at = [
						[tx, -2, tz],
						[sx, -2, sz],
						[sx, groundAt(relief, sx, sz), sz],
						[tx, groundAt(relief, tx, tz), tz],
					].map(([x, y, z]) => heap.corner(x!, y!, z!, nx, 0, nz, 0, 0, 0));
					heap.index.push(at[0]!, at[1]!, at[2]!, at[0]!, at[2]!, at[3]!);
				}
			}
		});
	return heap.mesh();
}

/** Bridges as flat plates, so many metres over the ground or the water. */
export function platesOf(
	relief: Relief,
	outlines: Outline[],
	over: number,
): Mesh {
	const heap = new Heap();
	for (const rings of outlines) {
		const ring = rings[0]!;
		const n = ring.length / 2;
		const y =
			over +
			ring.reduce(
				(sum, x, i) =>
					i % 2 ? sum : sum + groundAt(relief, x, ring[i + 1]!) / n,
				0,
			);
		const first = heap.own.length;
		for (let i = 0; i < n; i++)
			heap.corner(ring[i * 2]!, y, ring[i * 2 + 1]!, 0, 1, 0, 0, 0, 0);
		const cuts = triangulated([ring]);
		for (const i of cuts) heap.index.push(first + i);
		// (Seen from below, and at its edge: a second one two metres lower, and what joins them.)
		const under = heap.own.length;
		for (let i = 0; i < n; i++)
			heap.corner(ring[i * 2]!, y - 2, ring[i * 2 + 1]!, 0, -1, 0, 0, 0, 0);
		for (let t = 0; t < cuts.length; t += 3)
			heap.index.push(
				under + cuts[t]!,
				under + cuts[t + 2]!,
				under + cuts[t + 1]!,
			);
		let area = 0;
		for (let i = 0; i < n; i++) {
			const k = (i + 1) % n;
			area += ring[i * 2]! * ring[k * 2 + 1]! - ring[k * 2]! * ring[i * 2 + 1]!;
		}
		for (let i = 0; i < n; i++) {
			const [a, b] = area > 0 ? [i, (i + 1) % n] : [(i + 1) % n, i];
			const [ax, az, bx, bz] = [
				ring[a * 2]!,
				ring[a * 2 + 1]!,
				ring[b * 2]!,
				ring[b * 2 + 1]!,
			];
			const long = Math.hypot(bx - ax, bz - az) || 1;
			const [nx, nz] = [(bz - az) / long, -(bx - ax) / long];
			const at = [
				[bx, y - 2, bz],
				[ax, y - 2, az],
				[ax, y, az],
				[bx, y, bz],
			].map(([px, py, pz]) => heap.corner(px!, py!, pz!, nx, 0, nz, 0, 0, 0));
			heap.index.push(at[0]!, at[1]!, at[2]!, at[0]!, at[2]!, at[3]!);
		}
	}
	return heap.mesh();
}

/** Land seen from so far that it is flat. */
export function flatOf(outlines: Outline[], y: number): Mesh {
	const position: number[] = [];
	const index: number[] = [];
	for (const rings of outlines) {
		const first = position.length / 3;
		for (const ring of rings)
			for (let i = 0; i < ring.length; i += 2)
				position.push(ring[i]!, y, ring[i + 1]!);
		for (const i of triangulated(rings)) index.push(first + i);
	}
	const normal = new Float32Array(position.length);
	for (let i = 1; i < normal.length; i += 3) normal[i] = 1;
	return {
		position: Float32Array.from(position),
		normal,
		index: Uint32Array.from(index),
		extra: {},
	};
}
