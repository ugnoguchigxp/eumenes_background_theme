/** A tenugui, the thin cotton cloth of old Japan, on the head: laid over the hair, or twisted and tied round it. */
import { blend } from "./hair-art";
import { dome } from "./hair-dome";
import { through } from "./hair-flow";
import { add, dirOf, mix, type P, type Skull, smooth } from "./hair-head";
import type { Solids } from "./hair-mesh";
import type { Art } from "./piece";
import { lightness } from "./wear-paint";

const SIZE = 256;
/** Dyed cotton: a band along either edge and small dots between, on the thread's own colour. */
export function cotton(colour: string): Art {
	return {
		key: `tenugui ${colour}`,
		width: SIZE * 2,
		height: SIZE * 2,
		draw(on) {
			const dye =
				lightness(colour) > 0.55
					? blend(colour, "#3c4d66", 0.62)
					: blend(colour, "#e2dccb", 0.6);
			const dark = blend(colour, "#15100e", 0.42);
			on.scale(2, 2);
			on.fillStyle = colour;
			on.fillRect(0, 0, SIZE, SIZE);
			// The first quarter is that of the bands: each has its lower side in shade, and dots along it.
			for (let k = 0; k < 4; k++) {
				const [from, span] = [(0.005 + k * 0.06) * SIZE, 0.056 * SIZE];
				on.fillStyle = blend(colour, "#15100e", 0.24);
				on.fillRect(from, 0, span * 0.26, SIZE);
				on.fillStyle = dye;
				for (let y = 5; y < SIZE; y += 12)
					on.fillRect(from + span * (y % 24 < 12 ? 0.42 : 0.7), y, 1.8, 4);
				on.fillStyle = dark;
				on.fillRect(from, 0, 0.8, SIZE);
				on.fillRect(from + span - 0.7, 0, 0.7, SIZE);
			}
			const left = SIZE / 4 + 1;
			on.fillStyle = dye;
			for (let row = 0; row < 15; row++)
				for (let x = left + (row % 2) * 4; x < SIZE; x += 8) {
					on.beginPath();
					on.ellipse(x, 34 + row * 13, 0.85, 1.9, 0, 0, 2 * Math.PI);
					on.fill();
				}
			on.fillRect(left, SIZE * 0.925, SIZE - left, SIZE * 0.03);
			// Folds that run from over the brow to where it is tucked in.
			on.strokeStyle = dark;
			for (const side of [1, -1])
				for (const [from, high, to, low] of [
					[0.44, 0.78, 0.24, 0.42],
					[0.4, 0.92, 0.12, 0.6],
					[0.33, 0.96, 0.05, 0.78],
				] as const) {
					const at = (share: number) =>
						SIZE * (0.25 + 0.75 * (0.5 + side * (0.5 - share)));
					on.lineWidth = 1.3;
					on.beginPath();
					on.moveTo(at(0.5 - from), SIZE * high);
					on.quadraticCurveTo(
						at(0.5 - mix(from, to, 0.4)),
						SIZE * mix(high, low, 0.75),
						at(0.5 - to),
						SIZE * low,
					);
					on.stroke();
				}
		},
	};
}

/** How far down it comes: over the brow, over the ears, in the neck. */
export const kerchiefs: [front: number, side: number, back: number] = [
	49, 79, 117,
];
/** Laid over the head from the brow, its sides turned back over the ears and tucked in behind. */
export function kerchief(
	all: Solids,
	skull: Skull,
	brim: (round: number) => number,
) {
	dome(all, skull, brim, (down, round, share) => {
		const back = smooth(70, 170, Math.abs(round));
		// Room for a knot of hair under it, and none along the brow.
		const crown = 0.013 * Math.exp(-(((down - 20) / 38) ** 2));
		const nape = 0.03 * back * Math.exp(-(((down - 72) / 30) ** 2));
		return 0.012 + crown + nape - (share > 0.97 ? 0.003 : 0);
	});
	// The edge over the brow is folded over once: a flat band that runs back over the ears.
	for (const side of [1, -1]) {
		const places = [0, 24, 50, 78, 108, 138, 164].map((round) =>
			skull.at(
				dirOf(brim(round) - 5 - 0.05 * round, side * round),
				0.0155 + 0.012 * smooth(80, 160, round),
			),
		);
		all.lock(through(skull, places, 20, 0.012), {
			wide: 0.03,
			thick: 0.006,
			root: 1,
			full: 7,
			line: 0.8,
			strip: side > 0 ? 0 : 1,
		});
	}
	// The two ends, one over the other, hang behind.
	for (const [k, side] of [1, -1].entries()) {
		const from = skull.at(dirOf(96, 180 - side * 9), 0.03);
		all.lock(
			[0, 0.02, 0.042, 0.064].map((fall) =>
				add(from, [-side * fall * 0.28, -fall, -0.004 - fall * 0.16]),
			),
			{ wide: 0.05, thick: 0.006, root: 0.7, full: 6, line: 0.8, strip: 2 + k },
		);
	}
}

/** How far down a band round the head lies, by how far round. */
const ringAt = (round: number) => {
	const a = Math.abs(round);
	return a < 90
		? mix(54, 74, smooth(10, 90, a))
		: mix(74, 88, smooth(90, 170, a));
};
/** Whether hair is under it there, and pressed. */
export const bound = (down: number, round: number) =>
	Math.abs(down - ringAt(round)) < 7;
/** Twisted to a rope of two strands and tied over the brow. */
export function headband(all: Solids, skull: Skull) {
	const knot = 14;
	const steps = 84;
	for (const phase of [0, Math.PI]) {
		const path = Array.from({ length: steps + 1 }, (_, i): P => {
			const round = knot + (i / steps) * 360;
			const at = ((((round + 180) % 360) + 360) % 360) - 180;
			const turn = phase + (i / steps) * 2 * Math.PI * 7;
			return skull.at(
				dirOf(ringAt(at) + 2.9 * Math.cos(turn), at),
				0.0085 + 0.0045 * Math.sin(turn),
			);
		});
		all.band(
			path,
			path.map(() => ({ wide: 0.0165, thick: 0.012, line: 0.75 })),
			phase ? 1 : 0,
			false,
			true,
		);
	}
	const tied = skull.at(dirOf(ringAt(knot), knot), 0.013);
	const across: P[] = [-0.013, -0.006, 0, 0.006, 0.013].map((y) =>
		add(tied, [y * 0.35, y, 0.003]),
	);
	all.lock(across, { wide: 0.024, thick: 0.02, root: 0.9, full: 5, line: 0.8 });
	for (const [k, side] of [1, -1].entries())
		all.lock(
			[0, 0.012, 0.026, 0.04].map((far) =>
				add(tied, [
					side * far * 0.92,
					far * (side > 0 ? 0.62 : 0.4),
					-far * 0.18,
				]),
			),
			{
				wide: 0.021,
				thick: 0.009,
				root: 0.6,
				full: 7,
				line: 0.8,
				strip: 2 + k,
			},
		);
}
