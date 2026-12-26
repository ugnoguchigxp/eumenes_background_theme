/** Desks on screens with a look of their own: the first there were, and one with a shelf at its foot. */
import type { Flat } from "../../algorithms/solid";
import { roundOf } from "./heap";
import { type Lit, type Sheet, words } from "./sheets";

/** The first desks that were drawn on a screen: windows of black lines on white, on grey, and small pictures to choose. */
export function greyDesk(on: Sheet) {
	const { w, h, u, box, flat } = on;
	const [bar, line] = [u * 0.06, u * 0.007];
	box("lit-grey", 0, [0, 0], [w, h], "wall");
	box("lit-white", 1, [0, h - bar], [w, h]);
	for (const [from, long] of [
		[0.35, 0.5],
		[1.4, 1],
		[2.9, 1.1],
		[4.5, 1.2],
		[6.2, 1.9],
	] as const)
		box(
			"lit-dark",
			2,
			[bar * from, h - bar * 0.7],
			[bar * (from + long), h - bar * 0.32],
		);
	/** White with a line of black round it. */
	const lined = (layer: number, [a, b]: Flat, [c, d]: Flat) => {
		box("lit-dark", layer, [a, b], [c, d]);
		box("lit-white", layer + 1, [a + line, b + line], [c - line, d - line]);
	};
	const name = (layer: number, x: number, y: number, long: number) =>
		box("lit-dark", layer, [x - long / 2, y], [x + long / 2, y + u * 0.018]);
	const window = (layer: number, [a, b]: Flat, [c, d]: Flat) => {
		const head = d - u * 0.062;
		lined(layer, [a, b], [c, d]);
		for (const k of [1, 2, 3])
			box(
				"lit-dark",
				layer + 2,
				[a + 3 * line, head + (k * (d - head)) / 4 - line / 2],
				[c - 3 * line, head + (k * (d - head)) / 4 + line / 2],
			);
		const middle = (a + c) / 2;
		box(
			"lit-white",
			layer + 3,
			[middle - u * 0.12, head + line],
			[middle + u * 0.12, d - line * 1.5],
		);
		name(layer + 4, middle, head + u * 0.02, u * 0.17);
		box("lit-dark", layer + 2, [a, head - line], [c, head]);
		// What it is moved with, up and down.
		box("lit-dark", layer + 2, [c - u * 0.05, b], [c - u * 0.05 + line, head]);
		box(
			"lit-grey",
			layer + 2,
			[c - u * 0.05 + line, b + u * 0.05],
			[c - line, head - u * 0.05],
		);
		return head;
	};
	/** A sheet of paper with a corner turned down, or a folder; and its name. */
	const small = (layer: number, x: number, y: number, isPaper: boolean) => {
		const [p, q] = isPaper ? [u * 0.032, u * 0.085] : [u * 0.055, u * 0.07];
		if (isPaper) {
			lined(layer, [x - p, y], [x + p, y + q]);
			flat("lit-dark", layer + 2, [
				[x + p - u * 0.024, y + q],
				[x + p - u * 0.024, y + q - u * 0.024],
				[x + p, y + q - u * 0.024],
			]);
		} else {
			box("lit-dark", layer, [x - p, y], [x, y + q + u * 0.014]);
			lined(layer, [x - p, y], [x + p, y + q]);
		}
		name(layer, x, y - u * 0.034, u * 0.12);
	};
	const [a, c] = [w * 0.05, w * 0.7];
	const top = window(1, [a, h * 0.3], [c, h * 0.87]);
	const each = (c - a - u * 0.07) / 3;
	for (const [i, isPaper] of [false, false, true, true, false, true].entries())
		small(
			3,
			a + each * ((i % 3) + 0.5),
			top - u * (0.15 + 0.185 * Math.floor(i / 3)),
			isPaper,
		);
	const [e, f] = [w * 0.36, w * 0.86];
	const under = window(7, [e, h * 0.07], [f, h * 0.5]);
	for (let y = under - u * 0.06; y > h * 0.07 + u * 0.03; y -= u * 0.056)
		words(
			on,
			9,
			[e + u * 0.03, y],
			f - e - u * 0.12,
			u * 0.034,
			["lit-dark"],
			0.6 + 0.4 * on.chance(),
		);
	// The disc that all is on, and the bin.
	const x = w - u * 0.095;
	lined(1, [x - u * 0.045, h * 0.76], [x + u * 0.045, h * 0.76 + u * 0.09]);
	box(
		"lit-dark",
		3,
		[x - u * 0.02, h * 0.76 + u * 0.055],
		[x + u * 0.02, h * 0.76 + u * 0.09],
	);
	lined(1, [x - u * 0.032, h * 0.08], [x + u * 0.032, h * 0.08 + u * 0.085]);
	box(
		"lit-dark",
		1,
		[x - u * 0.042, h * 0.08 + u * 0.085],
		[x + u * 0.042, h * 0.08 + u * 0.098],
	);
	for (const k of [-0.7, 0.7])
		box(
			"lit-dark",
			3,
			[x + k * u * 0.016 - line / 2, h * 0.08 + u * 0.015],
			[x + k * u * 0.016 + line / 2, h * 0.08 + u * 0.07],
		);
}

/** One with a thin bar along its top, and a shelf at its foot with a row of small pictures on it. */
export function dockDesk(on: Sheet) {
	const { w, h, u, box, flat, wash } = on;
	box("lit-navy", 0, [0, 0], [w, h], "wall");
	wash("wall", "lit-violet", [w * 0.15, h], [w * 0.6, h * 0.2]);
	wash("wall", "lit-rose", [w, h * 0.05], [w * 0.5, h * 0.6]);
	const bar = u * 0.042;
	box("lit-dark", 1, [0, h - bar], [w, h]);
	for (const [from, long] of [
		[0.6, 0.6],
		[1.8, 1.6],
		[3.9, 1],
		[5.4, 1.2],
		[w / bar - 5.4, 1.1],
		[w / bar - 3.6, 2.8],
	] as const)
		box(
			"lit-white",
			2,
			[bar * from, h - bar * 0.66],
			[bar * (from + long), h - bar * 0.34],
		);
	const rounded = (
		stuff: Lit,
		layer: number,
		[a, b]: Flat,
		[c, d]: Flat,
		round: number,
	) =>
		flat(
			stuff,
			layer,
			roundOf([(a + c) / 2, (b + d) / 2], [c - a, d - b], round, 1),
		);
	/** One with its three buttons at the left of its head. */
	const window = (
		stuff: Lit,
		layer: number,
		[a, b]: Flat,
		[c, d]: Flat,
	): number => {
		rounded(stuff, layer, [a, b], [c, d], u * 0.016);
		const far = u * 0.03;
		for (const [i, colour] of (
			["lit-red", "lit-amber", "lit-green"] as const
		).entries()) {
			const [x, y] = [a + far * (0.9 + 0.8 * i), d - far];
			rounded(
				colour,
				layer + 2,
				[x - u * 0.008, y - u * 0.008],
				[x + u * 0.008, y + u * 0.008],
				u * 0.005,
			);
		}
		return d - far * 2;
	};
	const tall = u * 0.026;
	const [a, b, c, d] = [w * 0.09, h * 0.26, w * 0.66, h * 0.88];
	const side = a + (c - a) * 0.27;
	const top = window("lit-white", 1, [a, b], [c, d]);
	box("lit-sky", 2, [a, b + u * 0.016], [side, d - u * 0.016]);
	for (let i = 0; i < 6; i++)
		words(
			on,
			3,
			[a + tall, top - tall * (1.4 + 2.2 * i)],
			side - a - 2 * tall,
			tall,
			["lit-grey"],
			0.8,
		);
	// Small pictures in rows, with room between them.
	const each = (c - side) / 4;
	for (let i = 0; i < 8; i++) {
		const [x, y] = [
			side + each * ((i % 4) + 0.5),
			top - each * (0.62 + 0.95 * Math.floor(i / 4)),
		];
		box(
			(["lit-blue", "lit-teal", "lit-amber", "lit-rose"] as const)[
				(i * 3) % 4
			]!,
			2,
			[x - each * 0.32, y - each * 0.22],
			[x + each * 0.32, y + each * 0.24],
		);
		box(
			"lit-grey",
			2,
			[x - each * 0.22, y - each * 0.36],
			[x + each * 0.22, y - each * 0.3],
		);
	}
	const [e, f] = [w * 0.5, w * 0.92];
	const under = window("lit-dark", 5, [e, h * 0.17], [f, h * 0.62]);
	for (let y = under - tall; y > h * 0.17 + tall; y -= tall * 1.9)
		words(
			on,
			6,
			[e + tall, y],
			f - e - 2 * tall,
			tall,
			["lit-green", "lit-sky", "lit-grey"],
			0.3 + 0.6 * on.chance(),
		);
	const [icon, many] = [u * 0.072, 9];
	const long = many * icon * 1.2 + icon * 0.2;
	const from = (w - long) / 2;
	rounded(
		"lit-grey",
		1,
		[from, u * 0.016],
		[from + long, u * 0.016 + icon * 1.36],
		u * 0.02,
	);
	const colours = [
		"lit-blue",
		"lit-sky",
		"lit-green",
		"lit-amber",
		"lit-white",
		"lit-rose",
		"lit-violet",
		"lit-red",
		"lit-dark",
	] as const;
	for (const [i, colour] of colours.entries()) {
		const x = from + icon * (0.2 + 1.2 * i);
		const y = u * 0.016 + icon * 0.18;
		rounded(colour, 2, [x, y], [x + icon, y + icon], icon * 0.15);
	}
}
