/**
 * As little of a shape as it takes to have all of it by turning copies over and round: half of it if it is the same on
 * both sides of its middle, or when it is turned half round. That is how a file of it gets small.
 */
import { type Flat, scored } from "../../src/algorithms/solid";
import type { Mesh } from "../../src/algorithms/mesh";
import { cross, dot, length, sub, type V } from "../../src/algorithms/vector";
import type { Part } from "../../src/things/kit/thing";

/** So many bytes a triangle takes with its corners, and one more time that a piece is there. */
export const FACE = 3.5;
export const COPY = 55;
/** So many ways are tried to cut one that is the same half a turn round. */
const WAYS = 24;
/** By so much, in metres, the two halves lie over each other: no light comes through between them. */
const LAPS = 0.0002;

export type Faces = Pick<Mesh, "position" | "normal" | "index">;
export const cornerOf = (list: Float32Array, i: number): V => [
	list[i * 3]!,
	list[i * 3 + 1]!,
	list[i * 3 + 2]!,
];
/** The skin of a triangle, in square metres. */
const areaOf = (position: Float32Array, face: ArrayLike<number>) => {
	const [a, b, c] = [0, 1, 2].map((k) => cornerOf(position, face[k]!));
	return length(cross(sub(b!, a!), sub(c!, a!))) / 2;
};
export const facesOf = (index: ArrayLike<number>) =>
	Array.from({ length: index.length / 3 }, (_, t) => [
		index[t * 3]!,
		index[t * 3 + 1]!,
		index[t * 3 + 2]!,
	]);
export const skinOf = ({ position, index }: Faces) =>
	facesOf(index).reduce((sum, face) => sum + areaOf(position, face), 0);
export const step = (v: number, fine: number) =>
	Math.sign(v) * Math.round(Math.abs(v) / fine) + 0;

/** The same shape with its flat faces cut like cakes, from right before `middle`, where that is as good: so they can be folded. */
function caked({ position, normal, index }: Faces, middle: V): Faces {
	const flats = Map.groupBy(facesOf(index), (face) => {
		const looks = face.map((i) => cornerOf(normal, i));
		const k = [0, 1, 2].find((k) =>
			looks.every((v) => Math.abs(v[k]!) > 0.9999),
		);
		return k === undefined
			? ""
			: [
					k,
					step(looks[0]![k]!, 1),
					step(position[face[0]! * 3 + k]!, 1e-6),
				].join();
	});
	const out = {
		position: [...position],
		normal: [...normal],
		index: (flats.get("") ?? []).flat(),
	};
	for (const [name, faces] of flats) {
		if (!name) continue;
		const k = Number(name[0]);
		const first = faces[0]![0]!;
		const at: [number, number, number] = [...middle];
		at[k] = position[first * 3 + k]!;
		// (An edge that two of its triangles have is within it.)
		const edges = new Map<string, readonly [number, number]>();
		for (const face of faces)
			for (const n of [0, 1, 2]) {
				const [a, b] = [face[n]!, face[(n + 1) % 3]!];
				if (!edges.delete(`${b} ${a}`)) edges.set(`${a} ${b}`, [a, b]);
			}
		const centre = out.position.length / 3;
		const cake = [...edges.values()].flatMap((edge) => [centre, ...edge]);
		const places = Float32Array.from([...out.position, ...at]);
		const skin = (all: readonly number[]) =>
			facesOf(all).reduce((sum, face) => sum + areaOf(places, face), 0);
		const was = skin(faces.flat());
		if (Math.abs(skin(cake) - was) > was * 1e-4) {
			out.index.push(...faces.flat());
			continue;
		}
		out.position.push(...at);
		out.normal.push(...cornerOf(normal, first));
		out.index.push(...cake);
	}
	return {
		position: Float32Array.from(out.position),
		normal: Float32Array.from(out.normal),
		index: Uint32Array.from(out.index),
	};
}

/** So much, as a share of its longest side, the faces between the same corners may lie otherwise on its other side. */
const BENT = 0.0015;
/**
 * The edges of a shape between places that `named` tells, but for those that its faces might as well have the other way
 * across: with those of two flat ones it is the same shape.
 */
function creases(
	position: Float32Array,
	faces: readonly (readonly number[])[],
	named: (i: number) => string,
	loose: number,
) {
	const edges = new Map<string, number[][]>();
	for (const face of faces)
		for (const k of [0, 1, 2]) {
			const [a, b, c] = [0, 1, 2].map((n) => face[(k + n) % 3]!) as [
				number,
				number,
				number,
			];
			const name = [named(a), named(b)].toSorted().join(" ");
			const own = edges.get(name);
			if (own) own.push([a, b, c]);
			else edges.set(name, [[a, b, c]]);
		}
	/** How far the two ways across the four corners of two faces pass each other. */
	const apart = ([a, b, c]: number[], [, , d]: number[]) => {
		const [from, to, one, other] = [a, b, c, d].map((i) =>
			cornerOf(position, i!),
		) as [V, V, V, V];
		const way = cross(sub(to, from), sub(other, one));
		const long = length(way);
		return long ? Math.abs(dot(sub(one, from), way)) / long : 0;
	};
	return new Set(
		[...edges].flatMap(([name, own]) =>
			own.every((one) =>
				own.some((other) => other !== one && apart(one, other) <= loose),
			)
				? []
				: [name],
		),
	);
}

/** The half of a shape beyond the middle of an axis, if it is the same on both sides. What goes across is cut off there. */
export function folded(
	{ position, normal, index }: Faces,
	k: number,
	middle: number,
) {
	const named = (i: number, side: 1 | -1) =>
		[position, normal]
			.flatMap((list, n) =>
				cornerOf(list, i).map((v, axis) =>
					step(
						(v - (n || axis !== k ? 0 : middle)) * (axis === k ? side : 1),
						n ? 1e-2 : 1e-5,
					),
				),
			)
			.join();
	const used = [...new Set(index)];
	const all = new Set(used.map((i) => named(i, 1)));
	if (!used.every((i) => all.has(named(i, -1)))) return undefined;
	const faces = facesOf(index);
	const placeOf = (side: 1 | -1) => {
		const names = new Map(
			used.map((i) => [i, named(i, side).split(",").slice(0, 3).join()]),
		);
		return (i: number) => names.get(i)!;
	};
	const loose =
		BENT *
		Math.max(
			...[0, 1, 2].map((k) => {
				const own = used.map((i) => position[i * 3 + k]!);
				return (
					own.reduce((a, b) => Math.max(a, b)) -
					own.reduce((a, b) => Math.min(a, b))
				);
			}),
		);
	// (All that it has here: one that bends just enough there need not do so here, as it is rounded.)
	const here = creases(position, faces, placeOf(1), -1);
	for (const edge of creases(position, faces, placeOf(-1), loose))
		if (!here.has(edge)) return undefined;
	const cut = position.map((v, i) => (i % 3 === k ? Math.max(middle, v) : v));
	const half = {
		position: cut,
		normal,
		index: Uint32Array.from(
			faces
				.filter(
					(face) =>
						face.some((i) => position[i * 3 + k]! > middle + 1e-7) &&
						areaOf(cut, face) > 1e-12,
				)
				.flat(),
		),
	};
	// (Only what goes straight across can be cut off so: of anything else there is then more or less than half.)
	const whole = skinOf({ position, normal, index });
	return Math.abs(skinOf(half) * 2 - whole) < whole * 1e-4 ? half : undefined;
}

/** What of a shape is to one side of a line through a place of its front, that has the angle `from`. */
function sideOf(
	{ position, normal, index }: Faces,
	about: Flat,
	from: number,
): Faces {
	const out = {
		position: [...position],
		normal: [...normal],
		index: [...index],
	};
	const way: V = [-Math.sin(from), Math.cos(from), 0];
	const at = about[0] * way[0] + about[1] * way[1] - LAPS;
	scored(out, way, at);
	const far = (i: number) =>
		out.position[i * 3]! * way[0] + out.position[i * 3 + 1]! * way[1] - at;
	const faces = facesOf(out.index).filter(
		(face) => face.reduce((sum, i) => sum + far(i), 0) > 0,
	);
	return {
		position: Float32Array.from(out.position),
		normal: Float32Array.from(out.normal),
		index: Uint32Array.from(faces.flat()),
	};
}

/** `copies`: each time that it is there, the ways it is turned over (-1) about the middle; `moves`: and where else, in metres. */
export type Least = {
	shape: Faces;
	copies: V[];
	middle: V;
	moves?: Move[];
};
/** So much larger, and then moved by so many metres. */
export type Move = { grown: number; by: V };

/**
 * (No copy is turned by less than half a turn: a reader that asks for the box round a thing turns the box of the piece,
 * and that would come out larger than the thing.)
 */
export function leastOf({ shape, washes, turns }: Part): Least {
	const middle = [0, 1, 2].map((k) => {
		const all = shape.position.filter((_, i) => i % 3 === k);
		return (Math.min(...all) + Math.max(...all)) / 2;
	}) as never as V;
	const bytes = ({ shape, copies }: Least) =>
		(shape.index.length / 3) * FACE + copies.length * COPY;
	const fold = (first: Least, axes: readonly number[]) =>
		axes.reduce((now, k) => {
			const half = folded(now.shape, k, middle[k]!);
			if (!half) return now;
			const other = now.copies.map(
				(over) => over.map((v, i) => (i === k ? -v : v)) as never as V,
			);
			const next = { ...now, shape: half, copies: [...now.copies, ...other] };
			return bytes(next) < bytes(now) ? next : now;
		}, first);
	const whole = { shape, copies: [[1, 1, 1] as V], middle };
	const once = fold(whole, [2]);
	const tried = [once];
	// (A picture lies on a part with washes from the front: turned to a side, it would be the wrong way round.)
	if (!washes) {
		tried.push(fold({ ...whole, shape: caked(shape, middle) }, [2, 0, 1]));
		if (turns)
			for (let i = 0; i < WAYS; i++)
				tried.push({
					shape: sideOf(once.shape, turns, (2 * Math.PI * i) / WAYS),
					copies: once.copies.flatMap(([x, y, z]): V[] => [
						[x, y, z],
						[-x, -y, z],
					]),
					middle: [...turns, middle[2]],
				});
	}
	return tried.reduce((best, other) =>
		bytes(other) < bytes(best) ? other : best,
	);
}
