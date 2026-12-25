/**
 * Locks laid out by hand, as they are seen from the front: each is a stroke through a few places, and
 * a head of hair is a drawing of strokes over a smooth mass, or of strokes that ./hair-sheets.ts sews
 * together.
 */
import type { Hairdo } from "./hair";
import { through } from "./hair-flow";
import { add, cross, dot, type P, type Skull, sub, unit } from "./hair-head";
import { outward, type Solids } from "./hair-mesh";

/**
 * A place, counted in half the width of a face at the eyes from the point between the eyes: across,
 * up, and off the skin. A fourth number is for hair that stands or hangs free of the head: how far
 * before the skull's middle it is, instead of how far off the skin.
 */
export type Place = [x: number, y: number, off: number, deep?: number];
export interface Stroke {
	way: Place[];
	wide: number;
	thick?: number;
	/** On one side only: that of the parting, or the other. */
	only?: "near" | "far";
	/** It falls lower with a longer fringe, and by how much of the hair's own length. */
	fringe?: number;
	long?: number;
	/** The higher, the longer it stays wide. */
	full?: number;
	root?: number;
	line?: number;
	/** Swelling and thinning, as a braid does. */
	knots?: number;
}

const strokes = {
	/** Drawn back to a knot from a parting, with a few thin strands that came loose beside the face. */
	loose: [
		{
			way: [
				[0.02, 1.42, 0.05],
				[0.2, 1.5, 0.18],
				[0.56, 1.14, 0.22],
				[0.88, 0.7, 0.2],
				[1.1, 0.3, 0.16],
				[1.14, 0.02, 0, -0.2],
			],
			wide: 0.46,
			full: 4,
		},
		{
			way: [
				[0.02, 1.5, 0.06],
				[0.42, 1.62, 0.22],
				[0.94, 1.14, 0.26],
				[1.24, 0.56, 0, -0.1],
				[1.2, 0.06, 0, -0.4],
			],
			wide: 0.56,
			full: 4,
		},
		{
			way: [
				[0.86, 0.8, 0.16],
				[1.16, 0.42, 0, 0.3],
				[1.27, 0.02, 0, 0.36],
				[1.2, -0.34, 0, 0.4],
				[1.24, -0.66, 0, 0.36],
				[1.34, -0.82, 0, 0.3],
			],
			wide: 0.036,
			thick: 0.06,
			long: 0.6,
		},
		{
			way: [
				[0.96, 0.8, 0.2],
				[1.36, 0.4, 0, 0.12],
				[1.5, 0.02, 0, 0.14],
				[1.4, -0.24, 0, 0.16],
				[1.54, -0.44, 0, 0.14],
			],
			wide: 0.03,
			thick: 0.05,
			long: 0.6,
		},
		{
			way: [
				[0.05, 1.36, 0.12],
				[0.26, 1.24, 0.22],
				[0.46, 0.98, 0.22],
				[0.5, 0.74, 0.2],
			],
			wide: 0.05,
			thick: 0.06,
			only: "far",
			fringe: 1,
		},
	],
	/** All drawn up: only a hair or two at the temples has slipped out. */
	wisps: [
		{
			way: [
				[0.9, 0.72, 0.06],
				[1.06, 0.42, 0.1],
				[1.1, 0.1, 0, 0.36],
				[1.04, -0.1, 0, 0.4],
			],
			wide: 0.034,
			thick: 0.05,
			long: 0.6,
		},
		{
			way: [
				[0.06, 1.42, 0.04],
				[0.24, 1.36, 0.12],
				[0.42, 1.12, 0.14],
			],
			wide: 0.036,
			thick: 0.05,
			fringe: 1,
		},
	],
	/** Long loose curls that hang from the parting in turns, wide of the face. */
	longCurls: [
		{
			way: [
				[0, 1.42, 0.06],
				[0.2, 1.66, 0.34],
				[0.55, 1.36, 0.38],
				[0.6, 0.98, 0.32],
				[0.84, 0.68, 0.3],
				[0.88, 0.36, 0.26],
				[1.08, 0.06, 0, 0.8],
				[1.02, -0.22, 0, 0.8],
			],
			wide: 0.44,
			full: 3,
			fringe: 0.6,
		},
		{
			way: [
				[0.02, 1.52, 0.08],
				[0.5, 1.8, 0.42],
				[1.02, 1.4, 0.48],
				[1.1, 1.0, 0, 0.6],
				[1.36, 0.66, 0, 0.6],
				[1.3, 0.28, 0, 0.6],
				[1.5, -0.1, 0, 0.55],
				[1.36, -0.42, 0, 0.55],
				[1.5, -0.66, 0, 0.5],
			],
			wide: 0.5,
			full: 3,
			long: 0.5,
		},
		{
			way: [
				[1.4, 0.8, 0, 0.1],
				[1.7, 0.3, 0, 0.1],
				[1.64, -0.1, 0, 0.1],
				[1.86, -0.5, 0, 0.1],
				[1.76, -0.86, 0, 0.1],
				[1.96, -1.02, 0, 0.1],
			],
			wide: 0.5,
			full: 3,
			long: 0.7,
		},
		{
			way: [
				[1.2, 0.4, 0, 0.3],
				[1.46, -0.2, 0, 0.3],
				[1.38, -0.6, 0, 0.34],
				[1.58, -0.96, 0, 0.34],
				[1.44, -1.28, 0, 0.34],
				[1.58, -1.46, 0, 0.34],
			],
			wide: 0.48,
			full: 3,
			long: 1,
		},
		{
			way: [
				[0.08, 1.46, 0.2],
				[0.3, 1.26, 0.32],
				[0.26, 0.96, 0.3],
				[0.4, 0.72, 0.26],
				[0.34, 0.54, 0.26],
			],
			wide: 0.13,
			only: "far",
			fringe: 1,
		},
	],
	/** Short twisted locks falling every way from the crown, over the brow and out at the sides. */
	twists: [
		{
			way: [
				[0.02, 1.45, 0.08],
				[0.1, 1.76, 0.32],
				[0.28, 1.36, 0.32],
				[0.36, 0.86, 0.24],
			],
			wide: 0.19,
			full: 4,
			root: 0.7,
			thick: 0.17,
			line: 0.8,
			fringe: 0.6,
		},
		{
			way: [
				[0.04, 1.5, 0.1],
				[0.24, 1.82, 0.36],
				[0.52, 1.42, 0.38],
				[0.62, 0.9, 0.28],
			],
			wide: 0.2,
			full: 4,
			root: 0.7,
			thick: 0.17,
			line: 0.8,
			fringe: 0.6,
		},
		{
			way: [
				[0.06, 1.5, 0.1],
				[0.36, 1.88, 0.4],
				[0.78, 1.48, 0.42],
				[0.9, 0.86, 0.32],
			],
			wide: 0.2,
			full: 4,
			root: 0.7,
			thick: 0.17,
			line: 0.8,
			fringe: 0.4,
		},
		{
			way: [
				[0.08, 1.55, 0.1],
				[0.52, 1.92, 0.42],
				[1.0, 1.52, 0, 0.7],
				[1.16, 0.92, 0, 0.64],
			],
			wide: 0.2,
			full: 4,
			root: 0.7,
			thick: 0.17,
			line: 0.8,
			long: 0.4,
		},
		{
			way: [
				[0.2, 1.6, 0.2],
				[0.82, 1.86, 0, 0.3],
				[1.3, 1.4, 0, 0.3],
				[1.42, 0.86, 0, 0.3],
			],
			wide: 0.2,
			full: 4,
			root: 0.7,
			thick: 0.17,
			line: 0.8,
			long: 0.4,
		},
		{
			way: [
				[0.4, 1.6, 0.2],
				[1.0, 1.6, 0, 0.1],
				[1.5, 1.16, 0, 0.1],
				[1.66, 0.7, 0, 0.1],
			],
			wide: 0.2,
			full: 4,
			root: 0.7,
			thick: 0.17,
			line: 0.8,
			long: 0.4,
		},
		{
			way: [
				[0.7, 1.4, 0.3],
				[1.2, 1.04, 0, 0.2],
				[1.46, 0.56, 0, 0.2],
				[1.46, 0.16, 0, 0.2],
			],
			wide: 0.2,
			full: 4,
			root: 0.7,
			thick: 0.17,
			line: 0.8,
			long: 0.6,
		},
		{
			way: [
				[0.9, 1.0, 0.22],
				[1.18, 0.6, 0, 0.1],
				[1.26, 0.2, 0, 0.1],
				[1.22, -0.14, 0, 0.1],
			],
			wide: 0.19,
			full: 4,
			root: 0.7,
			thick: 0.17,
			line: 0.8,
			long: 0.8,
		},
		{
			way: [
				[0.0, 1.6, 0.2],
				[0.08, 1.98, 0.44],
				[0.3, 2.08, 0, 0.3],
				[0.56, 1.98, 0, 0.5],
			],
			wide: 0.19,
			full: 4,
			root: 0.7,
			thick: 0.17,
			line: 0.8,
		},
		{
			way: [
				[0.3, 1.7, 0.2],
				[0.6, 2.0, 0, 0],
				[0.98, 1.96, 0, 0],
				[1.24, 1.72, 0, 0.1],
			],
			wide: 0.2,
			full: 4,
			root: 0.7,
			thick: 0.17,
			line: 0.8,
		},
		{
			way: [
				[0.8, 1.6, 0.2],
				[1.28, 1.6, 0, -0.1],
				[1.62, 1.32, 0, -0.1],
				[1.8, 1.02, 0, -0.1],
			],
			wide: 0.2,
			full: 4,
			root: 0.7,
			thick: 0.17,
			line: 0.8,
		},
		{
			way: [
				[1.1, 1.0, 0, -0.2],
				[1.46, 0.8, 0, -0.2],
				[1.68, 0.4, 0, -0.2],
				[1.7, 0.1, 0, -0.2],
			],
			wide: 0.2,
			full: 4,
			root: 0.7,
			thick: 0.17,
			line: 0.8,
			long: 0.6,
		},
	],
	/** Twisted locks from a parting, thrown out over the ears and falling to the jaw. */
	locs: [
		{
			way: [
				[0.02, 1.45, 0.08],
				[0.1, 1.74, 0.3],
				[0.34, 1.34, 0.3],
				[0.5, 0.8, 0.24],
				[0.58, 0.36, 0.2],
			],
			wide: 0.14,
			full: 2.2,
			root: 0.7,
			thick: 0.13,
			line: 0.8,
			fringe: 0.6,
		},
		{
			way: [
				[0.03, 1.48, 0.08],
				[0.22, 1.78, 0.34],
				[0.62, 1.38, 0.36],
				[0.84, 0.8, 0.3],
				[0.96, 0.2, 0.24],
			],
			wide: 0.14,
			full: 2.2,
			root: 0.7,
			thick: 0.13,
			line: 0.8,
			fringe: 0.3,
			long: 0.4,
		},
		{
			way: [
				[0.04, 1.5, 0.1],
				[0.34, 1.84, 0.38],
				[0.86, 1.44, 0.42],
				[1.12, 0.7, 0, 0.66],
				[1.24, -0.1, 0, 0.6],
				[1.26, -0.5, 0, 0.6],
			],
			wide: 0.14,
			full: 2.2,
			root: 0.7,
			thick: 0.13,
			line: 0.8,
			long: 0.6,
		},
		{
			way: [
				[0.06, 1.55, 0.1],
				[0.48, 1.88, 0.4],
				[1.06, 1.5, 0, 0.5],
				[1.36, 0.7, 0, 0.44],
				[1.5, -0.2, 0, 0.4],
				[1.54, -0.8, 0, 0.4],
			],
			wide: 0.14,
			full: 2.2,
			root: 0.7,
			thick: 0.13,
			line: 0.8,
			long: 0.8,
		},
		{
			way: [
				[0.2, 1.6, 0.2],
				[0.8, 1.84, 0, 0.3],
				[1.32, 1.36, 0, 0.2],
				[1.6, 0.5, 0, 0.2],
				[1.74, -0.4, 0, 0.2],
				[1.78, -0.96, 0, 0.2],
			],
			wide: 0.14,
			full: 2.2,
			root: 0.7,
			thick: 0.13,
			line: 0.8,
			long: 1,
		},
		{
			way: [
				[0.3, 1.66, 0.2],
				[0.9, 1.8, 0, 0.1],
				[1.46, 1.28, 0, 0.1],
				[1.8, 0.5, 0, 0.05],
				[1.98, -0.2, 0, 0.05],
				[2.02, -0.6, 0, 0.05],
			],
			wide: 0.14,
			full: 2.2,
			root: 0.7,
			thick: 0.13,
			line: 0.8,
			long: 0.8,
		},
		{
			way: [
				[0.5, 1.6, 0.2],
				[1.1, 1.62, 0, -0.1],
				[1.6, 1.1, 0, -0.1],
				[1.94, 0.5, 0, -0.1],
				[2.1, 0.06, 0, -0.1],
			],
			wide: 0.14,
			full: 2.2,
			root: 0.7,
			thick: 0.13,
			line: 0.8,
			long: 0.4,
		},
		{
			way: [
				[1.0, 0.9, 0, 0.2],
				[1.3, 0.2, 0, 0.14],
				[1.38, -0.6, 0, 0.1],
				[1.4, -1.16, 0, 0.1],
			],
			wide: 0.14,
			full: 2.2,
			root: 0.7,
			thick: 0.13,
			line: 0.8,
			long: 1,
		},
		{
			way: [
				[1.1, 0.8, 0, -0.1],
				[1.46, 0.0, 0, -0.1],
				[1.6, -0.8, 0, -0.1],
				[1.62, -1.3, 0, -0.1],
			],
			wide: 0.14,
			full: 2.2,
			root: 0.7,
			thick: 0.13,
			line: 0.8,
			long: 1,
		},
		{
			way: [
				[1.0, 0.6, 0, -0.3],
				[1.14, -0.2, 0, -0.3],
				[1.16, -0.9, 0, -0.2],
				[1.14, -1.4, 0, -0.1],
			],
			wide: 0.14,
			full: 2.2,
			root: 0.7,
			thick: 0.13,
			line: 0.8,
			long: 1,
		},
		{
			way: [
				[1.1, 1.0, 0, -0.3],
				[1.6, 0.5, 0, -0.3],
				[1.84, -0.3, 0, -0.3],
				[1.88, -0.9, 0, -0.3],
			],
			wide: 0.14,
			full: 2.2,
			root: 0.7,
			thick: 0.13,
			line: 0.8,
			long: 1,
		},
		{
			way: [
				[0, 1.6, 0.2],
				[0.06, 1.94, 0.42],
				[0.34, 1.98, 0.44],
				[0.66, 1.7, 0.42],
				[0.86, 1.36, 0.42],
			],
			wide: 0.14,
			full: 2.2,
			root: 0.7,
			thick: 0.13,
			line: 0.8,
		},
	],
	/** A strand or two that no band holds, over the brow and before an ear. */
	pulled: [
		{
			way: [
				[0.04, 1.2, 0.06],
				[0.2, 1.24, 0.16],
				[0.42, 1.0, 0.2],
				[0.5, 0.7, 0.2],
				[0.62, 0.5, 0.2],
			],
			wide: 0.11,
			only: "far",
			fringe: 1,
		},
		{
			way: [
				[0.16, 1.18, 0.06],
				[0.3, 1.16, 0.14],
				[0.56, 0.92, 0.18],
				[0.72, 0.62, 0.19],
			],
			wide: 0.09,
			only: "far",
			fringe: 1,
		},
		{
			way: [
				[0.8, 0.8, 0.06],
				[0.98, 0.5, 0.16],
				[1.08, 0.1, 0.18],
				[1.02, -0.24, 0.16],
				[1.06, -0.42, 0, 0.86],
			],
			wide: 0.1,
			long: 0.4,
		},
	],
	/** Thin braids side by side, from a parting over the temples and down before the shoulders. */
	ropes: [
		{
			way: [
				[0.0, 1.3, 0.05],
				[0.1, 1.4, 0.14],
				[0.42, 1.16, 0.18],
				[0.78, 0.64, 0.2],
				[1.02, 0.0, 0, 0.5],
				[1.12, -0.8, 0, 0.5],
				[1.2, -1.9, 0, 0.46],
			],
			wide: 0.15,
			knots: 0.25,
			thick: 0.13,
			full: 6,
			root: 0.7,
			line: 0.85,
			long: 1,
		},
		{
			way: [
				[0.0, 1.33, 0.05],
				[0.15000000000000002, 1.44, 0.14],
				[0.51, 1.24, 0.18],
				[0.86, 0.74, 0.2],
				[1.08, 0.0, 0, 0.38],
				[1.2100000000000002, -0.8, 0, 0.38],
				[1.3199999999999998, -2.02, 0, 0.34],
			],
			wide: 0.15,
			knots: 0.25,
			thick: 0.13,
			full: 6,
			root: 0.7,
			line: 0.85,
			long: 1,
		},
		{
			way: [
				[0.0, 1.36, 0.05],
				[0.2, 1.48, 0.14],
				[0.6, 1.3199999999999998, 0.18],
				[0.9400000000000001, 0.8400000000000001, 0.2],
				[1.1400000000000001, 0.0, 0, 0.26],
				[1.3, -0.8, 0, 0.26],
				[1.44, -1.9, 0, 0.22000000000000003],
			],
			wide: 0.15,
			knots: 0.25,
			thick: 0.13,
			full: 6,
			root: 0.7,
			line: 0.85,
			long: 1,
		},
		{
			way: [
				[0.0, 1.3900000000000001, 0.05],
				[0.25, 1.52, 0.14],
				[0.69, 1.4, 0.18],
				[1.02, 0.9400000000000001, 0.2],
				[1.2, 0.0, 0, 0.14],
				[1.3900000000000001, -0.8, 0, 0.14],
				[1.56, -2.02, 0, 0.10000000000000003],
			],
			wide: 0.15,
			knots: 0.25,
			thick: 0.13,
			full: 6,
			root: 0.7,
			line: 0.85,
			long: 1,
		},
		{
			way: [
				[0.0, 1.42, 0.05],
				[0.30000000000000004, 1.5599999999999998, 0.14],
				[0.78, 1.48, 0.18],
				[1.1, 1.04, 0.2],
				[1.26, 0.0, 0, 0.020000000000000018],
				[1.48, -0.8, 0, 0.020000000000000018],
				[1.68, -1.9, 0, -0.019999999999999962],
			],
			wide: 0.15,
			knots: 0.25,
			thick: 0.13,
			full: 6,
			root: 0.7,
			line: 0.85,
			long: 1,
		},
		{
			way: [
				[0.0, 1.45, 0.05],
				[0.35, 1.5999999999999999, 0.14],
				[0.8699999999999999, 1.56, 0.18],
				[1.1800000000000002, 1.1400000000000001, 0.2],
				[1.32, 0.0, 0, -0.09999999999999998],
				[1.57, -0.8, 0, -0.09999999999999998],
				[1.7999999999999998, -2.02, 0, -0.13999999999999996],
			],
			wide: 0.15,
			knots: 0.25,
			thick: 0.13,
			full: 6,
			root: 0.7,
			line: 0.85,
			long: 1,
		},
		{
			way: [
				[0.0, 1.48, 0.05],
				[0.4, 1.64, 0.14],
				[0.96, 1.64, 0.18],
				[1.26, 1.2400000000000002, 0.2],
				[1.38, 0.0, 0, -0.21999999999999997],
				[1.6600000000000001, -0.8, 0, -0.21999999999999997],
				[1.92, -1.9, 0, -0.25999999999999995],
			],
			wide: 0.15,
			knots: 0.25,
			thick: 0.13,
			full: 6,
			root: 0.7,
			line: 0.85,
			long: 1,
		},
	],
} satisfies Record<string, Stroke[]>;
export type Drawing = keyof typeof strokes;

/**
 * What makes a lock of many hairs: beside its point it parts into thinner ones, each going its own way,
 * and now and then a few hairs leave it altogether.
 */
export function frayed(
	solids: Solids,
	skull: Skull,
	path: P[],
	/** The breadth of the lock, in metres. */
	wide: number,
	strip: number,
	next: () => number,
) {
	const last = path.length - 1;
	const aside = (j: number) => {
		const along = sub(path[Math.min(last, j + 1)]!, path[Math.max(0, j - 1)]!);
		return unit(cross(outward(skull, path[j]!), unit(along)));
	};
	const end = unit(sub(path[last]!, path[last - 2]!));
	// Where a lock curls in on itself its hairs keep together: side by side they would look like a fist.
	let turned = 0;
	for (let j = last >> 1; j + 1 < last; j++) {
		const [a, b] = [0, 1].map((k) => unit(sub(path[j + k + 1]!, path[j + k]!)));
		turned += Math.acos(Math.min(1, Math.max(-1, dot(a!, b!))));
	}
	const loose = Math.min(1, 1.7 - turned * 0.75);
	if (loose < 0.5) return;
	const strand = (
		from: number,
		way: number,
		[near, far, on]: [number, number, number],
		breadth: number,
	) => {
		const start = Math.max(1, Math.round(last * from));
		solids.lock(
			path.slice(start).map((p, j, all) => {
				const t = j / (all.length - 1);
				const off = way * wide * (near + (far - near) * loose * t * t);
				return add(
					add(p, aside(start + j), off),
					end,
					wide * on * loose * t * t,
				);
			}),
			{
				wide: breadth / skull.big,
				thick: (breadth * 0.5) / skull.big,
				root: 0.6,
				full: 1.7,
				strip,
				line: 0.7,
				slim: true,
			},
		);
	};
	for (const way of [-1, 1])
		strand(
			0.42 + 0.12 * next(),
			way,
			[0.22, 0.4 + 0.3 * next(), 0.05 + 0.35 * next()],
			wide * (0.24 + 0.1 * next()),
		);
	if (next() < 0.45 * loose)
		strand(
			0.35 + 0.2 * next(),
			next() < 0.5 ? 1 : -1,
			[0.3, 1 + 0.6 * next(), 0.2 + 0.3 * next()],
			0.0042,
		);
}

/** Lays the places of a stroke on a head, `s` being its side; nothing where a hat hides it. */
export function placer(
	skull: Skull,
	how: Hairdo,
	/** Brings a place out of the mass. */
	over: (p: P) => P,
	/** They begin close to the skin, as hair does beside a parting. */
	flatRoots = false,
) {
	const one = 0.8 * skull.ear.x;
	const shift = how.part * 0.34;
	const full = 1 + 0.3 * how.full;
	const off = (p: P) => unit(sub(p, skull.c));
	return (it: Stroke, s: number, own: number): P[] | undefined => {
		const last = it.way.length - 1;
		const places = it.way.map(([x, y, off, deep], k): P => {
			const out = k || !flatRoots ? over : (p: P) => p;
			const t = k / last;
			const lower =
				how.long * 0.4 * (it.long ?? 0.1) * t * t +
				how.fringe * 0.34 * (it.fringe ?? 0) * t * t;
			const across =
				(s * (x + own * t) + shift * Math.max(0, 1 - 1.4 * t)) * one;
			const up = skull.eye + (y - lower + own * t) * one;
			if (deep === undefined)
				return out(skull.front(across, up, (off * full * one) / skull.big));
			const free: P = [
				across * (1 + 0.1 * how.full),
				up,
				skull.c[2] + deep * one,
			];
			return skull.clear(out(free), deep > -0.1, 0.012);
		});
		// Only what comes out from under a hat is seen of it.
		const under = places.findLastIndex((p) => skull.hidden?.(off(p)));
		if (under < 0) return places;
		// What would end over the brow is tucked away under the hat with the rest.
		if (last - under < 2 || places[last]![1] > skull.brow - 0.012)
			return undefined;
		return [skull.at(off(places[under]!), 0.002), ...places.slice(under + 1)];
	};
}

export function drawn(
	solids: Solids,
	skull: Skull,
	how: Hairdo,
	name: Drawing,
	next: () => number,
	/** Brings a place out of the mass. */
	over: (p: P) => P = (p) => p,
) {
	const one = 0.8 * skull.ear.x;
	const near = how.part < 0 ? -1 : 1;
	const place = placer(skull, how, over);
	let strip = 0;
	for (const it of strokes[name] as Stroke[])
		for (const s of [near, -near]) {
			if (it.only && (it.only === "near") !== (s === near)) continue;
			const places = place(it, s, (next() - 0.5) * 0.07);
			if (!places) continue;
			const path = through(skull, places, 6 + 3 * (it.way.length - 1));
			if (it.wide > 0.24 && !it.knots)
				frayed(solids, skull, path, it.wide * one, strip, next);
			solids.lock(path, {
				wide: (it.wide * one * (1 + 0.15 * how.full)) / skull.big,
				thick: ((it.thick ?? 0.16) * one) / skull.big,
				root: it.root ?? 0.45,
				full: it.full ?? 2.2,
				strip: strip++,
				line: it.line ?? 0.6,
				...(it.knots ? { knots: it.knots } : {}),
			});
		}
}
