/** What is built into the house, or stands in more than one of its rooms. */
import type { StuffName } from "../../../../parts/household/kinds";
import {
	board,
	from,
	oneOf,
	put,
	type Board,
	type Pane,
	type Put,
} from "../layout";

/** Floorboards from wall to wall and between two places along the way, their faces `down` below it. */
export function boarded(
	[start, end]: readonly [number, number],
	left: number,
	right: number,
	down: number,
): Put[] {
	const out: Put[] = [];
	for (let y = start + 450, row = 0; y - 450 < end; y += 900, row++)
		for (let x = -left + 910 - (row % 2) * 610; x - 910 < right; x += 1820)
			out.push(
				put("H01_floorboards", x, y, -down - 11.4, 0, { cut: [start, end] }),
			);
	return out;
}
/** So far a window's frame stands out of the wall: it covers the edge of the hole. */
const PROUD = 6;
/** A window as high as a door in the wall to the right, its middle at `y`. */
export const frenched = (right: number, y: number, floor: number): Put =>
	put("H06_french_window", right + 50 - PROUD, y, floor, -90);
/** The window in the wall to the right, its middle at `y` and its sill `low` over the way; and the light through it. */
export const windowed = (right: number, y: number, low: number): Put[] => [
	put("H05_window", right + 50 - PROUD, y, low, -90),
];
/** One without a sill, for curtains to hang straight down before it. */
export const sillless = (right: number, y: number, low: number): Put[] =>
	windowed(right, y, low).map((one) => ({ ...one, without: ["sill"] }));
export const lightOf = (y: number, low: number, clear = 0.85): Pane => ({
	wall: "right",
	from: y - 580,
	to: y + 580,
	low: low + 20,
	high: low + 980,
	bars: 1,
	clear,
});
/** Curtains before it, drawn half aside, on a rail. */
export const curtained = (
	right: number,
	y: number,
	high: number,
	apart = 500,
): Put[] => [
	put("H07_curtain_rail", right - 62, y, high, -90),
	...[-1, 1].map((side) =>
		put("P04_sheer_curtain", right - 74, y + side * apart, high - 35, -90, {
			sways: "hung",
		}),
	),
];

/** Other covers for a book. */
const covers: readonly StuffName[] = [
	"book-cloth",
	"print-green",
	"tan",
	"linen",
	"felt",
	"box-cloth",
	"card",
	"cushion-red",
	"print-dark",
	"hanky",
	"kraft",
	"brown-leather",
	"upholstery",
];
export const covered = (random: () => number) => ({
	"book-cloth": oneOf(random, covers),
});
/** Set up on its foot, its back to who comes: a thing that lies flat in its file. */
const UPRIGHT = [1, 1, 1, 120] as const;
/** Books side by side on a shelf, from `x` to `to`, under a board `tall` above; the row may stop short. */
export function booksOn(
	random: () => number,
	x: number,
	to: number,
	y: number,
	z: number,
	tall: number,
): Put[] {
	const out: Put[] = [];
	const end = random() < 0.4 ? to - (to - x) * from(random, 0.15, 0.4) : to;
	let at = x + 2;
	while (at < end - 30) {
		const kind = random();
		const deep = y + from(random, -5, 6);
		if (kind < 0.13 && tall > 215) {
			out.push(
				put("D08_picture_book_closed", at, deep + 16, z + 105, 0, {
					tilt: UPRIGHT,
				}),
			);
			at += 10.6;
		} else if (kind < 0.18 && at < end - 110 && tall > 320) {
			out.push(put("S20_file_box", at + 51, deep + 24, z));
			at += 102;
		} else {
			out.push(
				put("S07_book_closed", at, deep, z + 98, 0, {
					tilt: UPRIGHT,
					as: covered(random),
				}),
			);
			at += 28.6;
		}
	}
	return out;
}
/** Books that lie one on the other. */
export const pile = (
	random: () => number,
	count: number,
	x: number,
	y: number,
	turn: number,
): Put[] =>
	Array.from({ length: count }, (_, i) =>
		put(
			"S07_book_closed",
			x + from(random, -5, 5),
			y + from(random, -5, 5),
			i * 28.2,
			turn + from(random, -9, 9),
			{ as: covered(random) },
		),
	);

/** A table on four legs, between two places along the way and `high` over the floor, or over what lies `on` it. */
export function tabled(
	stuff: StuffName,
	[from, to]: readonly [number, number],
	[left, right]: readonly [number, number],
	high: number,
	on = 0,
): Board[] {
	const [leg, off, thick] = [44, 34, 28];
	return [
		board(stuff, [left, from, -thick], [right, to, 0], { edge: 4, along: "y" }),
		...[left + off, right - off - leg].flatMap((x) => [
			...[from + off, to - off - leg].map((y) =>
				board(stuff, [x, y, on - high], [x + leg, y + leg, -thick], {
					edge: 4,
					along: "z",
				}),
			),
			board(
				stuff,
				[x + 12, from + off + leg, -thick - 58],
				[x + 32, to - off - leg, -thick],
				{ along: "y" },
			),
		]),
	];
}
/** The covers of a bag of little balls that leans on a table there. */
type Covers = Put["as"];
/** So far from the table's end the middle of the bag is. */
const BAG = 284;
/** A bag up to a table that begins at `y`, or with `down` from one that ends there: one walks over it. */
export const bagged = (
	y: number,
	floor: number,
	down: boolean,
	as?: Covers,
): Put =>
	put(
		"L32_bean_cushion",
		0,
		y + (down ? BAG : -BAG),
		floor,
		down ? 180 : 0,
		as && { as },
	);
/** A blanket that has slid down over it. */
export const slid = (
	y: number,
	floor: number,
	down: boolean,
	as?: Covers,
): Put => ({ ...bagged(y, floor, down, as), file: "P11_lap_blanket" });
