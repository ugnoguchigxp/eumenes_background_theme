import type { V } from "../vector";
import { beam, turned, works, type Works } from "../works/shape";

/** How high the censer's rim is: from there its smoke rises. */
export const RIM = 1.18;

/**
 * A censer of bronze before a pagoda, on laid stones at `foot`; `along`: the way of its base's sides. It stands on three
 * feet, and is full of ash.
 */
export function censerOf(foot: V, along: V): Works {
	const out = works();
	const [x, y, z] = foot;
	const on = (a: number, h: number, b: number): V => [
		x + along[0] * a - along[2] * b,
		y + h,
		z + along[2] * a + along[0] * b,
	];
	for (const [half, low, high] of [
		[0.62, -0.1, 0.16],
		[0.46, 0.14, 0.42],
	] as const)
		beam(
			out,
			on(-half, (low + high) / 2, 0),
			on(half, (low + high) / 2, 0),
			[high - low, 2 * half],
			{ stuff: "dressed", shade: 0.86, seed: 11 },
		);
	const bronze = { stuff: "iron", shade: 0.78, seed: 6 } as const;
	for (let k = 0; k < 3; k++) {
		const a = (k * 2 * Math.PI) / 3;
		turned(
			out,
			on(0.24 * Math.cos(a), 0, 0.24 * Math.sin(a)),
			[
				[0.085, 0.415],
				[0.06, 0.47],
				[0.055, 0.56],
				[0.1, 0.68],
			],
			{ ...bronze, sides: 10 },
		);
	}
	turned(
		out,
		foot,
		[
			[0.02, 0.6],
			[0.26, 0.625],
			[0.385, 0.74],
			[0.42, 0.88],
			[0.395, 1.0],
			[0.36, 1.06],
			[0.385, 1.11],
			[0.45, 1.13],
			[0.45, RIM],
			[0.4, RIM],
			[0.385, 1.1],
		],
		{ ...bronze, sides: 28 },
	);
	turned(
		out,
		foot,
		[
			[0.388, 1.1],
			[0.2, 1.125],
			[0.001, 1.13],
		],
		{ stuff: "whitewash", shade: 0.62, seed: 0, sides: 20 },
	);
	return out;
}
