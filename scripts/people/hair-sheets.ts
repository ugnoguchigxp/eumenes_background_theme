/** Haircuts that are one sheet of locks from the parting to their ends: ./hair-loft.ts sews them. */
import type { Hairdo } from "./hair";
import { placer, type Stroke } from "./hair-drawn";
import { evened, swirled, through, turned } from "./hair-flow";
import {
	add,
	dirOf,
	mix,
	type P,
	type Skull,
	smooth,
	sub,
	unit,
} from "./hair-head";
import { type Lock, loft } from "./hair-loft";
import type { Solids } from "./hair-mesh";

interface Sheet {
	/** One side's locks, from the middle of the face to behind the ear: `ends` is where one begins to end. */
	side?: (Stroke &
		Partial<Pick<Lock, "ends" | "free">> & {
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
	/** Places along a lock. */
	rows?: number;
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
}
const sheets = {
	bangs: {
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
					[1.42, -1.12, 0, 0.46],
					[1.28, -1.42, 0, 0.54],
				],
				wide: 0.6,
				long: 0.9,
				ends: 0.82,
			},
			{
				way: [
					[0.1, 1.68, 0.12],
					[0.98, 1.46, 0.4],
					[1.28, 0.72, 0, 0],
					[1.44, -0.1, 0, -0.08],
					[1.6, -0.74, 0, -0.08],
					[1.64, -1.18, 0, 0],
					[1.46, -1.5, 0, 0.1],
				],
				wide: 0.7,
				long: 1,
				ends: 0.84,
			},
			{
				way: [
					[0.08, 1.7, 0.1],
					[0.84, 1.56, 0, -0.3],
					[1.24, 0.84, 0, -0.48],
					[1.4, -0.08, 0, -0.56],
					[1.52, -0.74, 0, -0.56],
					[1.52, -1.2, 0, -0.48],
					[1.34, -1.54, 0, -0.36],
				],
				wide: 0.8,
				long: 1,
				ends: 0.84,
			},
		],
		back: { many: 5, from: 128, wide: 0.9, ends: 0.86 },
	},
	bob: {
		open: 0.12,
		side: [
			{
				way: [
					[0.03, 1.5, 0.08],
					[0.3, 1.62, 0.3],
					[0.72, 1.2, 0.34],
					[0.98, 0.6, 0.3],
					[1.16, -0.06, 0, 0.5],
					[1.32, -0.74, 0, 0.42],
					[1.32, -1.16, 0, 0.42],
					[1.12, -1.5, 0, 0.44],
				],
				wide: 0.62,
				fringe: 0.3,
				long: 0.8,
				ends: 0.95,
			},
			{
				way: [
					[0.03, 1.58, 0.1],
					[0.6, 1.68, 0.34],
					[1.12, 1.14, 0.4],
					[1.42, 0.36, 0, 0.16],
					[1.62, -0.42, 0, 0.1],
					[1.64, -1, 0, 0.1],
					[1.42, -1.54, 0, 0.16],
				],
				wide: 0.72,
				long: 0.9,
				ends: 0.95,
			},
			{
				way: [
					[0.04, 1.64, 0.1],
					[0.76, 1.66, 0, 0.1],
					[1.34, 1, 0, -0.24],
					[1.6, 0.1, 0, -0.34],
					[1.68, -0.6, 0, -0.36],
					[1.68, -1.12, 0, -0.32],
					[1.5, -1.6, 0, -0.22],
				],
				wide: 0.8,
				long: 1,
				ends: 0.95,
			},
		],
		back: { many: 6, from: 118, wide: 0.9, ends: 0.94 },
	},
	waves: {
		open: 0.24,
		side: [
			{
				way: [
					[0.02, 1.56, 0.08],
					[0.24, 1.76, 0.4],
					[0.5, 1.36, 0.46],
					[0.56, 0.98, 0.36],
					[0.7, 0.64, 0.26],
					[0.9, 0.44, 0.28],
					[1.06, 0.5, 0.38],
				],
				wide: 0.46,
				fringe: 1,
				long: 0.3,
				ends: 0.68,
				free: 0.62,
			},
			{
				way: [
					[0.04, 1.6, 0.1],
					[0.58, 1.76, 0.46],
					[0.98, 1.26, 0.48],
					[1.1, 0.78, 0.44],
					[1.2, 0.42, 0, 0.36],
					[1.36, 0.26, 0, 0.32],
					[1.48, 0.42, 0, 0.3],
				],
				wide: 0.52,
				long: 0.5,
				ends: 0.7,
				free: 0.68,
			},
			{
				way: [
					[0.05, 1.64, 0.1],
					[0.82, 1.68, 0, 0.24],
					[1.24, 1.1, 0, 0.08],
					[1.29, 0.56, 0, 0.02],
					[1.35, 0.12, 0, -0.02],
					[1.49, -0.06, 0, -0.04],
					[1.59, 0.12, 0, -0.04],
				],
				wide: 0.54,
				long: 0.8,
				ends: 0.72,
				free: 0.7,
			},
			{
				way: [
					[0.05, 1.68, 0.08],
					[0.84, 1.6, 0, -0.3],
					[1.27, 0.86, 0, -0.36],
					[1.27, 0.24, 0, -0.42],
					[1.29, -0.26, 0, -0.44],
					[1.42, -0.46, 0, -0.44],
					[1.5, -0.3, 0, -0.42],
				],
				wide: 0.58,
				long: 1,
				ends: 0.74,
				free: 0.72,
			},
			{
				way: [
					[0.04, 1.7, 0.06],
					[0.7, 1.56, 0, -0.7],
					[1.13, 0.72, 0, -0.88],
					[1.14, 0.06, 0, -0.88],
					[1.07, -0.42, 0, -0.82],
					[1.13, -0.76, 0, -0.78],
					[1.26, -0.78, 0, -0.76],
				],
				wide: 0.62,
				long: 1.1,
				ends: 0.76,
			},
		],
		back: { many: 4, from: 146, wide: 0.8, ends: 0.8 },
		loose: [
			{
				way: [
					[0.1, 1.5, 0.24],
					[0.3, 1.38, 0.42],
					[0.3, 1.04, 0.32],
					[0.2, 0.78, 0.22],
				],
				wide: 0.13,
				only: "far",
				fringe: 1,
			},
			{
				way: [
					[0.9, 1.4, 0.5],
					[1.24, 1.04, 0, 0.4],
					[1.37, 0.8, 0, 0.36],
					[1.45, 0.86, 0, 0.34],
				],
				wide: 0.16,
			},
			{
				way: [
					[1.14, 0.7, 0, 0.1],
					[1.36, 0.34, 0, 0.1],
					[1.45, 0.16, 0, 0.1],
					[1.52, 0.22, 0, 0.1],
				],
				wide: 0.14,
				long: 0.6,
			},
		],
	},
	/** From the whorl to all sides, cut short; in front a jagged edge over the brow. */
	crop: {
		back: { many: 17, from: 0, wide: 0.5, ends: 0.66, rough: [5, 9], lean: 34 },
	},
	/** The same, left to itself. */
	messy: {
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
		open: 0.3,
		side: [
			{
				way: [
					[0.02, 1.46, 0.08],
					[0.22, 1.66, 0.4],
					[0.54, 1.26, 0.46],
					[0.6, 0.8, 0.36],
					[0.8, 0.42, 0.3],
					[1.04, 0.2, 0, 0.72],
					[1.06, -0.1, 0, 0.7],
				],
				wide: 0.5,
				only: "far",
				fringe: 1,
				ends: 0.66,
				free: 0.66,
			},
			{
				way: [
					[0.03, 1.52, 0.08],
					[0.52, 1.8, 0.46],
					[1.04, 1.36, 0.5],
					[1.2, 0.76, 0, 0.5],
					[1.42, 0.28, 0, 0.44],
					[1.34, -0.14, 0, 0.42],
					[1.5, -0.4, 0, 0.4],
				],
				wide: 0.56,
				only: "far",
				long: 0.5,
				ends: 0.68,
				free: 0.68,
			},
			{
				way: [
					[0.05, 1.6, 0.1],
					[0.8, 1.84, 0, 0.3],
					[1.44, 1.3, 0, 0.14],
					[1.56, 0.7, 0, 0.1],
					[1.66, 0.2, 0, 0.1],
					[1.5, -0.3, 0, 0.12],
					[1.66, -0.62, 0, 0.12],
				],
				wide: 0.58,
				only: "far",
				long: 0.6,
				ends: 0.7,
				free: 0.68,
			},
			{
				way: [
					[0.05, 1.66, 0.08],
					[0.9, 1.72, 0, -0.2],
					[1.5, 1.02, 0, -0.26],
					[1.54, 0.4, 0, -0.26],
					[1.5, -0.2, 0, -0.24],
					[1.34, -0.7, 0, -0.18],
					[1.46, -1.02, 0, -0.16],
				],
				wide: 0.58,
				only: "far",
				long: 0.8,
				ends: 0.72,
				free: 0.7,
			},
			{
				way: [
					[0.04, 1.68, 0.06],
					[0.8, 1.6, 0, -0.62],
					[1.3, 0.8, 0, -0.76],
					[1.3, 0.1, 0, -0.76],
					[1.16, -0.5, 0, -0.7],
					[1.06, -0.92, 0, -0.64],
					[1.2, -1.12, 0, -0.62],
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
	/** Back over the whole head to the nape. */
	backward: {
		combed: {
			many: 13,
			span: 84,
			to: [124, 0.5],
			rise: [22, 20, 13],
			lean: 5,
			ends: 0.8,
		},
		rows: 34,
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
					[1.09, 0.46, 0, 0.5],
					[1.13, -0.06, 0, 0.44],
					[1.1, -0.42, 0, 0.46],
				],
				wide: 0.54,
				long: 0.5,
				ends: 0.7,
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
			{
				way: [
					[0.72, 0.92, 0.24],
					[1.02, 0.5, 0.26],
					[1.16, -0.06, 0, 0.6],
					[1.1, -0.6, 0, 0.66],
					[1.0, -0.94, 0, 0.7],
				],
				wide: 0.13,
				long: 0.6,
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
	return Array.from(
		{ length: of.many },
		(_, k): { way: P[]; round: number } => {
			// As a sheet goes that runs down: seen from its outside the next one lies to the same hand.
			const t = 1 - (k / (of.many - 1)) * 2;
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
			const beside = 1 - 0.55 * smooth(0.45, 1, Math.abs(t));
			const [brow, top, end] = of.rise;
			const path: P[] = [];
			for (let i = 0; i < 40; i++) {
				const s = i / 39;
				const d = turned(turned(from, over, s), turned(over, to, s), s);
				if (skull.hidden?.(d)) continue;
				const off =
					mix(mix(2, brow, smooth(0, 0.16, s)), top, smooth(0.16, 0.5, s)) *
						(1 - smooth(0.5, 1, s)) +
					end * smooth(0.5, 1, s);
				path.push(skull.at(d, (off * full * beside) / 1000));
			}
			return { way: path.length < 4 ? [] : evened(path, rows), round };
		},
	).filter(({ way }) => way.length);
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
		open = 1,
		loose = [],
		rows = 26,
	}: Sheet = sheets[name];
	const wavy = flow?.wavy ?? ((path: P[]) => path);
	const hangs = side.some((it) => it.hangs);
	const broad = one * (1 + 0.15 * how.full);
	const thick = 0.075 * broad;
	const half = (s: number): Lock[] =>
		side.flatMap((it, k) => {
			const { only, wide, ends = 0.8, free = 1 } = it;
			if (only && (only === "near") !== (s === near)) return [];
			const places = place(it, s, (next() - 0.5) * 0.05);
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
			const straight = evened(through(skull, places, 60), rows);
			// Beside the parting it still lies as it was combed.
			const way = wavy(straight, s * (20 + 22 * k)).map((p, j) =>
				add(
					straight[j]!,
					sub(p, straight[j]!),
					smooth(0.12, 0.5, j / (rows - 1)),
				),
			);
			return [{ way, wide: wide * broad, thick, ends, free }];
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
				wide: 0.5 * broad,
				thick,
				ends: combed.ends + (next() - 0.5) * 0.16,
				free: 1,
			});
	if (locks.length > 1)
		loft(solids, skull, locks, !!back && (side.length > 0 || !back.from));
	// What has come loose lies over it.
	for (const [strip, it] of loose.entries())
		for (const s of [1, -1]) {
			if (it.only && (it.only === "near") !== (s === near)) continue;
			const places = place(it, s, (next() - 0.5) * 0.07);
			if (places)
				solids.lock(through(skull, places, 6 + 3 * it.way.length), {
					wide: (it.wide * broad) / skull.big,
					thick: (0.12 * one) / skull.big,
					root: 0.45,
					full: it.full ?? 2.2,
					strip,
					line: 0.6,
				});
		}
}
