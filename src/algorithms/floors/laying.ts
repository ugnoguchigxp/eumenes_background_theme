/**
 * How pieces of four sides are laid: boards, bricks, blocks to and fro, mats round one another. All of it is one small table
 * that says of each cell of a lattice which piece it belongs to; so whoever draws a floor knows of no way of laying by its name.
 */

/** One piece of what comes again: where its first cell is, and how many cells it is wide and high. */
type Rect = readonly [x: number, y: number, wide: number, high: number];
/** So many cells and rows until it all comes again; each time that the rows do, it has moved so many cells along (`shear`). */
export type Laying = {
	across: number;
	rows: number;
	shear: number;
	rects: readonly Rect[];
};
const round = (a: number, n: number) => ((a % n) + n) % n;

/** Four numbers a cell: how many cells it is from the first of its piece, along and up, and how large that is. */
export function tableOf({ across, rows, shear, rects }: Laying) {
	const out = new Float32Array(across * rows * 4);
	const taken = new Uint8Array(across * rows);
	for (const [x, y, wide, high] of rects)
		for (let b = 0; b < high; b++)
			for (let a = 0; a < wide; a++) {
				const turn = Math.floor((y + b) / rows);
				const i = round(x + a - turn * shear, across);
				const at = (y + b - turn * rows) * across + i;
				if (taken[at]) throw new RangeError(`two pieces at ${i}, ${y + b}`);
				taken[at] = 1;
				out.set([a, b, wide, high], at * 4);
			}
	if (taken.includes(0)) throw new RangeError("a hole in how it is laid");
	return out;
}

/** Four and four side by side, one lot across the next, each `long` cells long. */
const inLots = (long: number): Rect[] =>
	Array.from({ length: long }, (_, i): Rect[] => [
		[0, i, long, 1],
		[long + i, 0, 1, long],
		[i, long, 1, long],
		[long, long + i, long, 1],
	]).flat();
export const layings = {
	/** Each by itself: boards, if its rows slide, and square tiles. */
	rows: { across: 1, rows: 1, shear: 0, rects: [[0, 0, 1, 1]] },
	bricks: {
		across: 2,
		rows: 2,
		shear: 0,
		rects: [
			[0, 0, 2, 1],
			[1, 1, 2, 1],
		],
	},
	herringbone: {
		across: 10,
		rows: 1,
		shear: 1,
		rects: [
			[0, 0, 5, 1],
			[5, -4, 1, 5],
		],
	},
	pairs: { across: 4, rows: 4, shear: 0, rects: inLots(2) },
	basket: { across: 6, rows: 6, shear: 0, rects: inLots(3) },
	mats: {
		across: 3,
		rows: 3,
		shear: 0,
		rects: [
			[0, 0, 2, 1],
			[2, 0, 1, 2],
			[1, 2, 2, 1],
			[0, 1, 1, 2],
			[1, 1, 1, 1],
		],
	},
	/** A large one and a small one, turning about one another. */
	pinwheel: {
		across: 5,
		rows: 1,
		shear: 2,
		rects: [
			[0, 0, 2, 2],
			[2, 0, 1, 1],
		],
	},
	/** Of many sizes, as old floors of stone have them. */
	mixed: {
		across: 6,
		rows: 6,
		shear: 0,
		rects: [
			[0, 0, 3, 2],
			[3, 0, 2, 2],
			[5, 0, 1, 1],
			[5, 1, 1, 2],
			[0, 2, 2, 2],
			[2, 2, 1, 1],
			[3, 2, 2, 3],
			[2, 3, 1, 3],
			[5, 3, 1, 3],
			[0, 4, 2, 2],
			[3, 5, 2, 1],
		],
	},
} as const satisfies Record<string, Laying>;
export type LayingName = keyof typeof layings;
