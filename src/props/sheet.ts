/** Rows of places made into one surface: what the shapes of the things are put together from. */
import type { Mesh } from "../algorithms/mesh";
import type { V } from "../algorithms/vector";

/** A place of a row, the way the surface faces there, and how much of the second of its two colours it has. */
export type Spot3 = { at: V; out: V; much: number };

/** Rows of places as one sheet; the corners go round as seen from the side that faces out. */
export function sheet(rows: readonly (readonly Spot3[])[]): Mesh {
	const wide = rows[0]!.length;
	const all = rows.flat();
	const index: number[] = [];
	for (let i = 0; i + 1 < rows.length; i++)
		for (let j = 0; j + 1 < wide; j++) {
			const [a, b] = [i * wide + j, (i + 1) * wide + j];
			index.push(a, b, a + 1, a + 1, b, b + 1);
		}
	return {
		position: new Float32Array(all.flatMap(({ at }) => at)),
		normal: new Float32Array(all.flatMap(({ out }) => out)),
		index: new Uint32Array(index),
		extra: {
			much: { size: 1, data: new Float32Array(all.map(({ much }) => much)) },
		},
	};
}
