/** Cloth as a sheet over the head: what hats and coverings are made of. */
import { dirOf, type P, type Skull } from "./hair-head";
import type { Solids } from "./hair-mesh";

/** A grid of places all round the head, its last column on its first; `v` is its height in the picture. */
export function sheet(
	all: Solids,
	rows: P[][],
	v: (j: number) => number,
	lines: (j: number) => number,
) {
	const wide = rows[0]!.length;
	const points = rows.flat();
	const faces: number[] = [];
	for (let j = 0; j + 1 < rows.length; j++)
		for (let i = 0; i + 1 < wide; i++) {
			const a = j * wide + i;
			faces.push(a, a + wide, a + 1, a + 1, a + wide, a + wide + 1);
		}
	all.plain(
		points,
		faces,
		points.flatMap((_, n) => [
			// The first quarter of the picture is that of the bands.
			0.25 + (0.75 * (n % wide)) / (wide - 1),
			v(Math.floor(n / wide)),
		]),
		points.map((_, n) => lines(Math.floor(n / wide))),
	);
}

export const COLUMNS = 64;
/** A dome from the top of the head to a brim, `lift` metres off it, turned under at the edge. */
export function dome(
	all: Solids,
	skull: Skull,
	brim: (round: number) => number,
	lift: (down: number, round: number, share: number) => number,
) {
	const shares = [
		0, 0.14, 0.28, 0.42, 0.55, 0.66, 0.74, 0.745, 0.88, 0.97, 1, 0.99,
	];
	const rows = shares.map((share, j) =>
		Array.from({ length: COLUMNS + 1 }, (_, i) => {
			const round = (i / COLUMNS) * 360 - 180;
			const down = share * brim(round);
			const off = j === shares.length - 1 ? 0.001 : lift(down, round, share);
			return skull.at(dirOf(down, round), off);
		}),
	);
	sheet(
		all,
		rows,
		(j) => shares[j]!,
		(j) => (j === shares.length - 1 ? 0 : 1),
	);
}
