/** Locks drawn one by one over the mass: tufts that stand off the head, and a smooth sweep over the brow. */
import type { Hairdo } from "./hair";
import { through, waved } from "./hair-flow";
import { dirOf, type Skull } from "./hair-head";
import type { Solids } from "./hair-mesh";

/** A place a lock passes: down from the top, round from the front, millimetres off the skin. */
type Stop = [down: number, round: number, off: number];
interface Tress {
	wide: number;
	thick: number;
	strip: number;
	/** Metres to either side, and from crest to crest. */
	wave?: number;
	line: number;
}

/** One lock through its stops; it grows only where hair does. */
function tress(
	solids: Solids,
	skull: Skull,
	how: Hairdo,
	stops: Stop[],
	as: Tress,
) {
	const [down, round] = stops[0]!;
	if (skull.within(dirOf(down, round), how) < 0) return;
	const places = stops.map(([d, r, off]) =>
		skull.at(dirOf(d, r), (off * (1 + 0.3 * how.full)) / 1000),
	);
	const path = through(skull, places, 14);
	solids.lock(
		as.wave ? waved(skull, path, as.wave, 0.085, as.strip * 2.1) : path,
		{
			wide: as.wide * (1 + 0.15 * how.full),
			thick: as.thick,
			root: 0.7,
			full: 1.8,
			strip: as.strip,
			line: as.line,
		},
	);
}

export interface Tufts {
	/** Where the parting is, in degrees round from the front. */
	part: number;
	/** How unlike one another the tufts are, how far their ends turn out, and how they wave. */
	rough: number;
	flick: number;
	wave: number;
	/** How far down the face the locks of the brow reach, in degrees from the top. */
	brow: number;
}

/**
 * Separate tufts that stand well off the head: parted over the brow so that the forehead shows,
 * turned out at the ears and the nape, with points all round the outline.
 */
export function tousled(
	solids: Solids,
	skull: Skull,
	how: Hairdo,
	as: Tufts,
	next: () => number,
) {
	const flip = how.part < 0 ? -1 : 1;
	const part = as.part * flip;
	const off = () => (next() - 0.5) * as.rough;
	let strip = 0;
	const lock = (stops: Stop[], wide: number, thick = 0.012) => {
		const moved = stops.map(([down, round, lift], i): Stop =>
			i
				? [down + off() * 8, round + off() * 12, lift + off() * 9]
				: [down, round, lift],
		);
		tress(solids, skull, how, moved, {
			wide: wide * 1.25,
			thick,
			strip: strip++,
			wave: as.wave,
			line: 0.4,
		});
	};
	const low = as.brow + how.fringe * 9;
	const fall = how.long * 13;
	// Over the brow, from the parting out to either temple.
	for (const s of [1, -1]) {
		lock(
			[
				[20, part, 10],
				[38, part + s * 16, 36],
				[low - 14, part + s * 36, 24],
				[low, part + s * 58, 20],
				[low + 4, part + s * 74, 24 + as.flick],
			],
			0.04,
		);
		lock(
			[
				[14, part - s * 8, 10],
				[30, part + s * 34, 40],
				[52, part + s * 62, 26],
				[low + 8, part + s * 76, 20],
				[low + 14, part + s * 90, 20 + as.flick],
			],
			0.042,
		);
		// Short ones that break the line of the hair over the brow.
		for (const [from, reach] of [
			[22, 10],
			[44, 4],
		] as const)
			lock(
				[
					[34, part + s * from, 10],
					[48, part + s * (from + 7), 22],
					[low - 16 + reach, part + s * (from + 17), 16],
				],
				0.026,
				0.01,
			);
		// Before, over and behind the ear.
		for (const [round, end] of [
			[56, 92],
			[84, 86],
			[108, 108],
		]) {
			lock(
				[
					[32, s * round!, 14],
					[54, s * (round! + 6), 24],
					[end! - 14 + fall / 2, s * (round! + 6), 19],
					[end! + fall, s * (round! + 14), 17 + as.flick],
				],
				0.033,
			);
		}
	}
	for (const round of [132, 156, 180, 204, 228])
		lock(
			[
				[30, round - 10, 16],
				[62, round, 26],
				[94, round + 6, 18],
				[118 + fall, round - 4, 18 + as.flick * 1.4],
			],
			0.038,
		);
	// From the crown all round, under the light.
	for (let k = 0; k < 7; k++) {
		const round = 64 + k * 39;
		lock(
			[
				[5, round - 30, 12],
				[24, round, 37],
				[44, round + 18, 31],
				[62, round + 30, 16 + as.flick],
			],
			0.04,
		);
	}
}

/**
 * Broad smooth locks from a parting aslant over the brow to the far temple, and a few to the near
 * one. No strand comes down to the eyes unless the fringe is asked long.
 */
export function swept(solids: Solids, skull: Skull, how: Hairdo, lift: number) {
	const flip = how.part < 0 ? -1 : 1;
	const part = 30 * flip;
	const lower =
		how.fringe > 0.5 ? (how.fringe - 0.5) * 36 : Math.min(0, how.fringe) * 8;
	const off = lift * 1000;
	const side = (s: number, k: number, reach: number[], down: number[]) =>
		tress(
			solids,
			skull,
			how,
			[
				[24 + 3 * k, part, 5],
				[down[0]! + 4 * k, part + s * (reach[0]! + 3 * k), off],
				[down[1]! + 5 * k + lower, part + s * (reach[1]! + 3 * k), off],
				[down[2]! + 4 * k + lower, part + s * (reach[2]! + 2 * k), off * 0.55],
			],
			{ wide: 0.038, thick: 0.009, strip: k + (s > 0 ? 0 : 2), line: 0.3 },
		);
	for (let k = 0; k < 4; k++) side(-flip, k, [22, 46, 68], [40, 54, 70]);
	for (let k = 0; k < 2; k++) side(flip, k, [13, 30, 48], [44, 62, 80]);
}
