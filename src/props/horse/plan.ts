/** What a script may ask of a horse, and how it is built: numbers alone, for those who play with it. */
import { horseValues, spotOf } from "../../algorithms/horse";
import { measuresOf } from "../../algorithms/horse/build";
import { muzzleOf } from "../../algorithms/horse/motion";
import { skeletonOf } from "../../algorithms/horse/skeleton";
import { understood } from "../../algorithms/values";
import type { Creature, PropPlan } from "../../play/registered";

export function creatureOf(
	values: Readonly<Record<string, unknown>>,
): Creature {
	const measures = measuresOf(understood(horseValues, values as never));
	const skeleton = skeletonOf(measures);
	const { high } = measures;
	const [, , ribs] = skeleton.spots.chest;
	const [, , rump] = skeleton.spots.femur;
	return {
		high,
		long: [ribs + 0.16 * high, -rump + 0.16 * high],
		wide: 0.36 * high,
		head: [...skeleton.head.at],
		muzzle: muzzleOf(skeleton),
		foot: spotOf(skeleton, "hoofR"),
	};
}
export const horse: PropPlan = {
	version: 1,
	means:
		"A horse, alive: of twelve breeds, any age and coat, with or without a halter, a bridle or a saddle; it walks, eats out of a hand, and strikes the ground with its foot as often as it is asked",
	can: [],
	lives: creatureOf,
	values: horseValues,
	room(asked) {
		const { high, long, wide, head } = creatureOf(asked);
		const half = Math.max(long[1], head[2] + 0.4);
		return { size: [wide, high * 1.25, 2 * half] };
	},
};
