/**
 * Rocks, as blocks that have parted along flat faces, and heaps of them. `rock(values, seed)` gives the
 * shape; it reads nothing but the algorithms' own files, and needs no page and no three.js.
 */
import type { Mesh } from "../mesh";
import { add, cross, unit, type V } from "../vector";
import type { RockForm } from "./kinds";
import { check, checkMade } from "./limits";
import { shapeOf } from "./shape";

export type { Mesh } from "../mesh";
export { rockForms, type RockForm } from "./kinds";

/** What a rock is like, and how large it is wanted. */
export type Rock = RockForm & {
	/** Metres across; 1 if not given. */
	metres?: number;
	/** How many have come down together, the least and the most; one lies alone if not given. */
	heap?: readonly [number, number];
};

/**
 * The rock these values and this seed make. It stands on y = 0 and goes on below it, open underneath, where
 * the ground is to hide it. `extra.open`: how much light finds its way to each corner, 0 to 1. The same
 * values and seed make the same rock on the same engine; on another it may be cut a little otherwise.
 * Values that no sound rock comes of are told of (./limits.ts).
 */
export function rock({ metres = 1, heap, ...form }: Rock, seed: number): Mesh {
	check(form, seed, metres, heap);
	const shape = shapeOf(form, seed, heap);
	checkMade(shape);
	const { points, normals, open, triangles, round } = shape;
	const position: number[] = [];
	const normal: number[] = [];
	const light: number[] = [];
	const put = (k: number, way: V) => {
		for (const v of points[k]!) position.push(v * metres);
		normal.push(...way);
		light.push(open[k]!);
	};
	// Worn edges are round to the light; of a sharp rock each face has corners of its own.
	if (round) points.forEach((_, k) => put(k, normals[k]!));
	else
		for (const triangle of triangles) {
			const [a, b, c] = triangle.map((k) => points[k]!) as [V, V, V];
			const face = unit(cross(add(b, a, -1), add(c, a, -1)));
			for (const k of triangle) put(k, face);
		}
	return {
		position: Float32Array.from(position),
		normal: Float32Array.from(normal),
		index: Uint32Array.from(
			round ? triangles.flat() : light.map((_, corner) => corner),
		),
		extra: { open: { size: 1, data: Float32Array.from(light) } },
	};
}
