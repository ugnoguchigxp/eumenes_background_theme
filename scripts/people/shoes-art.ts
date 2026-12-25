/**
 * The picture on a pair of shoes. Across: from heel to toe by station, or round a boot's leg.
 * Down: first the upper, unrolled from one edge of the sole over the ridge to the other; then the
 * sole's side, two patches of plain colour, and a boot's leg.
 */
import { mixed, type Point } from "./extras-mesh";
import type { Art } from "./piece";
import {
	type Brush,
	brush,
	type Colours,
	type Paint,
	STATIONS,
	laceOf,
	uppers,
} from "./shoes-uppers";

/** The stations between which the foot comes out. */
export const OPEN = [2, 9] as const;
export const SOLE: Point = [0.62, 0.74];
export const LINING: Point = [0.25, 0.81];
export const TONGUE: Point = [0.65, 0.81];
export const LACE: Point = [0.92, 0.81];
/** A boot's leg: top and bottom. */
export const SHAFT: Point = [0.853, 0.995];

const SIZE = 512;
function soles(on: Paint, b: Brush, kind: string, c: Colours) {
	const [top, bottom] = SOLE;
	const deep = (f: number) => top + (bottom - top) * f;
	on.fillStyle = c.trim;
	on.fillRect(0, (top - 0.012) * SIZE, SIZE, (bottom - top + 0.012) * SIZE);
	on.fillStyle = mixed(c.trim, "#1a1412", 0.55);
	on.fillRect(0, (bottom + 0.004) * SIZE, SIZE, 0.022 * SIZE);
	const across = (f: number, wide: number, dash?: number[]) =>
		b.line(
			[
				[0, deep(f)],
				[19, deep(f)],
			],
			c.soleInk,
			wide,
			dash,
		);
	across(0.03, 3);
	const band = (from: number) => {
		on.fillStyle = mixed(c.trim, "#2a2220", 0.45);
		on.fillRect(0, deep(from) * SIZE, SIZE, (bottom - deep(from)) * SIZE);
		across(from, 2);
	};
	const notches = (every: number, from: number, to: number) => {
		for (let i = 0.6; i < 19; i += every)
			b.line(
				[
					[i, deep(from)],
					[i + every * 0.15, deep(to)],
				],
				c.soleInk,
				4,
			);
	};
	if (kind === "sneakers" || kind === "slipOns") across(0.55, 2);
	if (kind === "runners") {
		band(0.74);
		b.line(
			[
				[0, deep(0.3)],
				[5, deep(0.55)],
				[10, deep(0.35)],
				[15, deep(0.55)],
				[19, deep(0.2)],
			],
			c.soleInk,
			2.4,
		);
	}
	if (kind === "workBoots") {
		across(0.16, 2, [5, 4]);
		band(0.6);
		notches(1.3, 0.66, 1);
	}
	if (/leather|loafers|ankle|tall|flats/.test(kind)) {
		band(kind === "flats" ? 0.6 : 0.45);
		b.line(
			[
				[5.2, deep(0.1)],
				[5.6, deep(1)],
			],
			c.soleInk,
			3,
		);
	}
	if (kind === "zori") {
		// Plaited straw: its cords slant round the edge.
		for (const f of [0.34, 0.66]) across(f, 2);
		notches(0.42, 0.03, 1);
	}
	if (kind === "sandals") {
		band(0.68);
		across(0.3, 2);
	}
}

/** A boot's leg: round it from the back over the outer side, the front and the inner side. */
function legs(on: Paint, b: Brush, kind: string, c: Colours) {
	const [top, bottom] = SHAFT;
	const deep = (f: number) => top + (bottom - top) * f;
	const at = (u: number) => u * (STATIONS - 1);
	const seam = (u: number, from: number, to: number, wide = 2) =>
		b.line(
			[
				[at(u), deep(from)],
				[at(u), deep(to)],
			],
			c.ink,
			wide,
		);
	on.fillStyle = c.main;
	on.fillRect(0, (top - 0.01) * SIZE, SIZE, SIZE);
	if (kind === "ankleBoots") {
		for (const u of [0.25, 0.75]) {
			const gore: Point[] = [
				[at(u - 0.085), deep(0)],
				[at(u + 0.085), deep(0)],
				[at(u + 0.02), deep(0.85)],
				[at(u - 0.02), deep(0.85)],
			];
			b.fill(gore, mixed(c.main, "#1c1310", 0.4));
			b.line([...gore, gore[0]!], c.ink, 2.2);
		}
		seam(0.5, 0, 1);
		seam(0.015, 0, 0.45, 8);
		seam(0.985, 0, 0.45, 8);
	}
	if (kind === "workBoots") {
		on.fillStyle = mixed(c.main, "#20140f", 0.25);
		on.fillRect(0, top * SIZE, SIZE, 0.2 * (bottom - top) * SIZE);
		b.line(
			[
				[0, deep(0.2)],
				[19, deep(0.2)],
			],
			c.ink,
			2.4,
		);
		on.fillStyle = mixed(c.main, "#20140f", 0.35);
		on.fillRect(0.45 * SIZE, deep(0) * SIZE, 0.1 * SIZE, SIZE);
		for (const u of [0.43, 0.57]) seam(u, 0, 1, 3);
		for (let n = 0; n < 4; n++)
			for (const [p, q] of [
				[0.44, 0.56],
				[0.56, 0.44],
			] as const) {
				const cross: Point[] = [
					[at(p), deep(0.24 + n * 0.21)],
					[at(q), deep(0.38 + n * 0.21)],
				];
				b.line(cross, "#1d1512", 9);
				b.line(cross, laceOf(kind, c), 5.4);
			}
		for (const [u, wide] of [
			[0.3, 7],
			[0.7, 7],
		] as const)
			b.line(
				[
					[at(u), deep(0.32)],
					[at(u + 0.012), deep(0.8)],
				],
				c.shine,
				wide,
			);
		seam(0.14, 0.2, 1);
		seam(0.86, 0.2, 1);
	}
	if (kind === "tallBoots") {
		b.line(
			[
				[at(0.37), deep(0.16)],
				[at(0.38), deep(0.5)],
			],
			c.shine,
			7,
		);
		b.line(
			[
				[0, deep(0.06)],
				[19, deep(0.06)],
			],
			c.ink,
			2.4,
		);
		seam(0.76, 0.06, 1);
		b.line(
			[
				[at(0.4), deep(0.84)],
				[at(0.5), deep(0.89)],
				[at(0.57), deep(0.87)],
			],
			c.ink,
			0.9,
		);
		b.line(
			[
				[at(0.45), deep(0.93)],
				[at(0.56), deep(0.95)],
			],
			c.ink,
			0.8,
		);
	}
}

/** A leather sole is dark, whatever the second colour of the outfit. */
const soled = (kind: string, main: string, trim: string) =>
	/leather|loafers|Boots|flats/.test(kind) &&
	Number.parseInt(trim.slice(3, 5), 16) > 110
		? mixed(main, "#171012", 0.6)
		: trim;

export function shoeArt(kind: string, main: string, second: string): Art {
	const trim = soled(kind, main, second);
	return {
		key: `shoe:${kind}:${main}:${trim}`,
		width: SIZE,
		height: SIZE,
		draw: (on) => {
			const dark = Number.parseInt(main.slice(3, 5), 16) < 60;
			const c: Colours = {
				main,
				trim,
				// Seams on a black shoe show light.
				ink: mixed(main, dark ? "#d8d4d8" : "#190e0b", dark ? 0.3 : 0.66),
				shine: mixed(main, "#fffaf2", dark ? 0.5 : 0.42),
				soleInk: mixed(trim, "#190e0b", 0.55),
			};
			const b = brush(on);
			on.lineCap = "round";
			on.lineJoin = "round";
			on.fillStyle = main;
			on.fillRect(0, 0, SIZE, SIZE);
			uppers[kind]?.(b, c);
			// A seam just above the sole.
			if (kind !== "sandals" && kind !== "zori")
				b.both(
					[
						[0, 0.09],
						[19, 0.09],
					],
					c.ink,
					1.6,
				);
			soles(on, b, kind, c);
			on.fillStyle = mixed(main, "#1d1512", 0.3);
			on.fillRect(0, 0.775 * SIZE, SIZE / 2, 0.07 * SIZE);
			on.fillStyle = mixed(main, "#f4efe6", 0.12);
			on.fillRect(SIZE / 2, 0.775 * SIZE, SIZE / 2, 0.07 * SIZE);
			on.fillStyle = laceOf(kind, c);
			on.fillRect(0.84 * SIZE, 0.775 * SIZE, 0.16 * SIZE, 0.07 * SIZE);
			legs(on, b, kind, c);
			on.setLineDash([]);
		},
	};
}
