/** A large town, far behind a stage that is under the open sky. */
import type { Land } from "../algorithms/grounds";
import {
	board,
	type Built,
	frame,
	type Of,
	type Rgb,
} from "../algorithms/house/pieces";
import { randomOf } from "../algorithms/random";

/** The towers and blocks of a large town beyond: one sees no more of them than their fronts. */
export function city(out: Built, land: Land, seed: number) {
	const chance = randomOf(seed, 23);
	const tints: readonly Rgb[] = [
		[0.56, 0.55, 0.53],
		[0.62, 0.6, 0.55],
		[0.48, 0.5, 0.53],
		[0.55, 0.49, 0.44],
		[0.44, 0.46, 0.48],
	];
	for (let k = 0; k < 130; k++) {
		const turn = (chance() - 0.5) * 2.5;
		const far = 150 + 560 * chance() ** 1.3;
		const [x, z] = [far * Math.sin(turn), -far * Math.cos(turn)];
		if (land.dry(x, z) < 12) continue;
		const wide = 14 + 20 * chance();
		const deep = 12 + 14 * chance();
		// (The highest of them stand together, a little to one side.)
		const middle = Math.exp(-(((turn - 0.24) / 0.34) ** 2));
		const high =
			(9 + 16 * chance() + 82 * middle * chance() ** 1.6) *
			Math.min(1, far / 240);
		const f = frame([x, land.at(x, z) - 3, z], -turn * 0.6);
		const of: Of = {
			stuff: "facade",
			tint: tints[Math.floor(chance() * tints.length)]!,
			seed: Math.floor(chance() * 256),
		};
		board(out, f, [-wide / 2, 0, -deep], [wide / 2, high, 0], of, {
			but: "bd",
			laid: true,
		});
		if (chance() < 0.5)
			board(
				out,
				f,
				[-wide * 0.2, high, -deep * 0.7],
				[wide * 0.16, high + 2 + 3 * chance(), -deep * 0.3],
				{ stuff: "concrete", tint: of.tint, seed: 4 },
				{ but: "d" },
			);
	}
}
