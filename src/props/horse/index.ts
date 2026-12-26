/** A horse for the stage: made of its values, and set to what it does at a second. Nothing of the picture before stays. */
import type { Vector3 } from "three";
import { createHorse } from "../../algorithms/horse";
import { horseAt } from "../../algorithms/horse/motion";
import type { V } from "../../algorithms/vector";
import type { Bulk, PropDrawn } from "../../player/drawn";
import { drawHorse } from "./drawn";
import { creatureOf } from "./plan";

/** Which of the horses that can be had with the same values it is: its patches and its dapples lie so. */
const SEED = 7;

export function createHorseProp(
	values: Readonly<Record<string, unknown>> = {},
): PropDrawn {
	const horse = createHorse(values as never, SEED);
	const drawn = drawHorse(horse);
	// (Whoever plays it says where it is.)
	drawn.object.matrixAutoUpdate = false;
	const { high, long, wide, head, muzzle } = creatureOf(values);
	const { spots } = horse.skeleton;
	const back = 0.8 * high;
	const legs = (["hoof", "heel"] as const).flatMap((name) => {
		const [x, , z] = spots[name];
		return [x, -x].map((x): Bulk => ({
			from: [x, 0.05, z],
			to: [x, 0.55 * high, z],
			round: 0.06,
		}));
	});
	const whole: Bulk[] = [
		{
			from: [0, back, long[0] - wide / 2],
			to: [0, back, -long[1] + wide / 2],
			round: wide / 2,
		},
		{ from: [0, high * 0.9, long[0] - 0.1], to: [...head], round: 0.15 },
		{ from: [...head], to: muzzle, round: 0.09 },
		...legs,
	];
	const at = (place: Vector3): V => [place.x, place.y, place.z];
	return {
		object: drawn.object,
		grips: {},
		lies: 0,
		floats: 0,
		lives: {
			set: (now) => drawn.pose(horseAt(horse, now)),
			head: () => at(drawn.at("head", head)),
		},
		bulks: () => whole,
		dispose: () => drawn.dispose(),
	};
}
