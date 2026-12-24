import { hash2 } from "../value-noise";
import { flag, works, type Works } from "../works/shape";
import type { Ground } from "./banks";
import { court, type Place } from "./kinds";

/**
 * Square stones and moss by turns, as on a board. At one end of the court they lie from the veranda to the back;
 * towards the other, and away from the veranda, ever more of them are left out, until there is but moss.
 */
const { side, sand } = court;
const DOWN = 18;
const DEEP = (sand[1] - sand[0]) / DOWN;
const ACROSS = 2 * Math.round(side / DEEP);
const WIDE = (2 * side) / ACROSS;
/** Between a stone and the edge of its square, and how high it lies. */
const GAP = 0.004;
const HIGH = 0.014;

/** Whether a stone lies in the square `i` along the veranda and `j` away from it. */
export function laidAt(i: number, j: number, seed: number) {
	if (i < 0 || j < 0 || i >= ACROSS || j >= DOWN || (i + j) % 2) return false;
	const along = (seed % 2 ? ACROSS - 1 - i : i) / ACROSS;
	// Its edge goes in and out like a coast.
	const until =
		1.12 -
		1.05 * along +
		0.12 * Math.sin(i * 0.19 + seed) +
		0.07 * Math.sin(i * 0.47 + seed * 2.3);
	const past = (j + 0.5) / DOWN - until;
	return past < 0 || hash2(i, j, seed) > 0.5 + past * 1.5;
}

/** The stones, cut square. */
export function squareStones(place: Place, seed: number): Works {
	const out = works();
	for (let j = 0; j < DOWN; j++)
		for (let i = 0; i < ACROSS; i++) {
			if (!laidAt(i, j, seed)) continue;
			const [a, c] = [i * WIDE - side, j * DEEP + sand[0]];
			const corners = [
				[a + GAP, c + GAP],
				[a + WIDE - GAP, c + GAP],
				[a + WIDE - GAP, c + DEEP - GAP],
				[a + GAP, c + DEEP - GAP],
			] as const;
			flag(
				out,
				corners.map(([r, w]) => place(r, HIGH, w)),
				0.008,
				{
					stuff: "dressed",
					shade: 0.92 + 0.2 * hash2(i, j, seed + 5),
					seed: (i * 7 + j * 3) % 80,
					along: [1, 0, 0],
				},
			);
		}
	return out;
}

/** Corners to a square, each way. */
const FINE = 3;
/** The moss between them as a mesh, like an island's (./islands.ts): it swells up over the stones' edges. */
export function squareMoss(seed: number): Ground {
	const places: [number, number, number][] = [];
	const index: number[] = [];
	const number = new Map<number, number>();
	const wide = ACROSS * FINE + 1;
	const highAt = (p: number, q: number) => {
		const [x, y] = [p / FINE, q / FINE];
		let off = 1;
		for (let j = Math.floor(y) - 1; j <= Math.floor(y) + 1; j++)
			for (let i = Math.floor(x) - 1; i <= Math.floor(x) + 1; i++)
				if (laidAt(i, j, seed))
					off = Math.min(
						off,
						Math.hypot(
							Math.max(i - x, 0, x - i - 1),
							Math.max(j - y, 0, y - j - 1),
						),
					);
		return 0.006 + 0.052 * (1 - Math.exp(-off / 0.3));
	};
	const corner = (p: number, q: number) => {
		const key = q * wide + p;
		let own = number.get(key);
		if (own === undefined) {
			number.set(key, (own = places.length));
			places.push([
				(p / FINE) * WIDE - side,
				highAt(p, q),
				(q / FINE) * DEEP + sand[0],
			]);
		}
		return own;
	};
	for (let j = 0; j < DOWN; j++)
		for (let i = 0; i < ACROSS; i++) {
			if (laidAt(i, j, seed)) continue;
			for (let q = j * FINE; q < (j + 1) * FINE; q++)
				for (let p = i * FINE; p < (i + 1) * FINE; p++) {
					const [a, b, c, d] = [
						corner(p, q),
						corner(p + 1, q),
						corner(p, q + 1),
						corner(p + 1, q + 1),
					];
					index.push(a, b, c, b, d, c);
				}
		}
	return { places, index };
}
