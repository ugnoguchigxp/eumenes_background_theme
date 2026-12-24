import { randomOf } from "../random";
import { across, add, cross, scale, sub, unit, type V } from "../vector";
import { beam, tube, type Works } from "../works/shape";

/** Metres that a rope over the way hangs lower in its middle than at its ends. */
export const SLACK = 0.3;

/**
 * A thick rope of straw along `at` (from 0 to 1): three strands laid round one another, `turns` times in all. `radius`:
 * of the whole rope there.
 */
export function ropeAlong(
	out: Works,
	at: (t: number) => V,
	{
		radius,
		turns,
		parts,
	}: { radius: (t: number) => number; turns: number; parts: number },
) {
	for (let strand = 0; strand < 3; strand++)
		tube(
			out,
			Array.from({ length: parts + 1 }, (_, k) => {
				const t = k / parts;
				const way = unit(sub(at(t + 0.002), at(t - 0.002)));
				// (Two directions square to it that turn with it, and not by themselves.)
				const side = unit(cross(way, [0, 1, 0]));
				const up = cross(side, way);
				const turn = 2 * Math.PI * (turns * t + strand / 3);
				const own = radius(t);
				const middle = add(
					add(at(t), side, Math.cos(turn) * own * 0.46),
					up,
					Math.sin(turn) * own * 0.46,
				);
				return [middle, own * 0.56] as const;
			}),
			{ stuff: "rope", shade: 1.02, seed: strand, sides: 7, lump: 0.05 },
		);
}

/** What hangs from a rope: where, which way it faces, and whether it is folded paper or a tuft of straw. */
export type Streamer = { at: V; facing: V; paper: boolean };
const PAPER = { wide: 0.12, tall: 0.135, falls: 4 } as const;
export function streamersOn(
	out: Works,
	all: readonly Streamer[],
	seed: number,
	size = 1,
) {
	const random = randomOf(seed, 449);
	for (const { at, facing, paper } of all) {
		const side = unit(cross([0, 1, 0], facing));
		if (!paper) {
			// Straw, bound at its head and spreading below.
			const [u, w] = across([0, -1, 0]);
			for (let k = 0; k < 5; k++) {
				const turn = (k / 5) * 2 * Math.PI + 0.17 * k;
				// (No two of them are as thick.)
				const thick = size * (1 + 0.09 * k);
				const lean = add(scale(u, Math.cos(turn)), w, Math.sin(turn));
				tube(
					out,
					[
						[
							add(add(at, [0, 1, 0], 0.03 - 0.004 * k), lean, 0.0115 * size),
							0.0135 * thick,
						],
						[
							add(add(at, [0, -1, 0], 0.12 * size), lean, 0.012 * size),
							0.0145 * thick,
						],
						[
							add(
								add(at, [0, -1, 0], (0.42 - 0.013 * k) * size),
								lean,
								0.045 * size,
							),
							0.012 * size,
						],
					],
					{ stuff: "rope", shade: 1.08, seed: k, sides: 5 + (k % 3) },
				);
			}
			continue;
		}
		// Paper cut and folded: each piece hangs from the last one's side, as lightning goes.
		const way = random() < 0.5 ? 1 : -1;
		const sway = 0.12 * (random() - 0.5);
		for (let k = 0; k < PAPER.falls; k++) {
			const shift = way * (k - 1.2) * PAPER.wide * 0.48 * size;
			const tilt = way * (k % 2 ? 0.16 : -0.1) + sway;
			const down = unit(add([0, -1, 0], side, tilt));
			const from = add(
				add(
					add(at, side, shift),
					[0, -1, 0],
					0.02 + k * PAPER.tall * 0.86 * size,
				),
				facing,
				0.02 + 0.013 * (k % 2) + 0.004 * k,
			);
			beam(
				out,
				from,
				add(from, down, PAPER.tall * size),
				[PAPER.wide * size, 0.004],
				{
					stuff: "plaster",
					shade: 1.13,
					seed: 1,
					up: side,
				},
			);
		}
	}
}
