/**
 * Snow on whatever stands there: a coat over all that faces up, as thick as a place holds it, round at its edges. Narrow
 * things carry little and steep ones less; nothing lies where something is above it. Numbers alone.
 */
import type { Mesh } from "../mesh";
import { seeded } from "../limits";
import { noise2 } from "../value-noise";
import { clamp } from "../vector";

export type SnowAsked = {
	/** What it falls on: corners, and triangles going round as seen from outside. */
	shape: { position: ArrayLike<number>; index: ArrayLike<number> };
	/** Metres that it is thick on a broad level face. */
	deep: number;
	/** How much of it is left at a place, from 0 to 1: all of it, if it is not said. */
	kept?(x: number, y: number, z: number): number;
	/** Into how small pieces, in metres, a face is cut there: where what is left of it changes within one. */
	cut?(x: number, y: number, z: number): number;
};

/** A face that is steeper than that carries none: how much its normal goes up. */
const STEEP = 0.5;
/** Corners nearer to each other than that are one, in metres; and so far off and up do numbers of them go. */
const ONE = 0.002;
const [SIDE, UP] = [1 << 17, 1 << 15] as const;
/** Less than so much of it is not drawn: metres thick, and square metres. */
const [THIN, SMALL] = [0.004, 0.0004] as const;
/** How its edge goes round, from the foot up: out and up, as parts of how thick it is, and how much it looks up there. */
const edge = [
	{ out: 0, up: -0.05, looks: 0 },
	{ out: 0.15, up: 0.3, looks: 0.25 },
	{ out: -0.12, up: 0.82, looks: 0.75 },
] as const;

/**
 * The coat. Its corners are given where they lie on what it covers, and `extra.lift` says how far each is raised from there:
 * so a thinner one is the same with less of that.
 */
export function snowOn(
	{ shape, deep, kept, cut }: SnowAsked,
	seed: number,
): Mesh {
	seeded(seed);
	const { places, faces } = facesUp(shape);
	if (cut) cutUp(places, faces, cut);
	const many = places.length / 3;
	const left = Float32Array.from({ length: many }, (_, v) =>
		kept
			? clamp(kept(places[v * 3]!, places[v * 3 + 1]!, places[v * 3 + 2]!))
			: 1,
	);
	// (What is bare all over is not there: so an edge comes to be round it.)
	const lying: number[] = [];
	for (let i = 0; i < faces.length; i += 3) {
		const three = [faces[i]!, faces[i + 1]!, faces[i + 2]!];
		if (three.some((v) => left[v]! > 0.02)) lying.push(...three);
	}
	const { normal, area, sides } = measured(places, lying);
	const { wide, small } = breadths(places, lying, area, sides);

	const thick = Float32Array.from({ length: many }, (_, v) => {
		if (small[v]) return 0;
		const own = wide[v]!;
		const [x, z] = [places[v * 3]!, places[v * 3 + 2]!];
		const steep = clamp((normal[v * 3 + 1]! - STEEP) / 0.35);
		const own_ = 0.82 + 0.36 * noise2(x * 1.7, z * 1.7, seed);
		return (
			deep *
			left[v]! *
			(1 - Math.exp((-1.05 * own) / Math.max(deep, 1e-3))) *
			(0.3 + 0.7 * steep) *
			own_
		);
	});
	const out: Out = { position: [], normal: [], lift: [], index: [] };
	/** Out from the middle, for each corner at an edge. */
	const outward = new Float32Array(many * 2);
	for (const { a, b, x, z } of sides.values())
		for (const v of [a, b]) {
			outward[v * 2] = outward[v * 2]! + x;
			outward[v * 2 + 1] = outward[v * 2 + 1]! + z;
		}
	const top = new Int32Array(many).fill(-1);
	const foot = new Map<number, number[]>();
	const put = (v: number, [x, y, z]: Three, [nx, ny, nz]: Three) => {
		out.position.push(places[v * 3]!, places[v * 3 + 1]!, places[v * 3 + 2]!);
		out.lift.push(x, y, z);
		out.normal.push(nx, ny, nz);
		return out.position.length / 3 - 1;
	};
	const outOf = (v: number) => {
		const [x, z] = [outward[v * 2]!, outward[v * 2 + 1]!];
		const long = Math.hypot(x, z);
		return long < 1e-6 ? undefined : ([x / long, z / long] as const);
	};
	const topOf = (v: number) => {
		if (top[v]! >= 0) return top[v]!;
		const high = thick[v]!;
		const way = outOf(v);
		const into = way ? Math.min(0.55 * high, 0.3 * wide[v]!) : 0;
		const n = [normal[v * 3]!, normal[v * 3 + 1]!, normal[v * 3 + 2]!];
		if (way) {
			n[0]! += 0.45 * way[0];
			n[2]! += 0.45 * way[1];
		}
		const long = Math.hypot(...n) || 1;
		top[v] = put(
			v,
			[way ? -way[0] * into : 0, high, way ? -way[1] * into : 0],
			[n[0]! / long, n[1]! / long, n[2]! / long],
		);
		return top[v]!;
	};
	const footOf = (v: number) => {
		const known = foot.get(v);
		if (known) return known;
		const high = thick[v]!;
		const [x, z] = outOf(v) ?? [0, 0];
		const own = edge.map((row) => {
			const across = Math.sqrt(1 - row.looks ** 2);
			return put(
				v,
				[x * row.out * high, row.up * high, z * row.out * high],
				[x * across, row.looks, z * across],
			);
		});
		foot.set(v, own);
		return own;
	};
	const there = (...all: number[]) => all.some((v) => thick[v]! > THIN);
	for (let i = 0; i < lying.length; i += 3) {
		const [a, b, c] = [lying[i]!, lying[i + 1]!, lying[i + 2]!];
		if (there(a, b, c)) out.index.push(topOf(a), topOf(b), topOf(c));
	}
	for (const { a, b } of sides.values()) {
		if (!there(a, b)) continue;
		const [p, q] = [
			[...footOf(a), topOf(a)],
			[...footOf(b), topOf(b)],
		];
		for (let k = 1; k < p.length; k++)
			out.index.push(p[k - 1]!, p[k]!, q[k]!, p[k - 1]!, q[k]!, q[k - 1]!);
	}
	return {
		position: Float32Array.from(out.position),
		normal: Float32Array.from(out.normal),
		index: Uint32Array.from(out.index),
		extra: { lift: { size: 3, data: Float32Array.from(out.lift) } },
	};
}
type Three = readonly [number, number, number];
type Out = Record<"position" | "normal" | "lift" | "index", number[]>;

/** All faces that look up, with corners that lie in one place made one. */
function facesUp({ position, index }: SnowAsked["shape"]) {
	const known = new Map<number, number>();
	const places: number[] = [];
	const faces: number[] = [];
	const one = (i: number) => {
		const [x, y, z] = [
			position[i * 3]!,
			position[i * 3 + 1]!,
			position[i * 3 + 2]!,
		];
		const key =
			((Math.round(x / ONE) + SIDE / 2) * SIDE +
				Math.round(z / ONE) +
				SIDE / 2) *
				UP +
			Math.round(y / ONE) +
			UP / 4;
		let own = known.get(key);
		if (own === undefined) {
			own = places.length / 3;
			known.set(key, own);
			places.push(x, y, z);
		}
		return own;
	};
	for (let i = 0; i < index.length; i += 3) {
		const three = [index[i]!, index[i + 1]!, index[i + 2]!] as const;
		const [nx, ny, nz] = facing(position, ...three);
		if (ny <= STEEP * Math.hypot(nx, ny, nz)) continue;
		const far = three.some(
			(v) =>
				Math.abs(position[v * 3]!) > (SIDE / 2 - 2) * ONE ||
				Math.abs(position[v * 3 + 2]!) > (SIDE / 2 - 2) * ONE ||
				position[v * 3 + 1]! > 0.7 * UP * ONE ||
				position[v * 3 + 1]! < -0.2 * UP * ONE,
		);
		if (far) continue;
		const [a, b, c] = three.map(one) as [number, number, number];
		if (a !== b && b !== c && c !== a) faces.push(a, b, c);
	}
	return { places, faces };
}
/** Twice a triangle's area, along its normal. */
function facing(p: ArrayLike<number>, a: number, b: number, c: number): Three {
	const [ax, ay, az] = [p[a * 3]!, p[a * 3 + 1]!, p[a * 3 + 2]!];
	const [ux, uy, uz] = [p[b * 3]! - ax, p[b * 3 + 1]! - ay, p[b * 3 + 2]! - az];
	const [vx, vy, vz] = [p[c * 3]! - ax, p[c * 3 + 1]! - ay, p[c * 3 + 2]! - az];
	return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
}

/** So often is a face cut in two at the most, one time after another. */
const CUTS = 9;
/** Cuts each side that is too long at its middle: both faces at it alike, so that nothing gapes. */
function cutUp(
	places: number[],
	faces: number[],
	cut: NonNullable<SnowAsked["cut"]>,
) {
	const at = (v: number) =>
		[places[v * 3]!, places[v * 3 + 1]!, places[v * 3 + 2]!] as const;
	for (let time = 0; time < CUTS; time++) {
		const middles = new Map<number, number>();
		const middle = (a: number, b: number) => {
			const key = Math.min(a, b) * 2 ** 26 + Math.max(a, b);
			const known = middles.get(key);
			if (known !== undefined) return known;
			const [p, q] = [at(a), at(b)];
			const [x, y, z] = [0, 1, 2].map((k) => (p[k]! + q[k]!) / 2) as [
				number,
				number,
				number,
			];
			const long = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
			let own = -1;
			if (long > cut(x, y, z)) {
				own = places.length / 3;
				places.push(x, y, z);
			}
			middles.set(key, own);
			return own;
		};
		const next: number[] = [];
		for (let i = 0; i < faces.length; i += 3) {
			const three = [faces[i]!, faces[i + 1]!, faces[i + 2]!] as const;
			const mids = three.map((v, k) => middle(v, three[(k + 1) % 3]!));
			const count = mids.filter((v) => v >= 0).length;
			if (!count) next.push(...three);
			else if (count === 3) {
				const [a, b, c] = three;
				const [p, q, r] = mids as [number, number, number];
				next.push(a, p, r, p, b, q, r, q, c, p, q, r);
			} else {
				// Begun so that the first side is cut, and the last is not.
				const k = [0, 1, 2].find(
					(n) => mids[n]! >= 0 && mids[(n + 2) % 3]! < 0,
				)!;
				const [a, b, c] = [0, 1, 2].map((n) => three[(k + n) % 3]!) as [
					number,
					number,
					number,
				];
				const [p, q] = [mids[k]!, mids[(k + 1) % 3]!];
				if (count === 1) next.push(a, p, c, p, b, c);
				else next.push(a, p, c, p, b, q, p, q, c);
			}
		}
		const done = next.length === faces.length;
		faces.length = 0;
		for (const v of next) faces.push(v);
		if (done) return;
	}
}

type Side = { a: number; b: number; x: number; z: number; long: number };
/** Which way each corner looks, how large each face is, and all sides that only one face has, with the way out over them. */
function measured(places: readonly number[], faces: readonly number[]) {
	const normal = new Float32Array(places.length);
	const area = new Float32Array(faces.length / 3);
	const sides = new Map<number, Side>();
	for (let i = 0; i < faces.length; i += 3) {
		const three = [faces[i]!, faces[i + 1]!, faces[i + 2]!] as const;
		const n = facing(places, ...three);
		area[i / 3] = Math.hypot(...n) / 2;
		for (const v of three)
			for (const k of [0, 1, 2] as const)
				normal[v * 3 + k] = normal[v * 3 + k]! + n[k];
		for (const [k, a] of three.entries()) {
			const [b, c] = [three[(k + 1) % 3]!, three[(k + 2) % 3]!];
			const key = Math.min(a, b) * 2 ** 26 + Math.max(a, b);
			if (sides.delete(key)) continue;
			const [dx, dy, dz] = [0, 1, 2].map(
				(m) => places[b * 3 + m]! - places[a * 3 + m]!,
			) as [number, number, number];
			const flat = Math.hypot(dx, dz) || 1;
			const [ox, oz] = [-dz / flat, dx / flat];
			const inside =
				ox * (places[c * 3]! - places[a * 3]!) +
				oz * (places[c * 3 + 2]! - places[a * 3 + 2]!);
			const way = inside > 0 ? -1 : 1;
			sides.set(key, {
				a,
				b,
				x: ox * way,
				z: oz * way,
				long: Math.hypot(dx, dy, dz),
			});
		}
	}
	for (let v = 0; v < normal.length; v += 3) {
		const long = Math.hypot(normal[v]!, normal[v + 1]!, normal[v + 2]!) || 1;
		for (const k of [0, 1, 2]) normal[v + k] = normal[v + k]! / long;
	}
	return { normal, area, sides };
}
/** For each corner how broad the piece is that it belongs to: that of a strip, however long it is; and whether that is too small to matter. */
function breadths(
	places: readonly number[],
	faces: readonly number[],
	area: Float32Array,
	sides: ReadonlyMap<number, Side>,
) {
	const many = places.length / 3;
	const parent = Int32Array.from({ length: many }, (_, v) => v);
	const root = (v: number) => {
		while (parent[v] !== v) v = parent[v] = parent[parent[v]!]!;
		return v;
	};
	for (let i = 0; i < faces.length; i += 3)
		for (const k of [1, 2]) parent[root(faces[i + k]!)] = root(faces[i]!);
	const [all, round] = [new Float64Array(many), new Float64Array(many)];
	for (const [f, own] of area.entries()) {
		const r = root(faces[f * 3]!);
		all[r] = all[r]! + own;
	}
	for (const { a, long } of sides.values()) {
		const r = root(a);
		round[r] = round[r]! + long;
	}
	const wide = Float32Array.from({ length: many }, (_, v) => {
		const r = root(v);
		return (2 * all[r]!) / Math.max(round[r]!, 1e-6);
	});
	const small = Uint8Array.from(
		{ length: many },
		(_, v) => +(all[root(v)]! < SMALL),
	);
	return { wide, small };
}
