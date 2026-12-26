import type { Mesh } from "../algorithms/mesh";

/** The faces of a shape that do not look up. */
export function fromUnder(shape: Mesh): Mesh {
	const { index, normal } = shape;
	const up = (i: number) => normal[i * 3 + 1]! > 0.5;
	const kept: number[] = [];
	for (let i = 0; i < index.length; i += 3) {
		const three = [index[i]!, index[i + 1]!, index[i + 2]!];
		if (!three.every(up)) kept.push(...three);
	}
	return { ...shape, index: Uint32Array.from(kept) };
}
