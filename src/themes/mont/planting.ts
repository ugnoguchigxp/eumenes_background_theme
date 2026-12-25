import { hash2 } from "../../parts/value-noise";
import { LANDMARK } from "../../parts/trees/far-glsl";
import { Kind, species } from "../../parts/trees/species";
import type { V } from "../../parts/vector";
import type { Crown } from "./load";

const placeOf = (kind: Kind) => species.findIndex((s) => s.kind === kind);
/** What grows on the rock: oaks and ash, and a few pines. */
const [OAK, ASH, PINE] = [Kind.pedunculateOak, Kind.ash, Kind.pine].map(
	placeOf,
) as [number, number, number];
export const montTrees: readonly number[] = [OAK, ASH, PINE];

/** A tree as it is drawn: which model, its foot, how tall it is, which way it is turned, and its own small ways. */
export type Planted = {
	model: number;
	x: number;
	y: number;
	z: number;
	tall: number;
	turn: number;
	seed: number;
	shade: number;
};

/** Metres up to one's eyes, and that no leaves are to be about them. */
const [EYES, CLEAR] = [1.6, 1.3] as const;
/** Whether one would walk through its crown, or against its trunk. */
function inTheWay({ foot, high, radius }: Crown, route: readonly V[]) {
	const middle = foot[1] + 0.64 * high;
	return route.some(([x, y, z]) => {
		const off = Math.hypot(x - foot[0], z - foot[2]);
		if (off > radius + CLEAR) return false;
		const up = (y + EYES - middle) / (0.36 * high + CLEAR);
		return (
			(off < 0.9 && y < foot[1] + high) ||
			Math.hypot(off / (radius + CLEAR), up) < 1
		);
	});
}

/** Which tree has which of the survey's crowns. High ones have been drawn up by their neighbours: those are ash, for the most part. */
export function planted(
	crowns: readonly Crown[],
	route: readonly V[],
): Planted[] {
	return crowns
		.filter((crown) => !inTheWay(crown, route))
		.map(({ foot: [x, ground, z], high, radius }, k) => {
			const luck = (n: number) => hash2(k, n, 71);
			const pick = luck(1);
			const model =
				high > 6 && pick < 0.07
					? PINE
					: pick < (high > 9 ? 0.4 : 0.78)
						? OAK
						: ASH;
			const wide = 2 * species[model]!.habit.crown.wide;
			// (As wide as the survey has it: a low one is a bush, whose trunk is in the ground.)
			const tall = Math.max(1.04 * high, (1.7 * radius) / wide);
			return {
				model,
				x,
				y: ground + high - tall,
				z,
				tall,
				turn: luck(2) * 2 * Math.PI,
				seed: Math.floor(luck(3) * (LANDMARK - 1)),
				shade: 0.86 + 0.22 * luck(4),
			};
		});
}
