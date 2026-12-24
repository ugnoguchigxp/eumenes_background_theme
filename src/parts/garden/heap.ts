import { smooth, type V } from "../vector";
import type { Ground } from "./banks";

/** Sand heaped up into a cone whose tip is cut off: half as wide as its foot and its top are, and how high. */
export type Heap = { foot: number; top: number; high: number };

/** It as a mesh round `right` and `away`: its foot runs out into the sand, and the edge of its top is not sharp. */
export function heapOf(
	{ foot, top, high }: Heap,
	right: number,
	away: number,
): Ground {
	const around = 72;
	/** From without inwards, how far from its middle and how high. */
	const rim: (readonly [number, number])[] = [
		[foot + 0.1, -0.01],
		[foot, 0.02],
		...Array.from({ length: 9 }, (_, k) => {
			const on = (k + 1) / 10;
			// (Its flank is hollow by a hand's breadth: so it has slid down.)
			return [
				foot + (top - foot) * on,
				high * on - 0.05 * Math.sin(on * Math.PI),
			] as const;
		}),
		[top + 0.03, high - 0.03],
		[top - 0.03, high],
		[top * 0.5, high + 0.006],
	];
	const places: V[] = rim.flatMap(([r, up]) =>
		Array.from({ length: around }, (_, k): V => {
			const turn = (k / around) * Math.PI * 2;
			const off = 1 + 0.012 * Math.sin(turn * 3 + 1) * smooth(0, high, up);
			return [
				right + Math.cos(turn) * r * off,
				up,
				away + Math.sin(turn) * r * off,
			];
		}),
	);
	places.push([right, high + 0.008, away]);
	const index: number[] = [];
	rim.forEach((_, j) => {
		for (let k = 0; k < around; k++) {
			const next = (k + 1) % around;
			const [a, b] = [j * around + k, j * around + next];
			if (j === rim.length - 1) index.push(a, b, places.length - 1);
			else index.push(a, b, a + around, b, b + around, a + around);
		}
	});
	return { places, index };
}
