import { randomOf } from "../random";
import type { V } from "../vector";
import { beam, slab, tube, works, type Works } from "../works/shape";
import type { Place } from "./kinds";

/** Small bridges over a garden's streams: from `from` to `to` metres `away`, over the ground's own height there. */
export type Crossing = { from: number; to: number; high: number };

/** Half the width that one goes on. */
const HALF = 0.56;

/** Of cut stone, bowed: so little that one walks over it, and does not climb. */
export function bowedBridge(
	place: Place,
	{ from, to, high }: Crossing,
	seed: number,
): Works {
	const out = works();
	const random = randomOf(seed, 611);
	const long = to - from;
	/** (At its ends it goes up by one in four.) */
	const rise = 0.066 * long;
	const at = (t: number) => high + 0.1 + rise * (1 - (2 * t - 1) ** 2);
	const many = 9;
	const stone = (shade: number) =>
		({
			stuff: "dressed",
			shade: shade * (0.88 + 0.2 * random()),
			seed: Math.floor(random() * 90),
		}) as const;
	const along: V = [0, 0, 1];
	const way = place(...along);
	const zero = place(0, 0, 0);
	const grain: V = [way[0] - zero[0], 0, way[2] - zero[2]];
	for (let k = 0; k < many; k++) {
		const [a, b] = [(k + 0.012) / many, (k + 0.988) / many];
		// What one goes on, stone after stone, and at each edge a kerb a hand high.
		slab(
			out,
			[
				place(-HALF, at(a), from + a * long),
				place(-HALF, at(b), from + b * long),
				place(HALF, at(b), from + b * long),
				place(HALF, at(a), from + a * long),
			].reverse(),
			0.17,
			{ ...stone(1), along: grain },
		);
		for (const side of [-1, 1])
			beam(
				out,
				place(side * (HALF + 0.075), at(a) + 0.03, from + a * long),
				place(side * (HALF + 0.075), at(b) + 0.03, from + b * long),
				[0.3, 0.14],
				stone(0.94),
			);
	}
	// At its ends, short posts, round at the top.
	for (const side of [-1, 1])
		for (const t of [0.0, 1.0])
			tube(
				out,
				[
					[place(side * (HALF + 0.075), high - 0.35, from + t * long), 0.095],
					[place(side * (HALF + 0.075), high + 0.4, from + t * long), 0.09],
					[place(side * (HALF + 0.075), high + 0.44, from + t * long), 0.06],
				],
				{ ...stone(0.96), sides: 9 },
			);
	return out;
}

/** Of planks across two logs, with a low rail on either side. */
export function plankBridge(
	place: Place,
	{ from, to, high }: Crossing,
	seed: number,
): Works {
	const out = works();
	const random = randomOf(seed, 613);
	const top = high + 0.16;
	const wood = (shade: number) => ({
		shade: shade * (0.88 + 0.22 * random()),
		seed: Math.floor(random() * 90),
	});
	for (const side of [-1, 1])
		tube(
			out,
			[
				[place(side * 0.4, top - 0.14, from - 0.05), 0.095],
				[place(side * 0.4, top - 0.14, to + 0.05), 0.085],
			],
			{ stuff: "bark", ...wood(0.85), sides: 9 },
		);
	const wide = 0.19;
	const many = Math.floor((to - from) / (wide + 0.012));
	for (let k = 0; k < many; k++) {
		const y = from + ((k + 0.5) * (to - from)) / many;
		const off = 0.03 * (random() - 0.5);
		beam(
			out,
			place(-HALF - 0.06 + off, top - 0.022 - 0.004 * random(), y),
			place(HALF + 0.06 + off, top - 0.022 - 0.004 * random(), y),
			[0.044, wide],
			{ stuff: "plank", ...wood(0.8) },
		);
	}
	for (const side of [-1, 1]) {
		const posts = 3;
		for (let k = 0; k < posts; k++) {
			const y = from + 0.1 + ((to - from - 0.2) * k) / (posts - 1);
			tube(
				out,
				[
					[place(side * (HALF + 0.11), top - 0.3, y), 0.042],
					[place(side * (HALF + 0.11), top + 0.56, y), 0.039],
				],
				{ stuff: "bark", ...wood(0.8), sides: 8 },
			);
		}
		for (const [up, radius] of [
			[0.6, 0.036],
			[0.3, 0.022],
		] as const)
			tube(
				out,
				[
					[place(side * (HALF + 0.11), top + up, from - 0.08), radius],
					[place(side * (HALF + 0.11), top + up, to + 0.08), radius],
				],
				{ stuff: "bark", ...wood(0.9), sides: 8 },
			);
	}
	return out;
}
