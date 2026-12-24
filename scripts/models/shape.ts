import type { BufferGeometry } from "three";
import type { Extra, Mesh } from "../../src/algorithms/mesh";
import type { V } from "../../src/parts/vector";

/** A shape as the tools here hand it on: as the algorithms give it, what else a corner knows by the name a shader reads it by. */
export type Shape = Mesh;

/** What a part has made for three.js, with what else its shader goes by; a part's own models (src/parts/models/read.ts) have `aPaint` and `aLook`. */
export function shapeOf(
	geometry: BufferGeometry,
	more: readonly string[] = ["aPaint", "aLook"],
): Shape {
	const data = (name: string) =>
		Float32Array.from(geometry.getAttribute(name).array);
	return {
		position: data("position"),
		normal: data("normal"),
		index: Uint32Array.from(geometry.getIndex()!.array),
		extra: Object.fromEntries(
			more.map((name) => [
				name,
				{
					size: geometry.getAttribute(name).itemSize as Extra["size"],
					data: data(name),
				},
			]),
		),
	};
}

export const cornerOf = (list: ArrayLike<number>, i: number): V => [
	list[i * 3]!,
	list[i * 3 + 1]!,
	list[i * 3 + 2]!,
];

/** Every triangle with corners of its own: `index` counts up from 0. */
export function loosened({ position, normal, index, extra }: Shape): Shape {
	const own = (from: Float32Array, size: number) => {
		const to = new Float32Array(index.length * size);
		for (let i = 0; i < index.length; i++)
			for (let k = 0; k < size; k++)
				to[i * size + k] = from[index[i]! * size + k]!;
		return to;
	};
	return {
		position: own(position, 3),
		normal: own(normal, 3),
		index: Uint32Array.from({ length: index.length }, (_, i) => i),
		extra: Object.fromEntries(
			Object.entries(extra).map(([name, { size, data }]) => [
				name,
				{ size, data: own(data, size) },
			]),
		),
	};
}
