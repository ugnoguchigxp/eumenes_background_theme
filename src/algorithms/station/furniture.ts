/** What stands on a platform: benches, a machine that sells drinks, a small shop, a barrow, and what keeps one from the rails. Each is made in a frame on the floor under its middle, and looks along +z. */
import {
	bar,
	board,
	type Built,
	type Frame,
	type Of,
	type P,
	quad,
	type Rgb,
	toned,
} from "../house/pieces";
import { bow, oblong, ribbon, rounded, swept } from "../house/swept";
import { randomOf } from "../random";
import type { V } from "../vector";
import { type Made, PANE } from "./roofs";
import { lineOf } from "./signs";
import type { Era, Land } from "./values";

/** Metres along and from front to back that each of them takes. */
export const takes = {
	bench: [2.3, 0.62],
	vending: [1.1, 0.78],
	kiosk: [2.8, 1.7],
	cart: [2, 0.85],
} as const satisfies Record<string, P>;
/** Where one sits on a bench: how high it is, how far before its middle, and its four seats along it. */
export const SEAT = {
	high: 0.45,
	z: 0.04,
	at: [-0.81, -0.27, 0.27, 0.81],
} as const;
/** What shines by itself, and has nothing written on it. */
const bright = (tint: Rgb, seed = 0): Of => ({
	stuff: "lettered",
	tint,
	seed: 224 + (seed % 31),
});
/** A flat piece that looks out along +z. (So far up there are no marks on it: see ../house/stuffs.ts.) */
const plain = (
	out: Built,
	f: Frame,
	[x0, x1]: P,
	[y0, y1]: P,
	z: number,
	of: Of,
) =>
	quad(
		out,
		f,
		[
			[x0, y0, z],
			[x1, y0, z],
			[x1, y1, z],
			[x0, y1, z],
		],
		of,
		{ from: [0, 60] },
	);

/** Slats of wood along it, on two ends. */
function slatted(out: Built, f: Frame, land: Land, seen: Era, seed: number) {
	const wood = (k: number): Of => ({
		stuff: "timber",
		tint: toned(
			seen === "1900" ? [0.4, 0.32, 0.25] : [0.5, 0.42, 0.33],
			0.92 + 0.05 * ((k * 3) % 4),
		),
		seed: (seed * 5 + k * 19) % 250,
	});
	const ends: Of =
		land === "west"
			? seen === "1950"
				? { stuff: "concrete", tint: [0.57, 0.565, 0.54], seed: 132 }
				: { stuff: "iron", tint: [0.24, 0.3, 0.27], seed: 133 }
			: { ...wood(9), tint: [0.35, 0.29, 0.23] };
	const [half, tall] = [1.13, land === "west" ? 0.92 : 0.8];
	const { high } = SEAT;
	for (let k = 0; k < 4; k++) {
		const z = 0.24 - k * 0.122;
		board(
			out,
			f,
			[-half, high - 0.03, z - 0.052],
			[half, high, z + 0.052],
			wood(k),
			{ but: "d" },
		);
	}
	// (Its back leans a little.)
	for (let k = 0; k < 3; k++) {
		const y = high + 0.13 + (k * (tall - high - 0.16)) / 2;
		const z = -0.22 - (y - high) * 0.16;
		bar(out, f, [-half, y, z], [half, y, z], 0.03, 0.085, wood(k + 5));
	}
	for (const x of land === "west" ? [-0.98, 0, 0.98] : [-1, 1]) {
		const w = ends.stuff === "concrete" ? 0.055 : 0.032;
		const legs = (a: V, b: V, thick: number) =>
			bar(out, f, a, b, w * 2, thick, ends, [0, 0, 1]);
		legs([x, 0, 0.23], [x, high - 0.03, 0.21], w * 1.7);
		legs([x, 0, -0.27], [x, tall, -0.255 - (tall - high) * 0.16], w * 1.7);
		board(
			out,
			f,
			[x - w, high - 0.085, -0.24],
			[x + w, high - 0.031, 0.2],
			ends,
		);
	}
}
/** Four shells on a beam of steel, or four seats of bent wood with a rest between two of them. */
function shells(out: Built, f: Frame, land: Land, seen: Era, seed: number) {
	const steel: Of = { stuff: "iron", tint: [0.5, 0.51, 0.52], seed: 134 };
	const tint: Rgb =
		seen === "now"
			? land === "japan"
				? [0.55, 0.45, 0.34]
				: [0.36, 0.42, 0.47]
			: (
					[
						[0.61, 0.43, 0.29],
						[0.34, 0.47, 0.55],
						[0.42, 0.53, 0.43],
					] as const
				)[seed % 3]!;
	const of: Of =
		seen === "now" && land === "japan"
			? { stuff: "timber", tint, seed: 135 }
			: { stuff: "paint", tint, seed: 135 };
	const { high, at } = SEAT;
	const curve: P[] = [
		[0.25, high - 0.035],
		[0.21, high - 0.002],
		[0.04, high - 0.015],
		[-0.13, high + 0.01],
		[-0.2, high + 0.09],
		[-0.245, high + 0.36],
	];
	for (const x of at)
		swept(
			out,
			f,
			curve.map(([z, y]): V => [x, y, z]),
			oblong(0.46, 0.02),
			of,
			{ right: [1, 0, 0], ends: true },
		);
	board(
		out,
		f,
		[-1.06, high - 0.15, -0.045],
		[1.06, high - 0.09, 0.035],
		steel,
	);
	for (const x of [-0.82, 0.82]) {
		board(
			out,
			f,
			[x - 0.035, 0.02, -0.04],
			[x + 0.035, high - 0.15, 0.03],
			steel,
			{ but: "td" },
		);
		board(out, f, [x - 0.045, 0, -0.25], [x + 0.045, 0.02, 0.24], steel, {
			but: "d",
		});
	}
	for (const x of at)
		board(
			out,
			f,
			[x - 0.05, high - 0.09, -0.04],
			[x + 0.05, high - 0.026, 0.03],
			steel,
			{ but: "td" },
		);
	if (seen !== "now") return;
	for (const x of [-0.54, 0, 0.54]) {
		board(
			out,
			f,
			[x - 0.018, high - 0.09, -0.03],
			[x + 0.018, high + 0.19, 0.01],
			steel,
			{ but: "d" },
		);
		board(
			out,
			f,
			[x - 0.03, high + 0.19, -0.13],
			[x + 0.03, high + 0.215, 0.17],
			steel,
		);
	}
}
export function bench(
	out: Built,
	f: Frame,
	land: Land,
	seen: Era,
	seed: number,
) {
	(seen === "1980" || seen === "now" ? shells : slatted)(
		out,
		f,
		land,
		seen,
		seed,
	);
}

/** A machine that sells drinks: a window with rows of them, lit from within. */
export function vending(out: Built, f: Frame, seen: Era, seed: number) {
	const next = randomOf(71, seed);
	const bodies: readonly Rgb[] = [
		[0.56, 0.3, 0.28],
		[0.68, 0.68, 0.66],
		[0.3, 0.41, 0.52],
	];
	const body: Of = { stuff: "paint", tint: bodies[seed % 3]!, seed: 136 };
	const [w, h, d] = [0.5, seen === "1980" ? 1.75 : 1.83, 0.35];
	board(out, f, [-w, 0.06, -d], [w, h, d], body, { but: "d" });
	board(
		out,
		f,
		[-w + 0.03, 0, -d + 0.03],
		[w - 0.03, 0.06, d - 0.05],
		{ stuff: "dark", tint: [0.1, 0.1, 0.1] },
		{ but: "td" },
	);
	const z = d + 0.004;
	plain(
		out,
		f,
		[-w + 0.05, w - 0.05],
		[0.98, h - 0.12],
		z,
		bright([0.7, 0.71, 0.69]),
	);
	const colours: readonly Rgb[] = [
		[0.55, 0.32, 0.3],
		[0.32, 0.45, 0.55],
		[0.62, 0.55, 0.36],
		[0.35, 0.48, 0.38],
		[0.3, 0.27, 0.26],
		[0.58, 0.45, 0.36],
	];
	const rows = 3;
	for (let r = 0; r < rows; r++) {
		const y = 1.04 + (r * (h - 1.2)) / rows;
		for (let k = 0; k < 9; k++) {
			const x = -0.395 + k * 0.099;
			plain(
				out,
				f,
				[x - 0.031, x + 0.031],
				[y, y + (next() < 0.5 ? 0.12 : 0.16)],
				z + 0.012,
				bright(colours[Math.floor(next() * colours.length)]!, k),
			);
		}
		plain(
			out,
			f,
			[-0.44, 0.44],
			[y - 0.035, y - 0.01],
			z + 0.016,
			bright([0.47, 0.5, 0.51]),
		);
	}
	plain(out, f, [0.17, 0.42], [0.62, 0.9], z, {
		stuff: "dark",
		tint: [0.12, 0.12, 0.12],
	});
	plain(
		out,
		f,
		[0.21, 0.38],
		[0.8, 0.86],
		z + 0.004,
		bright([0.42, 0.52, 0.44]),
	);
	plain(out, f, [-0.4, 0.4], [0.2, 0.42], z, {
		stuff: "dark",
		tint: [0.1, 0.1, 0.1],
	});
	plain(out, f, [-0.45, 0.45], [h - 0.1, h - 0.02], z, {
		...body,
		tint: toned(body.tint, 0.86),
	});
}

/** A small shop: a counter with goods on it in steps, under a roof that stands out. */
export function kiosk(out: Built, f: Frame, seen: Era, seed: number) {
	const next = randomOf(73, seed);
	const old = seen === "1900" || seen === "1950";
	const wall: Of = old
		? { stuff: "planks", tint: [0.45, 0.38, 0.3], seed: 137 }
		: {
				stuff: "paint",
				tint: seen === "1980" ? [0.62, 0.61, 0.56] : [0.35, 0.36, 0.37],
				seed: 138,
			};
	const [w, d, h] = [1.3, 0.75, 2.4];
	const front = d - 0.2;
	board(out, f, [-w, 0, -d], [w, h, -d + 0.05], wall, {
		but: "td",
		laid: true,
	});
	for (const s of [-1, 1])
		board(
			out,
			f,
			[s < 0 ? -w : w - 0.05, 0, -d + 0.05],
			[s < 0 ? -w + 0.05 : w, h, front],
			wall,
			{ but: "tdb", laid: true },
		);
	board(out, f, [-w + 0.05, 0, front - 0.05], [w - 0.05, 0.86, front], wall, {
		but: "tdblr",
		laid: true,
	});
	board(out, f, [-w - 0.06, h, -d - 0.05], [w + 0.06, h + 0.09, d + 0.1], {
		...wall,
		stuff: old ? "timber" : "paint",
	});
	// Its inside, and the lamp in it.
	const dim: Of = { stuff: "paint", tint: [0.45, 0.43, 0.39], seed: 139 };
	plain(out, f, [-w + 0.05, w - 0.05], [0.86, h], -d + 0.056, dim);
	board(
		out,
		f,
		[-0.7, h - 0.05, -0.1],
		[0.7, h - 0.004, 0.02],
		{ stuff: "lamp", tint: [0.66, 0.65, 0.6], seed: 252 },
		{ but: "t" },
	);
	plain(
		out,
		f,
		[-w, w],
		[h - 0.28, h - 0.02],
		front + 0.03,
		bright(old ? [0.55, 0.5, 0.42] : lineOf(seed)),
	);
	const goods: readonly Rgb[] = [
		[0.6, 0.56, 0.48],
		[0.5, 0.34, 0.3],
		[0.33, 0.42, 0.5],
		[0.62, 0.52, 0.34],
		[0.38, 0.47, 0.38],
		[0.68, 0.67, 0.63],
	];
	for (let r = 0; r < 3; r++) {
		const [y, z] = [0.86 + r * 0.15, front + 0.14 - r * 0.2];
		board(
			out,
			f,
			[-w + 0.05, y - 0.03, z - 0.2],
			[w - 0.05, y, z],
			{ ...wall, stuff: "timber" },
			{ but: "lrb" },
		);
		for (let x = -w + 0.1; x < w - 0.18;) {
			const wide = 0.09 + 0.09 * next();
			board(
				out,
				f,
				[x, y, z - 0.15],
				[x + wide - 0.012, y + 0.05 + 0.08 * next(), z - 0.02],
				{
					stuff: "paint",
					tint: goods[Math.floor(next() * goods.length)]!,
					seed: 140,
				},
				{ but: "db" },
			);
			x += wide;
		}
	}
	// Papers in a rack below them.
	for (let k = 0; k < 6; k++)
		plain(
			out,
			f,
			[-1.05 + k * 0.36, -0.77 + k * 0.36],
			[0.42, 0.78],
			front + 0.012,
			{ stuff: "lettered", tint: [0.66, 0.65, 0.6], seed: 96 + k },
		);
}

/** A barrow for luggage on two wheels, with trunks on it. */
export function cart(out: Built, f: Frame, seed: number) {
	const wood: Of = { stuff: "timber", tint: [0.41, 0.33, 0.25], seed: 141 };
	const iron: Of = { stuff: "iron", tint: [0.24, 0.24, 0.24], seed: 142 };
	const [bed, r] = [0.56, 0.36];
	board(out, f, [-0.75, bed - 0.05, -0.32], [0.75, bed, 0.32], {
		...wood,
		stuff: "planks",
	});
	for (const s of [-1, 1]) {
		const z = s * 0.37;
		ribbon(
			out,
			f,
			bow(
				[0, r, z],
				[
					[1, 0, 0],
					[0, 1, 0],
				],
				r,
				0,
				2 * Math.PI,
				16,
			),
			0.05,
			[0, 0, 1],
			iron,
		);
		for (let k = 0; k < 5; k++) {
			const a = (k / 5) * Math.PI;
			const [c, n] = [Math.cos(a) * r * 0.98, Math.sin(a) * r * 0.98];
			bar(out, f, [-c, r - n, z], [c, r + n, z], 0.03, 0.03, wood, [0, 0, 1]);
		}
		bar(
			out,
			f,
			[0.7, bed - 0.06, s * 0.24],
			[1.05, bed + 0.24, s * 0.24],
			0.045,
			0.045,
			wood,
		);
		board(
			out,
			f,
			[-0.68, 0, s * 0.24 - 0.025],
			[-0.63, bed - 0.05, s * 0.24 + 0.025],
			wood,
			{ but: "td" },
		);
	}
	swept(
		out,
		f,
		[
			[0, r, -0.4],
			[0, r, 0.4],
		],
		rounded(0.05, 6),
		iron,
		{ ends: true },
	);
	const leather: readonly Rgb[] = [
		[0.42, 0.31, 0.22],
		[0.3, 0.25, 0.21],
		[0.45, 0.4, 0.31],
	];
	const trunk = (x: number, y: number, z: number, [a, b, c]: V, k: number) => {
		const own: Of = {
			stuff: "paint",
			tint: leather[(seed + k) % 3]!,
			seed: 143,
		};
		board(
			out,
			f,
			[x - a / 2, y, z - c / 2],
			[x + a / 2, y + b, z + c / 2],
			own,
			{ but: "d" },
		);
		for (const s of [-0.28, 0.28])
			board(
				out,
				f,
				[x + s * a - 0.02, y, z - c / 2 - 0.007],
				[x + s * a + 0.02, y + b + 0.007, z + c / 2 + 0.007],
				wood,
				{ but: "dlr" },
			);
	};
	trunk(-0.28, bed, 0, [0.8, 0.36, 0.5], 0);
	trunk(0.42, bed, 0.02, [0.5, 0.27, 0.42], 1);
	trunk(-0.22, bed + 0.368, 0.01, [0.6, 0.2, 0.4], 2);
}

/** So far a train's doors are from one another. */
const EACH = 4.87;
/** Gates along an edge as high as a waist, or a wall of glass: housings, and between them doors that are shut. They stand along the frame's x from one end to the other, the rails before them. */
export function gated(
	{ shape, panes }: Made,
	f: Frame,
	[from, to]: P,
	wall: boolean,
	seed: number,
) {
	const many = Math.max(1, Math.floor((to - from) / EACH));
	const first = (from + to) / 2 - (many * EACH) / 2;
	const [high, open] = [wall ? 2.35 : 1.28, wall ? 1.15 : 1.35];
	const body: Of = { stuff: "paint", tint: [0.6, 0.61, 0.61], seed: 144 };
	const own: Of = { ...body, tint: lineOf(seed) };
	for (let k = 0; k < many; k++) {
		const middle = first + (k + 0.5) * EACH;
		for (const s of [-1, 1]) {
			const [a, b] =
				s < 0
					? [middle - EACH / 2, middle - open]
					: [middle + open, middle + EACH / 2];
			if (wall) {
				board(shape, f, [a!, 0, -0.1], [b!, 0.42, 0.1], body, { but: "d" });
				plain(panes, f, [a! + 0.05, b! - 0.05], [0.42, high], 0, PANE);
				for (const x of [a! + 0.03, b! - 0.03])
					board(
						shape,
						f,
						[x - 0.03, 0.42, -0.05],
						[x + 0.03, high, 0.05],
						body,
						{ but: "td" },
					);
			} else {
				board(shape, f, [a!, 0, -0.12], [b!, high, 0.12], body, { but: "d" });
				board(
					shape,
					f,
					[a! - 0.001, high - 0.16, -0.123],
					[b! + 0.001, high - 0.1, 0.123],
					own,
					{ but: "td" },
				);
			}
			// The leaf of its door.
			const [c, e] =
				s < 0
					? [middle - open, middle - 0.008]
					: [middle + 0.008, middle + open];
			board(shape, f, [c!, 0.02, -0.025], [e!, wall ? 0.3 : 0.55, 0.025], body);
			plain(
				panes,
				f,
				[c! + 0.03, e! - 0.03],
				[wall ? 0.3 : 0.55, high - 0.05],
				0,
				PANE,
			);
			for (const x of [c! + 0.02, e! - 0.02])
				board(
					shape,
					f,
					[x - 0.02, wall ? 0.3 : 0.55, -0.02],
					[x + 0.02, high - 0.05, 0.02],
					body,
					{ but: "td" },
				);
			if (!wall)
				board(
					shape,
					f,
					[c!, high - 0.05, -0.025],
					[e!, high - 0.01, 0.025],
					body,
				);
		}
	}
	if (wall)
		board(
			shape,
			f,
			[first, high, -0.13],
			[first + many * EACH, high + 0.32, 0.13],
			own,
		);
}
