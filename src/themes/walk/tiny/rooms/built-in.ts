/** What is built into the house, or stands in more than one of its rooms. */
import type { StuffName } from "../../../../parts/household/kinds";
import {
	board,
	END,
	from,
	oneOf,
	put,
	START,
	type Board,
	type Pane,
	type Put,
} from "../layout";

/** Floorboards from wall to wall, their faces `down` below the way. */
export function boarded(left: number, right: number, down: number): Put[] {
	const out: Put[] = [];
	for (let y = START + 450, row = 0; y - 450 < END; y += 900, row++)
		for (let x = -left + 910 - (row % 2) * 610; x - 910 < right; x += 1820)
			out.push(put("H01_floorboards", x, y, -down - 11.4, 0, { cut: true }));
	return out;
}
/** The window in the wall to the right, its middle at `y` and its sill `low` over the way; and the light through it. */
export const windowed = (right: number, y: number, low: number): Put[] => [
	put("H05_window", right + 50, y, low, -90),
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

/** A low shelf on legs before the wall at the end: one goes on under it, where it is `under` high. */
export function legged(
	stuff: StuffName,
	left: number,
	right: number,
	deep: number,
	under: number,
	high: number,
): Board[] {
	const [front, back] = [END - deep, END - 4];
	const [thick, leg] = [18, 34];
	const shelf = (z: number) =>
		board(stuff, [-left, front, z], [right, back, z + thick], { edge: 2 });
	return [
		shelf(under),
		shelf(high - thick),
		...[-left, right - thick].map((x) =>
			board(stuff, [x, front, under + thick], [x + thick, back, high - thick], {
				edge: 2,
				along: "z",
			}),
		),
		board(
			stuff,
			[-left + thick, back - 8, under + thick],
			[right - thick, back, high - thick],
			{ along: "x" },
		),
		...[-left + 26, right - 26 - leg].flatMap((x) =>
			[front + 22, back - 22 - leg].map((y) =>
				board(stuff, [x, y, 0], [x + leg, y + leg, under], {
					edge: 5,
					along: "z",
				}),
			),
		),
	];
}
/**
 * Shelves from wall to wall at the end, with a board at the height of the way: one goes on between the books, where a
 * few of them are missing. The ways between its uprights are `wide`, and one from board to board is `tall`.
 */
export function shelved(
	random: () => number,
	{ left, right, drop }: { left: number; right: number; drop: number },
	high: number,
	deep = 236,
): { boards: Board[]; puts: Put[] } {
	const [half, tall, thick] = [165, 262, 18];
	// (Up to the wall and a little into it: there is a hole in it.)
	const [front, back] = [END - deep, END + 2];
	const uprights = [-half - thick, half];
	while (uprights[0]! - 420 > -left) uprights.unshift(uprights[0]! - 418);
	while (uprights.at(-1)! + 420 < right) uprights.push(uprights.at(-1)! + 418);
	const levels = [0];
	while (levels[0]! - tall - thick > -drop + 40)
		levels.unshift(levels[0]! - tall - thick);
	while (levels.at(-1)! + tall < high)
		levels.push(levels.at(-1)! + tall + thick);
	const [first, last] = [uprights[0]!, uprights.at(-1)! + thick];
	const boards = [
		...uprights.map((x) =>
			board("oak", [x, front, -drop], [x + thick, back, levels.at(-1)!], {
				edge: 1.5,
				along: "z",
			}),
		),
		...levels.flatMap((z) =>
			uprights
				.slice(1)
				.map((x, i) =>
					board(
						"oak",
						[uprights[i]! + thick, front + 3, z - thick],
						[x, back, z - 0.4],
						{ edge: 1.5, along: "x" },
					),
				),
		),
		...[
			[first, -half],
			[half, last],
		].map(([x, to]) =>
			board("oak", [x!, back - 6, -drop], [to!, back, levels.at(-1)!], {
				along: "x",
			}),
		),
		// (Over and under the one that one goes through there is a back too.)
		board("oak", [-half, back - 6, tall], [half, back, levels.at(-1)!], {
			along: "x",
		}),
	];
	const puts = uprights.slice(1).flatMap((x, i) =>
		levels.slice(0, -1).flatMap((z) => {
			const [near, far] = [uprights[i]! + thick, x];
			if (near < 0 && far > 0 && z === 0) return [];
			// (One sees from below what stands high up: no more than the backs.)
			return booksOn(random, near, far, front + 92, z, tall);
		}),
	);
	return { boards, puts };
}
