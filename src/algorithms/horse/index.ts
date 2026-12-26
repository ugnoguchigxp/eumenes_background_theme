/**
 * Horses: any breed, age, build and coat, from numbers alone, as meshes on the bones that move them. A horse stands with
 * the middle between its feet at the origin and looks along +z; its left is at +x. How it moves is in ./motion.
 */
import type { V } from "../vector";
import { understood } from "../values";
import { seeded } from "../limits";
import { type Measures, measuresOf } from "./build";
import { painterOf, type Rgb } from "./coat";
import { earsOf, eyeOf, eyesOf } from "./ears-eyes";
import { featherOf, forelockOf, maneOf, tailOf } from "./hair";
import { fleshOf, type Skinned, skinOf } from "./skin";
import {
	type Bone,
	bones,
	type Skeleton,
	skeletonOf,
	spotOf,
} from "./skeleton";
import { tackOf } from "./tack";
import { type HorseAsked, horseValues } from "./values";

export { horseValues, breeds, coats, manes, stars, tacks } from "./values";
export type { HorseAsked } from "./values";
export type { Skinned } from "./skin";
export { spotOf, type Bone, type Skeleton } from "./skeleton";
export type { Measures } from "./build";
export type { Rgb } from "./coat";
export * as motion from "./motion";

/**
 * One mesh of it. The skin has `painted` (three numbers a corner, a colour as a page writes it) and `edges` (two: metres
 * within the edge of the second colour, and of the horn); hair has `along`, 0 at its root and 1 at its tip, and `shade`,
 * a number of its own for each strand; ears, eyes and lids have `painted`.
 */
export type Horse = {
	asked: HorseAsked;
	measures: Measures;
	skeleton: Skeleton;
	/** Its joints, each where it is in its own pose, and which it hangs on. */
	bones: readonly { name: Bone; of?: Bone; at: V }[];
	skin: Skinned;
	ears: Skinned;
	eyes: Skinned;
	lids: Skinned;
	hair: Skinned[];
	leather?: Skinned;
	metal?: Skinned;
	cloth?: Skinned;
	colours: {
		second: Rgb;
		horn: Rgb;
		mane: Rgb;
		leather: Rgb;
	};
	/** The left eye: its middle, and how large it is. */
	eye: { at: V; round: number };
};
const leathers: Record<HorseAsked["leather"], Rgb> = {
	brown: [0.36, 0.25, 0.19],
	black: [0.17, 0.155, 0.15],
	tan: [0.6, 0.44, 0.31],
	red: [0.5, 0.24, 0.21],
};

/** `fine`: how close the corners of its skin lie; 1 is usual. */
export function createHorse(
	given: Partial<HorseAsked>,
	seed: number,
	{ fine = 1 }: { fine?: number } = {},
): Horse {
	seeded(seed);
	const asked = understood(horseValues, given);
	const measures = measuresOf(asked);
	const skeleton = skeletonOf(measures);
	const flesh = fleshOf(measures, skeleton);
	const painter = painterOf(asked, measures, skeleton, seed);
	const { high: H } = measures;

	const skin = skinOf(measures, skeleton, flesh, fine);
	const many = skin.position.length / 3;
	const colours = new Float32Array(many * 3);
	const edges = new Float32Array(many * 2);
	const crown = (0.072 / 0.5) * skeleton.warp(0.5) * H;
	for (let i = 0; i < many; i++) {
		const at = skin.position.subarray(i * 3, i * 3 + 3) as unknown as V;
		const { colour, second, horn } = painter.at(at, crown - at[1]);
		colours.set(colour, i * 3);
		edges.set([second, horn], i * 2);
	}
	skin.extra.painted = { size: 3, data: colours };
	skin.extra.edges = { size: 2, data: edges };

	const kept = { m: measures, bones: skeleton, flesh, seed };
	const { eyes, lids } = eyesOf(skeleton, painter);
	return {
		asked,
		measures,
		skeleton,
		bones: bones.map((it) => ({ ...it, at: spotOf(skeleton, it.name) })),
		skin,
		ears: earsOf(measures, skeleton, painter),
		eyes,
		lids,
		hair: [
			maneOf(kept, asked.mane),
			forelockOf(kept, asked.mane),
			tailOf(kept),
			featherOf(kept),
		].filter((it) => it !== undefined),
		...tackOf(asked.tack, measures, skeleton, flesh),
		colours: {
			second: painter.second,
			horn: painter.horn,
			mane: painter.mane,
			leather: leathers[asked.leather],
		},
		eye: eyeOf(skeleton),
	};
}
