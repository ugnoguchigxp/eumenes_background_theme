/** Haircuts that are one sheet of locks from the parting to their ends: ./hair-loft.ts sews them. */
import type { Hairdo } from "./hair";
import { type Place, placer, type Stroke } from "./hair-drawn";
import { evened, swirled, through, turned } from "./hair-flow";
import {
	add,
	cross,
	dirOf,
	dot,
	downOf,
	mix,
	type P,
	type Skull,
	smooth,
	sub,
	unit,
} from "./hair-head";
import { type Lock, loft } from "./hair-loft";
import { outward, type Solids } from "./hair-mesh";

interface Sheet {
	/** One side's locks, from the middle of the face to behind the ear: `ends` is where one begins to end. */
	side?: (Stroke &
		Partial<Pick<Lock, "ends" | "free" | "blunt">> & {
			/** From its last place it falls to where the cut ends. */
			hangs?: boolean;
		})[];
	/** How far the two in front lie side by side before the forehead opens between them. */
	open?: number;
	/** How many more go the way the cut's hair runs, and between which angles; from 0 they go all round. */
	back?: {
		many: number;
		from: number;
		wide: number;
		ends: number;
		/** By chance so many millimetres longer or shorter, and so many degrees aside. */
		rough?: [number, number];
		/** In front they fall so many degrees toward the side away from the parting. */
		lean?: number;
	};
	/** Or they are drawn back from the hairline. */
	combed?: Combed;
	/** Thin locks over the sheet. */
	loose?: Stroke[];
	/**
	 * Each lock ends in so many thinner ones, `long` beyond it, that `curl` so many degrees away from the
	 * head; `wide` is how broad one is beside the lock. With `layers` some leave it higher up as well.
	 */
	tips?: {
		many: number;
		long: number;
		curl: number;
		wide: number;
		layers?: boolean;
	};
	/** With a lock close to the skin of either temple, where those over it part and one looks between them. */
	temples?: boolean;
	/** Places along a lock. */
	rows?: number;
	/** See `Lock`. */
	blunt?: number;
}
interface Combed {
	/** How many lie side by side, and how far round to either side the outermost begin. */
	many: number;
	span: number;
	/** Where they end behind: down from the top, and how far they still are apart, 1 being as at the brow. */
	to: [down: number, apart: number];
	/** Millimetres off the skin: soon after the brow, over the top, at the end; at the sides less. */
	rise: [number, number, number];
	/** Degrees the whole is turned toward the side away from the parting. */
	lean: number;
	ends: number;
	/** How unlike each other they are in height and breadth, 0 to 1: alike they are a shell. */
	uneven?: number;
}
const sheets = {
	bangs: {
		rows: 32,
		blunt: 1.35,
		open: 0.72,
		side: [
			{
				way: [
					[0, 1.62, 0.16],
					[0, 1.4, 0.32],
					[-0.01, 0.92, 0.3],
					[-0.07, 0.22, 0.2],
				],
				wide: 0.3,
				only: "near",
				fringe: 0.4,
				ends: 0.7,
				free: 0.78,
			},
			{
				way: [
					[0.06, 1.62, 0.16],
					[0.24, 1.4, 0.34],
					[0.3, 0.92, 0.3],
					[0.25, 0.1, 0.2],
				],
				wide: 0.4,
				fringe: 0.4,
				ends: 0.74,
				free: 0.62,
			},
			{
				way: [
					[0.1, 1.62, 0.16],
					[0.5, 1.36, 0.36],
					[0.66, 0.86, 0.32],
					[0.74, 0.02, 0.22],
				],
				wide: 0.46,
				fringe: 0.4,
				ends: 0.76,
				free: 0.74,
			},
			{
				way: [
					[0.12, 1.64, 0.16],
					[0.72, 1.32, 0.38],
					[0.96, 0.84, 0.34],
					[1.06, 0.3, 0.26],
					[1.06, -0.12, 0.16],
				],
				wide: 0.5,
				fringe: 0.2,
				ends: 0.6,
				free: 0.5,
			},
			{
				way: [
					[0.12, 1.66, 0.14],
					[0.92, 1.34, 0.4],
					[1.12, 0.72, 0, 0.56],
					[1.2, 0, 0, 0.5],
					[1.36, -0.7, 0, 0.44],
					[1.4, -1, 0, 0.46],
					[1.14, -1.3, 0, 0.52],
				],
				wide: 0.56,
				long: 0.9,
				ends: 0.86,
				free: 0.82,
				blunt: 2.4,
			},
			{
				way: [
					[0.1, 1.68, 0.12],
					[0.98, 1.46, 0.4],
					[1.28, 0.72, 0, 0],
					[1.44, -0.1, 0, -0.08],
					[1.6, -0.74, 0, -0.08],
					[1.62, -1.02, 0, 0.02],
					[1.32, -1.36, 0, 0.12],
				],
				wide: 0.62,
				long: 1,
				ends: 0.88,
				free: 0.9,
				blunt: 2.6,
			},
			{
				way: [
					[0.08, 1.7, 0.1],
					[0.84, 1.56, 0, -0.3],
					[1.24, 0.84, 0, -0.48],
					[1.4, -0.08, 0, -0.56],
					[1.52, -0.74, 0, -0.56],
					[1.52, -1.02, 0, -0.48],
					[1.24, -1.4, 0, -0.34],
				],
				wide: 0.72,
				long: 1,
				ends: 0.89,
				free: 0.86,
				blunt: 2.6,
			},
		],
		back: { many: 7, from: 126, wide: 0.72, ends: 0.88, rough: [3, 2] },
	},
	/** Smooth, widest beside the mouth, and turned in under itself all round. */
	bob: {
		open: 0.12,
		blunt: 3.2,
		rows: 34,
		side: [
			{
				way: [
					[0.03, 1.5, 0.08],
					[0.3, 1.62, 0.3],
					[0.72, 1.2, 0.34],
					[1.0, 0.6, 0.32],
					[1.26, 0, 0, 0.48],
					[1.5, -0.6, 0, 0.42],
					[1.48, -1.02, 0, 0.42],
					[1.24, -1.28, 0, 0.44],
				],
				wide: 0.64,
				fringe: 0.3,
				long: 0.8,
				ends: 0.86,
			},
			{
				way: [
					[0.03, 1.58, 0.1],
					[0.6, 1.7, 0.34],
					[1.16, 1.14, 0.42],
					[1.52, 0.36, 0, 0.14],
					[1.8, -0.36, 0, 0.08],
					[1.84, -0.92, 0, 0.08],
					[1.6, -1.32, 0, 0.12],
					[1.36, -1.42, 0, 0.16],
				],
				wide: 0.76,
				long: 0.9,
				ends: 0.88,
			},
			{
				way: [
					[0.04, 1.64, 0.1],
					[0.76, 1.68, 0, 0.1],
					[1.38, 1, 0, -0.26],
					[1.72, 0.1, 0, -0.36],
					[1.88, -0.5, 0, -0.36],
					[1.84, -0.9, 0, -0.32],
					[1.6, -1.2, 0, -0.24],
					[1.36, -1.26, 0, -0.18],
				],
				wide: 0.84,
				long: 1,
				ends: 0.88,
			},
		],
		back: { many: 6, from: 118, wide: 0.9, ends: 0.9 },
	},
	waves: {
		temples: true,
		rows: 48,
		blunt: 1.2,
		open: 0.24,
		tips: { many: 2, long: 0.26, curl: 60, wide: 0.42, layers: true },
		side: [
			{
				way: [
					[0, 1.58, 0.1],
					[0.1, 1.74, 0.34],
					[0.3, 1.48, 0.46],
					[0.42, 1.14, 0.36],
					[0.58, 0.82, 0.28],
					[0.8, 0.6, 0.3],
					[0.96, 0.4, 0.26],
				],
				wide: 0.36,
				fringe: 1,
				long: 0.2,
				ends: 0.7,
				free: 0.6,
			},
			{
				way: [
					[0.04, 1.66, 0.14],
					[0.44, 1.84, 0.46],
					[0.88, 1.5, 0.5],
					[1.06, 1.08, 0.44],
					[1.24, 0.82, 0, 0.42],
					[1.42, 0.7, 0, 0.4],
				],
				wide: 0.46,
				long: 0.2,
				ends: 0.74,
				free: 0.68,
			},
			{
				way: [
					[0.05, 1.68, 0.1],
					[0.72, 1.82, 0, 0.26],
					[1.24, 1.3, 0, 0.12],
					[1.36, 0.82, 0, 0.06],
					[1.36, 0.46, 0, 0.04],
					[1.52, 0.24, 0, 0.06],
				],
				wide: 0.48,
				long: 0.35,
				ends: 0.76,
				free: 0.68,
			},
			{
				way: [
					[0.05, 1.7, 0.08],
					[0.8, 1.74, 0, -0.28],
					[1.3, 1.04, 0, -0.32],
					[1.34, 0.5, 0, -0.38],
					[1.3, 0.1, 0, -0.4],
					[1.44, -0.16, 0, -0.38],
				],
				wide: 0.5,
				long: 0.7,
				ends: 0.76,
				free: 0.7,
			},
			{
				way: [
					[0.04, 1.72, 0.06],
					[0.74, 1.66, 0, -0.62],
					[1.2, 0.9, 0, -0.8],
					[1.22, 0.28, 0, -0.8],
					[1.12, -0.24, 0, -0.76],
					[1.18, -0.56, 0, -0.7],
				],
				wide: 0.52,
				long: 1,
				ends: 0.78,
				free: 0.72,
			},
		],
		back: { many: 6, from: 142, wide: 0.6, ends: 0.66, rough: [6, 6] },
		// Where the two in front part, the brow opens in a peak and not in a window.
		loose: [
			{
				way: [
					[0, 1.62, 0.16],
					[0.05, 1.5, 0.26],
					[0.15, 1.28, 0.26],
					[0.24, 1.06, 0.2],
				],
				wide: 0.16,
			},
		],
	},
	/** Down to the chin in steps, each lock turned out to a point. */
	layered: {
		tips: { many: 2, long: 0.18, curl: 42, wide: 0.5 },
		rows: 44,
		blunt: 1.5,
		open: 0.12,
		side: [
			{
				way: [
					[0.03, 1.52, 0.1],
					[0.26, 1.66, 0.34],
					[0.66, 1.3, 0.4],
					[0.9, 0.84, 0.36],
					[1.04, 0.34, 0.2],
					[1.2, -0.12, 0, 0.6],
					[1.27, -0.44, 0, 0.56],
				],
				wide: 0.5,
				fringe: 0.6,
				ends: 0.78,
				free: 0.6,
			},
			{
				way: [
					[0.03, 1.58, 0.1],
					[0.52, 1.74, 0.4],
					[1.04, 1.24, 0.42],
					[1.26, 0.56, 0, 0.36],
					[1.44, -0.14, 0, 0.32],
					[1.56, -0.72, 0, 0.32],
					[1.66, -1.08, 0, 0.32],
				],
				wide: 0.54,
				long: 0.8,
				ends: 0.8,
				free: 0.64,
			},
			{
				way: [
					[0.04, 1.64, 0.1],
					[0.72, 1.72, 0, 0.16],
					[1.3, 1.12, 0, 0],
					[1.6, 0.34, 0, -0.04],
					[1.72, -0.4, 0, -0.06],
					[1.78, -0.98, 0, -0.06],
					[1.88, -1.38, 0, -0.04],
				],
				wide: 0.58,
				long: 1,
				ends: 0.82,
				free: 0.68,
			},
			{
				way: [
					[0.04, 1.68, 0.08],
					[0.76, 1.66, 0, -0.3],
					[1.32, 0.96, 0, -0.44],
					[1.54, 0.12, 0, -0.5],
					[1.58, -0.6, 0, -0.5],
					[1.56, -1.12, 0, -0.48],
					[1.66, -1.54, 0, -0.44],
				],
				wide: 0.6,
				long: 1,
				ends: 0.82,
				free: 0.7,
			},
		],
		back: { many: 7, from: 132, wide: 0.66, ends: 0.76, rough: [9, 6] },
		loose: [
			{
				way: [
					[1.4, -0.3, 0, -0.2],
					[1.56, -0.86, 0, -0.2],
					[1.74, -1.14, 0, -0.18],
					[1.88, -1.12, 0, -0.18],
				],
				wide: 0.13,
				long: 1,
			},
		],
	},
	/** To the jaw, full at the cheeks, every end turned outward; a thin lock has come over the brow on either side. */
	flicked: {
		tips: { many: 2, long: 0.46, curl: 72, wide: 0.54 },
		rows: 44,
		blunt: 1.5,
		open: 0.17,
		side: [
			{
				way: [
					[0.03, 1.52, 0.1],
					[0.3, 1.66, 0.34],
					[0.68, 1.3, 0.42],
					[0.94, 0.78, 0.38],
					[1.05, 0.2, 0, 0.62],
					[1.06, -0.25, 0, 0.64],
					[1.16, -0.6, 0, 0.62],
					[1.36, -0.82, 0, 0.58],
				],
				wide: 0.5,
				fringe: 0.6,
				ends: 0.8,
				free: 0.56,
			},
			{
				way: [
					[0.03, 1.58, 0.1],
					[0.56, 1.76, 0.42],
					[1.14, 1.26, 0.46],
					[1.42, 0.56, 0, 0.36],
					[1.5, -0.1, 0, 0.32],
					[1.54, -0.5, 0, 0.32],
					[1.68, -0.82, 0, 0.32],
					[1.92, -1.02, 0, 0.3],
				],
				wide: 0.54,
				ends: 0.82,
				free: 0.6,
			},
			{
				way: [
					[0.04, 1.64, 0.1],
					[0.76, 1.74, 0, 0.16],
					[1.4, 1.16, 0, 0],
					[1.68, 0.4, 0, -0.04],
					[1.7, -0.25, 0, -0.06],
					[1.73, -0.68, 0, -0.06],
					[1.86, -1, 0, -0.04],
					[2.1, -1.2, 0, -0.04],
				],
				wide: 0.58,
				long: 0.6,
				ends: 0.82,
				free: 0.64,
			},
			{
				way: [
					[0.04, 1.68, 0.08],
					[0.8, 1.66, 0, -0.3],
					[1.38, 0.96, 0, -0.44],
					[1.6, 0.1, 0, -0.5],
					[1.6, -0.55, 0, -0.5],
					[1.61, -0.98, 0, -0.48],
					[1.73, -1.28, 0, -0.44],
					[1.95, -1.48, 0, -0.4],
				],
				wide: 0.6,
				long: 0.6,
				ends: 0.82,
				free: 0.66,
			},
		],
		back: { many: 7, from: 132, wide: 0.66, ends: 0.76, rough: [9, 6] },
		loose: [
			{
				way: [
					[0.03, 1.46, 0.12],
					[0.24, 1.26, 0.24],
					[0.4, 0.92, 0.26],
					[0.36, 0.52, 0.24],
				],
				wide: 0.11,
				fringe: 0.6,
			},
		],
	},
	/** From the whorl to all sides, cut short; in front a jagged edge over the brow. */
	crop: {
		back: { many: 17, from: 0, wide: 0.5, ends: 0.66, rough: [5, 9], lean: 34 },
	},
	/** The same, left to itself. */
	messy: {
		tips: { many: 3, long: 0.16, curl: 45, wide: 0.36 },
		back: {
			many: 15,
			from: 0,
			wide: 0.56,
			ends: 0.55,
			rough: [11, 22],
			lean: 26,
		},
	},
	/** All of it thrown over to one side, in waves down to the jaw; close on the other. */
	tossed: {
		tips: { many: 3, long: 0.3, curl: 74, wide: 0.36, layers: true },
		temples: true,
		rows: 48,
		blunt: 1.5,
		open: 0.3,
		side: [
			{
				way: [
					[0.02, 1.46, 0.08],
					[0.22, 1.66, 0.4],
					[0.54, 1.26, 0.46],
					[0.6, 0.8, 0.36],
					[0.8, 0.42, 0.3],
					[1.1, 0.16, 0, 0.66],
					[1.2, -0.1, 0, 0.6],
				],
				wide: 0.5,
				only: "far",
				fringe: 1,
				ends: 0.8,
				free: 0.64,
			},
			// Over the temple, where between the two one would look in beneath the hair.
			{
				way: [
					[0.03, 1.5, 0.08],
					[0.36, 1.7, 0.36],
					[0.7, 1.24, 0.38],
					[0.86, 0.78, 0.32],
					[1.06, 0.42, 0, 0.68],
					[1.2, 0.04, 0, 0.6],
					[1.28, -0.24, 0, 0.56],
				],
				wide: 0.64,
				only: "far",
				long: 0.3,
				ends: 0.8,
				free: 0.68,
			},
			{
				way: [
					[0.03, 1.52, 0.08],
					[0.52, 1.8, 0.46],
					[1.04, 1.36, 0.5],
					[1.32, 0.76, 0, 0.5],
					[1.5, 0.24, 0, 0.44],
					[1.52, -0.22, 0, 0.42],
					[1.58, -0.56, 0, 0.4],
				],
				wide: 0.56,
				only: "far",
				long: 0.5,
				ends: 0.8,
				free: 0.68,
			},
			{
				way: [
					[0.05, 1.6, 0.1],
					[0.8, 1.84, 0, 0.3],
					[1.5, 1.3, 0, 0.14],
					[1.72, 0.7, 0, 0.1],
					[1.78, 0.14, 0, 0.1],
					[1.72, -0.4, 0, 0.12],
					[1.78, -0.84, 0, 0.12],
				],
				wide: 0.58,
				only: "far",
				long: 0.6,
				ends: 0.8,
				free: 0.7,
			},
			{
				way: [
					[0.05, 1.66, 0.08],
					[0.9, 1.72, 0, -0.2],
					[1.5, 1.02, 0, -0.26],
					[1.66, 0.4, 0, -0.26],
					[1.68, -0.24, 0, -0.24],
					[1.58, -0.78, 0, -0.18],
					[1.62, -1.16, 0, -0.16],
				],
				wide: 0.58,
				only: "far",
				long: 0.8,
				ends: 0.82,
				free: 0.72,
			},
			{
				way: [
					[0.04, 1.68, 0.06],
					[0.8, 1.6, 0, -0.62],
					[1.3, 0.8, 0, -0.76],
					[1.3, 0.1, 0, -0.76],
					[1.16, -0.5, 0, -0.7],
					[1.06, -0.92, 0, -0.64],
					[1.08, -1.22, 0, -0.62],
				],
				wide: 0.6,
				only: "far",
				long: 0.9,
				ends: 0.74,
			},
			{
				way: [
					[0.02, 1.48, 0.08],
					[0.18, 1.6, 0.3],
					[0.48, 1.3, 0.32],
					[0.84, 0.92, 0, 0.72],
					[1.04, 0.6, 0, 0.58],
				],
				wide: 0.44,
				only: "near",
				ends: 0.72,
				free: 0.84,
			},
			{
				way: [
					[0.03, 1.54, 0.08],
					[0.44, 1.6, 0.32],
					[0.92, 1.14, 0, 0.5],
					[1.14, 0.7, 0, 0.36],
					[1.2, 0.32, 0, 0.28],
				],
				wide: 0.48,
				only: "near",
				long: 0.3,
				ends: 0.74,
			},
			{
				way: [
					[0.05, 1.62, 0.06],
					[0.6, 1.54, 0, 0.04],
					[1.08, 1.06, 0, -0.04],
					[1.26, 0.62, 0, -0.12],
					[1.22, 0.24, 0, -0.2],
				],
				wide: 0.54,
				only: "near",
				long: 0.5,
				ends: 0.76,
			},
		],
		back: { many: 6, from: 128, wide: 0.74, ends: 0.76, rough: [6, 5] },
		loose: [
			{
				way: [
					[1.1, 1.5, 0, 0.36],
					[1.5, 1.14, 0, 0.3],
					[1.7, 0.86, 0, 0.26],
					[1.84, 0.9, 0, 0.24],
				],
				wide: 0.14,
				only: "far",
			},
		],
	},
	/** Combed from a parting low on one side up over the head, off the forehead; full above the ears. */
	combedOver: {
		open: 0.08,
		blunt: 2.2,
		rows: 34,
		tips: { many: 2, long: 0.1, curl: 50, wide: 0.44 },
		side: [
			{
				way: [
					[-0.04, 1.44, 0.08],
					[0.16, 1.7, 0.26],
					[0.6, 1.54, 0.32],
					[0.96, 1.06, 0.32],
					[1.2, 0.54, 0, 0.36],
					[1.26, 0.06, 0, 0.2],
				],
				wide: 0.5,
				only: "far",
				ends: 0.76,
				free: 0.8,
			},
			{
				way: [
					[0.04, 1.44, 0.08],
					[0.22, 1.52, 0.2],
					[0.62, 1.24, 0.28],
					[0.98, 0.84, 0.28],
					[1.22, 0.48, 0, 0.3],
					[1.28, 0.12, 0, 0.2],
				],
				wide: 0.44,
				only: "near",
				ends: 0.76,
				free: 0.8,
			},
			{
				way: [
					[0, 1.52, 0.1],
					[0.4, 1.86, 0.32],
					[1.0, 1.5, 0, 0.34],
					[1.38, 0.88, 0, 0.12],
					[1.46, 0.36, 0, 0.02],
					[1.36, 0.02, 0, -0.02],
				],
				wide: 0.52,
				long: 0.5,
				ends: 0.78,
			},
			{
				way: [
					[0.1, 1.6, 0.1],
					[0.6, 1.84, 0, 0],
					[1.18, 1.4, 0, -0.2],
					[1.46, 0.7, 0, -0.3],
					[1.44, 0.1, 0, -0.34],
					[1.26, -0.24, 0, -0.34],
				],
				wide: 0.56,
				long: 0.6,
				ends: 0.8,
			},
		],
		back: { many: 7, from: 122, wide: 0.7, ends: 0.76, rough: [5, 5] },
	},
	/** From a parting at one side over the brow to the other. */
	swept: {
		open: 0.3,
		side: [
			{
				way: [
					[0.02, 1.5, 0.08],
					[0.24, 1.46, 0.36],
					[0.62, 1.1, 0.4],
					[0.94, 0.8, 0, 0.72],
					[1.1, 0.5, 0, 0.56],
				],
				wide: 0.52,
				only: "far",
				fringe: 0.5,
				ends: 0.7,
				free: 0.84,
			},
			{
				way: [
					[0.02, 1.5, 0.08],
					[0.16, 1.44, 0.26],
					[0.44, 1.14, 0.28],
					[0.8, 0.8, 0, 0.74],
					[1, 0.48, 0, 0.6],
				],
				wide: 0.42,
				only: "near",
				ends: 0.72,
				free: 0.86,
			},
			{
				way: [
					[0.04, 1.58, 0.08],
					[0.5, 1.62, 0.38],
					[1, 1.16, 0.36],
					[1.2, 0.68, 0, 0.42],
					[1.28, 0.28, 0, 0.36],
				],
				wide: 0.54,
				only: "far",
				long: 0.4,
				ends: 0.74,
			},
			{
				way: [
					[0.04, 1.52, 0.08],
					[0.32, 1.38, 0.24],
					[0.84, 1.02, 0, 0.5],
					[1.12, 0.62, 0, 0.36],
					[1.2, 0.26, 0, 0.3],
				],
				wide: 0.48,
				only: "near",
				long: 0.4,
				ends: 0.74,
			},
			{
				way: [
					[0.05, 1.64, 0.08],
					[0.76, 1.62, 0, 0.1],
					[1.22, 1.06, 0, 0],
					[1.3, 0.62, 0, -0.08],
					[1.26, 0.3, 0, -0.16],
				],
				wide: 0.56,
				only: "far",
				long: 0.6,
				ends: 0.76,
			},
			{
				way: [
					[0.05, 1.6, 0.06],
					[0.5, 1.42, 0, 0.04],
					[1, 1.04, 0, -0.04],
					[1.24, 0.62, 0, -0.1],
					[1.22, 0.3, 0, -0.16],
				],
				wide: 0.52,
				only: "near",
				long: 0.6,
				ends: 0.76,
			},
		],
		back: { many: 7, from: 112, wide: 0.7, ends: 0.78, rough: [5, 5] },
	},
	/** Up from the brow and over the top. */
	quiff: {
		combed: {
			many: 9,
			span: 58,
			to: [74, 0.62],
			rise: [30, 24, 9],
			lean: 16,
			ends: 0.7,
		},
	},
	/** The same, long over sides that are cut to the skin. */
	over: {
		combed: {
			many: 9,
			span: 54,
			to: [66, 0.7],
			rise: [22, 22, 10],
			lean: 34,
			ends: 0.66,
		},
	},
	/** Tighter sweep back without loose strands hanging over the brow. */
	sweptBack: {
		tips: { many: 1, long: 0.1, curl: 30, wide: 0.38 },
		combed: {
			many: 15,
			span: 80,
			to: [112, 0.56],
			rise: [16, 15, 10],
			lean: 12,
			ends: 0.78,
			uneven: 0.75,
		},
		rows: 30,
	},
	/** Back over the whole head to the nape. */
	backward: {
		tips: { many: 2, long: 0.15, curl: 50, wide: 0.42 },
		combed: {
			many: 15,
			span: 84,
			to: [124, 0.5],
			rise: [24, 22, 14],
			lean: 16,
			ends: 0.8,
			uneven: 1,
		},
		rows: 34,
		// Waves that go back over the ears and turn out behind them, and one that has come down over the brow.
		loose: [
			{
				way: [
					[0.5, 1.5, 0.3],
					[0.86, 1.36, 0.3],
					[1.08, 1.04, 0, 0.3],
					[1.2, 0.78, 0, 0.02],
					[1.34, 0.66, 0, -0.16],
				],
				wide: 0.24,
			},
			{
				way: [
					[0.76, 1.16, 0.26],
					[1.02, 0.92, 0, 0.34],
					[1.14, 0.62, 0, 0.06],
					[1.22, 0.4, 0, -0.18],
					[1.4, 0.34, 0, -0.3],
				],
				wide: 0.24,
			},
			{
				way: [
					[0.9, 0.86, 0, 0.44],
					[1.06, 0.58, 0, 0.16],
					[1.12, 0.3, 0, -0.12],
					[1.16, 0.06, 0, -0.3],
					[1.32, -0.04, 0, -0.4],
				],
				wide: 0.22,
			},
			{
				way: [
					[0.42, 1.44, 0.24],
					[0.62, 1.2, 0.3],
					[0.7, 0.98, 0.26],
					[0.62, 0.8, 0.22],
				],
				wide: 0.12,
				only: "far",
			},
		],
	},
	/** From the parting past the temples and down to below the shoulders. */
	long: {
		open: 0.1,
		side: [
			{
				way: [
					[0.03, 1.46, 0.07],
					[0.26, 1.58, 0.26],
					[0.68, 1.18, 0.32],
					[0.98, 0.6, 0.3],
					[1.16, 0, 0, 0.56],
					[1.3, -0.7, 0, 0.5],
					[1.3, -1.3, 0, 0.5],
				],
				wide: 0.6,
				ends: 0.88,
				hangs: true,
			},
		],
		back: { many: 11, from: 78, wide: 0.86, ends: 0.86, rough: [14, 3] },
		rows: 40,
	},
	/** From a parting at the side over the forehead to the other temple; short beside and behind the ears. */
	pixie: {
		open: 0.2,
		side: [
			{
				way: [
					[-0.12, 1.44, 0.08],
					[-0.1, 1.2, 0.3],
					[0.18, 0.84, 0.36],
					[0.54, 0.56, 0.32],
					[0.86, 0.3, 0.2],
				],
				wide: 0.46,
				only: "far",
				fringe: 0.5,
				ends: 0.7,
				free: 0.72,
			},
			{
				way: [
					[0, 1.5, 0.08],
					[0.18, 1.5, 0.36],
					[0.58, 1.08, 0.42],
					[0.9, 0.6, 0.32],
					[1.06, 0.14, 0.18],
				],
				wide: 0.5,
				only: "far",
				fringe: 0.4,
				ends: 0.68,
				free: 0.72,
			},
			{
				way: [
					[0.02, 1.5, 0.08],
					[0.14, 1.44, 0.26],
					[0.42, 1.12, 0.28],
					[0.74, 0.68, 0.18],
					[0.94, 0.26, 0.08],
				],
				wide: 0.44,
				only: "near",
				ends: 0.66,
				free: 0.7,
			},
			{
				way: [
					[0.04, 1.56, 0.08],
					[0.5, 1.5, 0.34],
					[0.94, 1.02, 0.36],
					[1.12, 0.54, 0, 0.42],
					[1.18, 0.2, 0, 0.2],
					[1.18, -0.06, 0, 0.02],
				],
				wide: 0.54,
				long: 0.5,
				ends: 0.62,
				blunt: 1.1,
				free: 0.62,
			},
			{
				way: [
					[0.05, 1.6, 0.08],
					[0.7, 1.44, 0, 0.1],
					[1.08, 0.92, 0, 0],
					[1.21, 0.34, 0, -0.04],
					[1.2, -0.12, 0, -0.08],
					[1.15, -0.4, 0, -0.1],
				],
				wide: 0.6,
				long: 0.6,
				ends: 0.74,
			},
		],
		back: { many: 7, from: 114, wide: 0.8, ends: 0.78, rough: [5, 4] },
		// Grown out, a few hairs hang before the ears.
		loose: [
			{
				way: [
					[0.96, 0.72, 0.18],
					[1.12, 0.3, 0, 0.44],
					[1.15, -0.12, 0, 0.46],
					[1.19, -0.46, 0, 0.42],
					[1.27, -0.68, 0, 0.4],
				],
				wide: 0.06,
				long: 0.5,
				grown: 0.15,
			},
		],
	},
	/** Parted in the middle and drawn back over the ears to where it is tied. */
	centre: {
		open: 0.25,
		side: [
			{
				way: [
					[0.02, 1.4, 0.05],
					[0.14, 1.52, 0.2],
					[0.44, 1.14, 0.24],
					[0.76, 0.7, 0.22],
					[1.02, 0.3, 0.2],
					[1.18, -0.06, 0, 0.1],
					[1.16, -0.4, 0, -0.26],
				],
				wide: 0.44,
				ends: 0.95,
			},
			{
				way: [
					[0.03, 1.48, 0.05],
					[0.4, 1.64, 0.26],
					[0.92, 1.18, 0.3],
					[1.2, 0.58, 0.3],
					[1.3, 0.02, 0, -0.14],
					[1.18, -0.46, 0, -0.4],
				],
				wide: 0.56,
				ends: 0.95,
			},
			{
				way: [
					[0.04, 1.54, 0.05],
					[0.66, 1.66, 0.24],
					[1.2, 1.04, 0, -0.34],
					[1.36, 0.24, 0, -0.5],
					[1.18, -0.46, 0, -0.62],
				],
				wide: 0.6,
				ends: 0.95,
			},
			{
				way: [
					[0.04, 1.6, 0.05],
					[0.6, 1.62, 0, -0.5],
					[1.04, 0.9, 0, -0.94],
					[1.12, 0.12, 0, -0.94],
					[1.04, -0.46, 0, -0.8],
				],
				wide: 0.6,
				ends: 0.95,
			},
		],
		loose: [
			// From the temple it bows out past the cheek and comes back to the jaw.
			{
				way: [
					[0.6, 1.1, 0.26],
					[0.98, 0.66, 0.3],
					[1.24, 0.08, 0, 0.66],
					[1.24, -0.52, 0, 0.7],
					[1.06, -1.06, 0, 0.74],
				],
				wide: 0.12,
				long: 0.6,
			},
			{
				way: [
					[0.7, 0.96, 0.24],
					[1, 0.4, 0.2],
					[1.12, -0.12, 0, 0.6],
					[1.2, -0.6, 0, 0.62],
				],
				wide: 0.07,
				long: 0.5,
			},
			{
				way: [
					[0.05, 1.38, 0.12],
					[0.2, 1.16, 0.24],
					[0.32, 0.8, 0.19],
				],
				wide: 0.1,
				only: "far",
				fringe: 1,
			},
		],
	},
} satisfies Record<string, Sheet>;
export type SheetName = keyof typeof sheets;

/** How a cut's own hair goes, for the locks that are not laid out by hand. */
export interface Flow {
	/** Brings a place out of the mass. */
	over: (p: P) => P;
	/** Where hair ends that hangs beside the face. */
	hem: number;
	/** The run toward an angle, so many millimetres longer. */
	run: (round: number, longer: number) => P[];
	/** Its waves, by the angle. */
	wavy: (path: P[], round: number) => P[];
}

/** From the hairline back over the head, side by side. */
function drawnBack(
	skull: Skull,
	how: Hairdo,
	of: Combed,
	next: () => number,
	rows: number,
) {
	const far = how.part < 0 ? 1 : -1;
	const full = 1 + 0.35 * how.full;
	const { uneven = 0 } = of;
	return Array.from(
		{ length: of.many },
		(_, k): { way: P[]; round: number } => {
			// As a sheet goes that runs down: seen from its outside the next one lies to the same hand.
			const t =
				1 -
				(k / (of.many - 1)) * 2 +
				(k % (of.many - 1) ? ((next() - 0.5) * 1.1) / of.many : 0);
			const round = t * of.span;
			// From the face upward until hair grows.
			let down = 104;
			while (down > 12 && skull.within(dirOf(down, round), how) < 1.5)
				down -= 1;
			const from = dirOf(down, round);
			const to = dirOf(
				of.to[0] - 4 * Math.abs(t) + 5 * next(),
				180 - round * of.to[1] + far * of.lean,
			);
			// Over the top, not round by the ears.
			const over = unit([
				0.9 * t + far * of.lean * 0.008,
				1,
				-0.1 - 0.35 * Math.abs(t),
			]);
			const beside =
				(1 - 0.55 * smooth(0.45, 1, Math.abs(t))) *
				(1 + uneven * 0.7 * (next() - 0.4));
			const [brow, top, end] = of.rise;
			const path: P[] = [];
			for (let i = 0; i < 40; i++) {
				const s = i / 39;
				const d = turned(turned(from, over, s), turned(over, to, s), s);
				if (skull.hidden?.(d)) continue;
				const off =
					mix(mix(8, brow, smooth(0, 0.16, s)), top, smooth(0.16, 0.5, s)) *
						(1 - smooth(0.5, 1, s)) +
					end * smooth(0.5, 1, s);
				path.push(skull.at(d, (off * full * beside) / 1000));
			}
			return { way: path.length < 4 ? [] : evened(path, rows), round };
		},
	).filter(({ way }) => way.length);
}

/** With its corners cut off twice, first and last place kept. */
function eased(path: P[]): P[] {
	let now = path;
	for (let turn = 0; turn < 2; turn++) {
		const next = [now[0]!];
		for (let i = 0; i + 1 < now.length; i++) {
			const [a, b] = [now[i]!, now[i + 1]!];
			next.push(add(a, sub(b, a), 0.25), add(a, sub(b, a), 0.75));
		}
		next.push(now.at(-1)!);
		now = next;
	}
	return now;
}

/** The ends of a lock: thinner ones that leave it one beside the other and curl away from the head. */
function tipped(
	solids: Solids,
	skull: Skull,
	{ way, wide }: Lock,
	{ many, long, curl, wide: part }: NonNullable<Sheet["tips"]>,
	next: () => number,
	[begin, end]: [number, number],
) {
	const last = way.length - 1;
	const to = Math.floor(last * end);
	for (let i = 0; i < many; i++) {
		// Not all at one height, or one would see where they were set on.
		const from = Math.max(1, Math.floor(last * (begin + 0.2 * (next() - 0.6))));
		const u = many > 1 ? (2 * i) / (many - 1) - 1 : 0;
		const path: P[] = [];
		for (let j = from; j <= to; j += Math.max(3, Math.round(last / 9))) {
			const t = (j - from) / (to - from);
			const along = unit(sub(way[j + 1]!, way[j - 1]!));
			const out = outward(skull, way[j]!);
			const aside = unit(cross(out, along));
			path.push(
				add(
					add(way[j]!, aside, u * wide * (0.34 + 0.08 * t)),
					out,
					0.006 * smooth(0, 0.4, t) - 0.003,
				),
			);
		}
		let at = path.at(-1)!;
		// Over the crown an end would stand up from the rest.
		if (downOf(unit(sub(at, skull.c))) < 44) continue;
		let along = unit(sub(at, path.at(-2)!));
		const out = outward(skull, at);
		const flick = unit([out[0] * 1.2, -0.2, out[2] * 0.5]);
		// One in seven goes the other way, or they would be a comb; but not where there is no hair behind,
		// which would be seen through the ring that it makes with its neighbour.
		const turn =
			((next() < 0.14 && end < 1 ? -0.5 : 1) *
				curl *
				(0.6 + 0.7 * next()) *
				Math.PI) /
			180;
		const steps = 7;
		const step = (long * (0.65 + 0.7 * next())) / steps;
		for (let k = 1; k <= steps; k++) {
			// Toward `flick`, in the plane of the two.
			const away = unit(add(flick, along, -dot(flick, along)));
			const a = (turn * 2 * k) / (steps * (steps + 1));
			along = unit(
				add(
					[
						along[0] * Math.cos(a),
						along[1] * Math.cos(a),
						along[2] * Math.cos(a),
					],
					away,
					Math.sin(a),
				),
			);
			at = add(at, along, step);
			path.push(at);
		}
		if (path.some((p) => skull.hidden?.(unit(sub(p, skull.c))))) continue;
		solids.lock(evened(eased(path), 9), {
			wide: (part * wide) / skull.big,
			thick: (0.46 * part * wide) / skull.big,
			root: 0.2,
			full: 1.35,
			strip: i,
			line: 0.22,
			slim: true,
		});
	}
}

// At full sweep, the leading lock dips across the brow and curls round the
// far temple. Each row is one knot shared by the three layers of swept.
const acrossBrow = [
	// x, y, extra height per layer, lift, x and y at the near temple
	[0.2, 1.17, 0.13, 1, 0.38, 0.84],
	[0.6, 0.93, 0.26, 0.53, 0.78, 0.56],
	[0.97, 0.74, 0.14, 0.48, 1.02, 0.37],
	[1.03, 0.24, -0.06, 0, 1.05, 0.12],
] as const;

function brushed(
	it: Stroke,
	index: number,
	{ partDepth, frontLift, sweep }: Hairdo,
): Stroke {
	if (!(partDepth || frontLift || sweep)) return it;
	const layer = Math.floor(index / 2);
	const way = it.way.map(([x, y, off, deep], k): Place => {
		if (k === 0) return [x, y - 0.47 * partDepth - 0.08 * sweep, off];
		const [across, high, rise, arch, side, down] = acrossBrow[k - 1]!;
		if (it.only === "far") {
			// Keep the front edge close to the skin. The locks above form the roll.
			const lift = frontLift * arch * (layer === 0 ? 0.12 : 0.27);
			x = mix(x, across + (0.035 + 0.09 * arch) * layer, sweep);
			if (k === 1) x -= 0.4 * frontLift * sweep;
			y = mix(y, high + rise * layer, sweep) + lift;
			if (deep === undefined)
				off = mix(off, 0.15 + 0.1 * layer, sweep) + lift * 0.7;
			else deep += lift * 0.5 - 0.18 * sweep * (1 - arch);
		} else {
			const fold = Math.max(sweep, partDepth);
			x = mix(x, side + 0.05 * layer, fold);
			y = mix(y, down + layer * arch * 0.09, fold);
			off = mix(off, 0.13, fold);
			if (deep !== undefined) deep -= 0.27 * fold;
		}
		return [x, y, off, deep];
	});
	return { ...it, way };
}

export function sheeted(
	solids: Solids,
	skull: Skull,
	how: Hairdo,
	name: SheetName,
	next: () => number,
	flow?: Flow,
) {
	const one = 0.8 * skull.ear.x;
	const near = how.part < 0 ? -1 : 1;
	const place = placer(skull, how, flow?.over ?? ((p) => p), true);
	const {
		side = [],
		back,
		combed,
		open: opening = 1,
		loose = [],
		temples,
		tips,
		rows: rawRows = 26,
		blunt,
	}: Sheet = sheets[name];
	const sweep = name === "swept" ? how.sweep : 0;
	const open = mix(opening, 0.12, sweep);
	const rows = Math.max(14, Math.round(rawRows * 0.65));
	const wavy = flow?.wavy ?? ((path: P[]) => path);
	const hangs = side.some((it) => it.hangs);
	const broad = one * (1 + 0.15 * how.full);
	const thick = 0.075 * broad;
	const half = (s: number): Lock[] =>
		side.flatMap((it, k) => {
			const { only, wide, ends = 0.8, free = 1 } = it;
			if (only && (only === "near") !== (s === near)) return [];
			// Locks that end apart are not alike on both sides.
			const places = place(
				name === "swept" ? brushed(it, k, how) : it,
				s,
				(next() - 0.5) * (blunt ? 0.13 : 0.05),
			);
			if (!places) return [];
			if (it.hangs && flow) {
				const [x, y, z] = places.at(-1)!;
				const steps = Math.ceil((y - flow.hem) / 0.05);
				for (let i = 1; i <= steps; i++) {
					const p: P = [
						x + s * 0.004 * i,
						mix(y, flow.hem, i / steps),
						mix(z, z - 0.02, i / steps),
					];
					places.push(skull.clear(p, true, 0.012));
				}
			}
			// Smooth the corner at the temple without lifting the end off the head.
			const path = through(skull, places, 60);
			const straight = evened(sweep ? eased(evened(path, 10)) : path, rows);
			// Beside the parting it still lies as it was combed.
			const way = wavy(straight, s * (20 + 22 * k)).map((p, j) =>
				add(
					straight[j]!,
					sub(p, straight[j]!),
					smooth(0.12, 0.5, j / (rows - 1)),
				),
			);
			return [
				{
					way,
					wide: wide * broad,
					thick,
					// Tuck the tips together as they turn behind the temple.
					ends: mix(ends, 0.88, sweep),
					free: mix(free, 0.92, sweep),
					blunt: it.blunt ?? blunt,
				},
			];
		});
	// Gone round from behind to the front, who leaves the next one there is left by it.
	const other = half(-1);
	const locks = other
		.toReversed()
		.map((lock, k) => ({ ...lock, free: other.at(-2 - k)?.free ?? open }));
	locks.push(...half(1));
	if (back && flow) {
		const { many, from, wide, ends, rough = [0, 0], lean = 0 } = back;
		for (let k = 0; k < many; k++) {
			const round = from
				? from + ((360 - 2 * from) * k) / (many - 1)
				: (360 * k) / many;
			const front = smooth(74, 20, Math.min(round, 360 - round));
			const way = swirled(
				skull,
				wavy(flow.run(round, (next() * 2 - 1) * rough[0]), round),
				-near * lean * front + (next() * 2 - 1) * rough[1],
			);
			const till = Math.min(
				0.92,
				ends + (next() - 0.5) * (rough[0] ? 0.14 : 0),
			);
			locks.push({
				way: evened(way, rows),
				wide: wide * broad,
				thick,
				blunt,
				ends: till,
				// Some leave the next one long before they end.
				free: till - (hangs ? 0.1 : 0.3) * next() ** 2 * smooth(0, 9, rough[1]),
			});
		}
	}
	if (combed)
		for (const { way, round } of drawnBack(skull, how, combed, next, rows))
			locks.push({
				way: wavy(way, round),
				wide:
					(0.4 + 0.26 * next()) *
					(1 + (combed.uneven ?? 0) * (next() - 0.5)) *
					broad,
				thick,
				blunt,
				ends: combed.ends + (next() - 0.5) * 0.16,
				free: 1,
			});
	if (locks.length > 1)
		loft(
			solids,
			skull,
			locks,
			!!back && (side.length > 0 || !back.from),
			sweep,
		);
	if (temples)
		for (const s of [1, -1]) {
			const under = [
				[26, 46, 3],
				[42, 62, 6],
				[56, 73, 7],
				[68, 81, 6],
				[80, 89, 3],
			].map(([down, round, off]): [P, number] => [
				dirOf(down!, s * round!),
				off! / 1000,
			]);
			if (under.some(([d]) => skull.hidden?.(d))) continue;
			solids.lock(
				through(
					skull,
					under.map(([d, off]) => skull.at(d, off)),
					16,
				),
				{
					wide: 0.036,
					thick: 0.006,
					root: 0.7,
					full: 2.4,
					strip: 1,
					line: 0.3,
				},
			);
		}
	if (tips) {
		const own = { ...tips, long: tips.long * broad };
		for (const lock of locks) {
			tipped(solids, skull, lock, own, next, [0.5, 0.86]);
			if (tips.layers)
				tipped(
					solids,
					skull,
					lock,
					{ ...own, many: 1, long: 0.6 * own.long, curl: 0.35 * own.curl },
					next,
					[0.28, 0.6],
				);
		}
	}
	// What has come loose lies over it.
	for (const [strip, it] of loose.entries())
		for (const s of [1, -1]) {
			if (how.long < (it.grown ?? -1)) continue;
			if (it.only && (it.only === "near") !== (s === near)) continue;
			const places = place(it, s, (next() - 0.5) * 0.07);
			if (places)
				solids.lock(through(skull, places, 6 + 2 * it.way.length), {
					wide: (it.wide * broad) / skull.big,
					thick: (0.12 * one) / skull.big,
					root: 0.45,
					full: it.full ?? 2.2,
					strip,
					line: 0.6,
				});
		}
}
