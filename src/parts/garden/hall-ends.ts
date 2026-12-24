import { add, type V } from "../vector";
import { tube, type Works } from "../works/shape";
import { joiner } from "./joiner";
import { boardIn, HALL_END, HIPPED, hall, OUT, ridgeEnd, topOf } from "./roofs";
import type { Place } from "./kinds";
import type { Thing } from "./models";

/**
 * The end of a hall that one comes to over a path: under the gable a skirt of tiles goes round from the one eaves to the
 * other, the gable is closed with lattice, and light comes in through windows with a pointed head.
 */

/** How high the skirt meets the end wall. */
const MEETS = hall.high + hall.rise * OUT;
const { eaves, past, ridge } = hall;
const low = 2 * ridge - eaves;
const ROWS = 0.27;

/** A row of round tiles from its foot up to its head. */
function row(out: Works, place: Place, foot: V, head: V, seed: number) {
	const [a, b] = [foot, head].map((p) => add(place(...p), [0, 0.02, 0])) as [
		V,
		V,
	];
	tube(
		out,
		[
			[a, 0.066],
			[b, 0.066],
		],
		{ stuff: "tile", shade: 1.05, seed: seed % 37, sides: 8 },
	);
}

/** The skirt on the hall's `side` (−1 or 1 along the veranda): its tiles, what bears them, and the hips at its corners. */
function skirtOf(out: Works, place: Place, side: number) {
	const { put } = joiner(out, place);
	const x = (off: number) => side * (HALL_END + off);
	const face = [
		[x(OUT), hall.high, eaves],
		[x(OUT), hall.high, low],
		[x(0), MEETS, low + OUT],
		[x(0), MEETS, eaves - OUT],
	] as const satisfies readonly V[];
	const tile = { stuff: "tile", shade: 0.8, seed: 3 } as const;
	const board = { stuff: "plank", shade: 0.62, seed: 4 } as const;
	const under = (all: readonly V[]) =>
		all.map(([r, h, a]): V => [r - side * 0.03, h - 0.085, a]);
	boardIn(out, place, face, [0, 1, 0], 0.07, {
		...tile,
		along: [side, -hall.rise, 0],
	});
	boardIn(out, place, under(face), [0, 1, 0], 0.05, {
		...board,
		along: [0, 0, 1],
	});
	// What the great roof's own slopes lack to the corners.
	for (const [edge, way] of [
		[eaves, 1],
		[low, -1],
	] as const) {
		const corner = [
			// (A hair lower and further in: where they meet neither lies in the other's face.)
			[x(past - 0.01), hall.high - 0.006, edge - way * 0.008],
			[x(OUT - 0.012), hall.high - 0.006, edge - way * 0.008],
			[x(past - 0.01), HIPPED.up - 0.006, edge - way * (OUT - past + 0.002)],
		] as const satisfies readonly V[];
		boardIn(out, place, corner, [0, 1, 0], 0.07, {
			...tile,
			along: [0, -hall.rise, way],
		});
		boardIn(out, place, under(corner), [0, 1, 0], 0.05, {
			...board,
			along: [1, 0, 0],
		});
		for (let off = past + 0.16, k = 0; off < OUT - 0.12; off += ROWS, k++)
			row(
				out,
				place,
				[x(off), hall.high - 0.01, edge + way * 0.03],
				[
					x(off),
					hall.high + hall.rise * (OUT - off) - 0.02,
					edge - way * (OUT - off),
				],
				k + 9,
			);
		// The hip over the seam: flat tiles, and round ones on them.
		const [foot, head]: [V, V] = [
			[x(OUT - 0.04), hall.high + 0.05, edge - way * 0.04],
			[x(-0.02), MEETS + 0.06, edge - way * (OUT + 0.02)],
		];
		for (const [up, tall, wide] of [
			[0.03, 0.1, 0.26],
			[0.1, 0.06, 0.2],
		] as const)
			put(
				[foot[0], foot[1] + up, foot[2]],
				[head[0], head[1] + up, head[2]],
				[tall, wide],
				{
					stuff: "tile",
					shade: 0.85,
					seed: 5,
				},
			);
		tube(
			out,
			[
				[place(foot[0], foot[1] + 0.17, foot[2]), 0.075],
				[place(head[0], head[1] + 0.17, head[2]), 0.075],
			],
			{ stuff: "tile", seed: 6, sides: 9 },
		);
		// The rafter under that, and the boards that close the eaves.
		put(
			[x(OUT - 0.08), hall.high - 0.2, edge - way * 0.08],
			[x(0), MEETS - 0.22, edge - way * OUT],
			[0.16, 0.14],
			{ stuff: "polished", shade: 0.9, seed: 8 },
		);
		put(
			[x(past - 0.1), hall.high - 0.12, edge - way * 0.05],
			[x(OUT - 0.02), hall.high - 0.12, edge - way * 0.05],
			[0.12, 0.05],
			{ stuff: "plank", shade: 0.6, seed: 30 },
		);
	}
	put(
		[x(OUT - 0.05), hall.high - 0.124, eaves - 0.02],
		[x(OUT - 0.05), hall.high - 0.124, low + 0.02],
		[0.12, 0.05],
		{
			stuff: "plank",
			shade: 0.6,
			seed: 30,
		},
	);
	const many = Math.floor((eaves - low - 0.3) / ROWS);
	const first = (eaves - low - many * ROWS) / 2;
	for (let k = 0; k <= many; k++) {
		const away = low + first + k * ROWS;
		const long = Math.min(OUT, eaves - away, away - low);
		if (long > 0.12)
			row(
				out,
				place,
				[x(OUT + 0.03), hall.high - 0.01, away],
				[x(OUT - long), hall.high + hall.rise * long - 0.01, away],
				k,
			);
		// (Every other row has a rafter under it.)
		if (k % 2 && long > 0.5)
			put(
				[x(OUT - 0.1), hall.high - 0.15, away],
				[x(OUT - long), hall.high + hall.rise * long - 0.21, away],
				[0.09, 0.07],
				{ stuff: "polished", shade: 0.95, seed: k % 40 },
			);
	}
}

/** Lattice before dark boards closes the gable over the skirt, and a board carved like a fish's tail hangs from its top. */
function gableOf(out: Works, place: Place, side: number) {
	const { put } = joiner(out, place);
	const x = (off: number) => side * (HALL_END + off);
	const foot = MEETS + 0.16;
	const half = (up: number) => (topOf(ridge) - 0.42 - up) / hall.rise;
	const facing: V = [side, 0, 0];
	boardIn(
		out,
		place,
		[
			[x(0.1), foot, ridge + half(foot)],
			[x(0.1), foot, ridge - half(foot)],
			[x(0.1), topOf(ridge) - 0.42, ridge],
		],
		facing,
		0.05,
		{ stuff: "plank", shade: 0.42, seed: 12, along: [0, 0, 1] },
	);
	const wood = { stuff: "polished", shade: 1.12, seed: 21 } as const;
	const BARS = 0.24;
	const each = Math.floor(half(foot) / BARS);
	for (let k = -each; k <= each; k++) {
		const top = topOf(ridge) - 0.46 - Math.abs(k) * BARS * hall.rise;
		if (top > foot + 0.1)
			put(
				[x(0.16), foot, ridge + k * BARS],
				[x(0.16), top, ridge + k * BARS],
				[0.05, 0.05],
				wood,
				[0, 0, 1],
			);
	}
	for (let up = foot + 0.34; half(up) > 0.4; up += 0.34)
		put(
			[x(0.15), up, ridge - half(up) + 0.05],
			[x(0.15), up, ridge + half(up) - 0.05],
			[0.045, 0.04],
			wood,
		);
	put(
		[x(0.17), foot, ridge - half(foot) - 0.1],
		[x(0.17), foot, ridge + half(foot) + 0.1],
		[0.22, 0.12],
		{
			...wood,
			shade: 0.9,
		},
	);
	// The pendant, at the verge.
	const top = topOf(ridge) - 0.3;
	const [at, thick] = [x(past - 0.01), 0.05];
	const carved = {
		stuff: "plank",
		shade: 0.86,
		seed: 19,
		along: [0, 1, 0] as V,
	} as const;
	for (const [lobe, shape] of [
		[
			[0.2, -0.1],
			[-0.2, -0.1],
			[-0.25, -0.5],
			[-0.1, -0.86],
			[0.1, -0.86],
			[0.25, -0.5],
		],
		[
			[0.22, -0.28],
			[0.24, -0.58],
			[0.46, -0.66],
			[0.53, -0.47],
			[0.42, -0.34],
		],
		[
			[-0.22, -0.28],
			[-0.24, -0.58],
			[-0.46, -0.66],
			[-0.53, -0.47],
			[-0.42, -0.34],
		],
	].entries())
		boardIn(
			out,
			place,
			shape.map(([aside, up], k): V => [
				at + side * 0.0005 * (k % 2) - side * 0.004 * lobe,
				top + up!,
				ridge + aside!,
			]),
			facing,
			thick,
			carved,
		);
	tube(
		out,
		[
			[place(at - side * 0.02, top - 0.42, ridge), 0.085],
			[place(at + side * 0.045, top - 0.42, ridge), 0.06],
		],
		{ stuff: "polished", shade: 0.9, seed: 4, sides: 6 },
	);
}

/** Half a window's outline from its sill to its point: aside and up. */
const bell = [
	[0.52, 0],
	[0.47, 0.42],
	[0.45, 0.78],
	[0.36, 1.03],
	[0.18, 1.2],
	[0, 1.38],
] as const;
/** The paper's, which has no hollows: what it is wider is hidden behind the frame. */
const pane = [
	[0.52, 0],
	[0.47, 0.78],
	[0.36, 1.03],
	[0.185, 1.21],
	[0, 1.38],
] as const;
type Half = readonly (readonly [aside: number, up: number])[];
const whole = (half: Half): Half => [
	...half,
	...half
		.slice(0, -1)
		.reverse()
		.map(([a, h]) => [-a, h] as const),
];
/** A window with a pointed head in the end wall, paper behind its bars. `away`: its middle. */
function windowOf(out: Works, place: Place, side: number, away: number) {
	const { put } = joiner(out, place);
	const x = (off: number) => side * (HALL_END + off);
	const SILL = 1.3;
	const outline = whole(bell);
	boardIn(
		out,
		place,
		whole(pane).map(([a, h]): V => [x(0.092), SILL + h, away + a]),
		[side, 0, 0],
		0.02,
		{ stuff: "paper", shade: 0.92, seed: 2, along: [0, 0, 1] },
	);
	const frame = { stuff: "polished", shade: 0.72, seed: 11 } as const;
	outline.forEach(([a, h], k) => {
		const [b, g] = outline[(k + 1) % outline.length]!;
		put(
			[x(0.1), SILL + h, away + a],
			[x(0.1), SILL + g, away + b],
			[0.085 - 0.003 * (k % 3), 0.1 - 0.004 * (k % 4)],
			frame,
			[side, 0, 0],
		);
	});
	put(
		[x(0.12), SILL - 0.06, away - 0.66],
		[x(0.12), SILL - 0.06, away + 0.66],
		[0.07, 0.17],
		frame,
	);
}

/** All of that, on the hall's `side`. */
export function hippedEnd(out: Works, place: Place, side: number) {
	skirtOf(out, place, side);
	gableOf(out, place, side);
	for (const away of [-6.65, -9.03]) windowOf(out, place, side, away);
	// A broad stone before the way in, a finger lower than the floor: no moss beside it is as high.
	joiner(out, place).put(
		[side * (HALL_END + 0.5), 0.75, -2.86],
		[side * (HALL_END + 0.5), 0.75, -0.14],
		[0.2, 0.74],
		{ stuff: "dressed", shade: 1.04, seed: 5 },
	);
}
/** The tiles that close the hips, over the corners. */
export const hipEnds = (place: Place, side: number): Thing[] =>
	(
		[
			[eaves, 1],
			[low, -1],
		] as const
	).map(([edge, way]) =>
		ridgeEnd(
			place,
			[side * (HALL_END + OUT - 0.2), hall.high + 0.06, edge - way * 0.2],
			[side, 0, way],
			[0.5, 0.42, 0.14],
			11,
		),
	);
