import { hash2 } from "../value-noise";
import { mix, smooth } from "../vector";
import { SPACING, type Wood } from "./grounds";
import type { Shrub } from "./shrubs";

/** So many shrubs may stand on a square of the wood; and none this near to the way's middle. */
const MANY = 2;
const CLEAR = 9.5;

/** What grows under the trees of the square (`i`, `j`) of the land (./grounds.ts): one looks into the wood, not through it. */
export function underAt(
	seed: number,
	i: number,
	j: number,
	woodAt: (x: number, z: number) => Wood | undefined,
): Shrub[] {
	const all: Shrub[] = [];
	for (let k = 0; k < MANY; k++) {
		const chance = (use: number) =>
			hash2(i, j, seed + 7000 + k * 97 + use * 13);
		const x = (i + chance(1)) * SPACING;
		const z = (j + chance(2)) * SPACING;
		const wood = woodAt(x, z);
		if (!wood || wood.off < CLEAR) continue;
		const old = wood.kind === "cedars";
		// (Under the old cedars there is little light: there one sees from trunk to trunk.)
		if (chance(3) > (old ? 0.3 : 0.86)) continue;
		const high = Math.min(
			wood.most,
			mix(1.2, 2.3, smooth(CLEAR, 26, wood.off)) *
				mix(0.8, 1.3, chance(4)) *
				(old ? 0.55 : 1),
		);
		const wide = high * mix(1.1, 1.6, chance(5));
		// (So far into the ground that on a slope its lower side touches it, too.)
		const sunk = 0.14 * wide;
		all.push({
			at: [x, wood.high - sunk, z],
			turn: chance(6) * 6.3,
			wide,
			deep: wide * mix(0.8, 1, chance(7)),
			high: high + sunk,
			sort: chance(8) < 0.72 ? "camellia" : "azalea",
			seed: Math.floor(chance(9) * 997),
			wild: true,
		});
	}
	return all;
}
