/**
 * What chest, shoulders and head do as a face changes, so that it is seen from afar as well; and how somebody holds
 * themselves for as long as they feel so.
 */
import { Quaternion } from "three";
import type { PersonNow } from "../../../src/play";
import { about, all, eased, mix, X, Y, Z } from "./turns";

type Feels = NonNullable<PersonNow["feels"]>;
type Mood = Feels["mood"];
type Motion = {
	/** Degrees that the breast bends forward. */
	fore: number;
	/** Degrees that the shoulders come up. */
	up: number;
	/** Degrees that the head nods down, turns to the left and tips to the left. */
	nod: readonly [down: number, round: number, tip: number];
};
const wave = (t: number, often: number) => Math.sin(2 * Math.PI * often * t);
const still: Motion = { fore: 0, up: 0, nod: [0, 0, 0] };

/** While a face changes. */
const motions: Record<Exclude<Mood, "calm">, (t: number) => Motion> = {
	glad: () => ({ fore: -4, up: 4, nod: [-5, 0, 7] }),
	laughing: (t) => ({
		fore: -6 + 2.5 * wave(t, 4.3),
		up: 5 + 3 * wave(t, 4.3),
		nod: [-10 + 3 * wave(t, 4.3), 0, 3],
	}),
	surprised: () => ({ fore: -9, up: 10, nod: [-9, 0, 0] }),
	angry: (t) => ({ fore: 8, up: 5, nod: [7, 6 * wave(t, 2.3), 0] }),
	// (It is in their eyes: the head hardly shakes, and comes down so that they look from under their brows.)
	blazing: (t) => ({ fore: 6, up: 9, nod: [10, 1.5 * wave(t, 5.1), 0] }),
	troubled: () => ({ fore: 6, up: -5, nod: [9, 0, 11] }),
	sad: () => ({ fore: 7, up: -6, nod: [12, 0, 4] }),
	// (A deep breath, that is let go of after.)
	relieved: () => ({ fore: -7, up: 11, nod: [-8, 0, 0] }),
	// (A short breath through the nose, and the chin comes up.)
	smirk: () => ({ fore: -3, up: 5, nod: [-6, -5, -6] }),
	// (Caught by love: they lean in a little and tilt their head softly.)
	smitten: () => ({ fore: -5, up: 3, nod: [-4, 0, 9] }),
};

/** Seconds from one fit of laughter to the next, and in which they grow weaker. */
const FITS = 2.3;
const TIRES = 5;
/** How hard somebody laughs so many seconds after they began. */
export function laughs(since: number) {
	const t = since % FITS;
	const fit = eased(t, 0, 0.3) * (1 - eased(t, 1.45, 2.1));
	return fit * Math.exp(-since / TIRES);
}
/** Seconds from one catch of the breath to the next of whoever is sad. */
const SOBS = 4.7;
/** How they hold themselves so many seconds after they began to feel so. Whoever is surprised, or calm, is as ever by then. */
const lasting: Partial<Record<Mood, (since: number) => Motion>> = {
	glad: () => ({ fore: -1.5, up: 1.5, nod: [-2, 0, 0] }),
	laughing: (since) => {
		const hard = laughs(since);
		const shakes = hard * wave(since, 4.3);
		return {
			fore: -1.5 + 8 * hard + 2.4 * shakes,
			up: 1.5 + 4 * hard + 3.4 * shakes,
			nod: [-2 + 3 * hard + 2.4 * shakes, 0, 3 * hard],
		};
	},
	angry: () => ({ fore: 3, up: 4, nod: [3, 0, 0] }),
	blazing: () => ({ fore: 3, up: 5, nod: [4, 0, 0] }),
	troubled: () => ({ fore: 3, up: -4, nod: [4, 0, 2] }),
	sad: (since) => {
		const t = since % SOBS;
		const catches = eased(t, 3.4, 3.65) * (1 - eased(t, 3.65, 4.3));
		return {
			fore: 6 - 2 * catches,
			up: -6 + 7 * catches,
			nod: [9 - 2 * catches, 0, 2],
		};
	},
	relieved: () => ({ fore: 0.5, up: -4, nod: [-1.5, 0, 0] }),
	smirk: () => ({ fore: -1.5, up: 0, nod: [-3, 0, -3] }),
	smitten: () => ({ fore: -2.5, up: 2, nod: [-2, 0, 6] }),
};

const lasted = (mood: Mood, since: number | undefined) =>
	(since !== undefined && lasting[mood]?.(since)) || still;

export type Felt = {
	chest: Quaternion;
	/** For the shoulder of the side `g`, 1 the left and -1 the right. */
	shoulder(g: 1 | -1): Quaternion;
	nod: Quaternion;
};
/**
 * The most of it is there while the face changes, and what lasts comes with that. Whose hands are taken (`busy`) moves
 * less.
 */
export function feeling(
	feels: PersonNow["feels"],
	second: number,
	busy: number,
): Felt | undefined {
	if (!feels) return undefined;
	const { mood, how, before, since, was } = feels;
	// (Whoever is surprised starts sooner than they settle.)
	const at = mood === "surprised" ? how ** 0.7 : how;
	const parts: [number, Motion][] = [
		[eased(how), lasted(mood, since)],
		[1 - eased(how), lasted(before, was)],
	];
	if (mood !== "calm" && how < 1)
		parts.push([Math.sin(Math.PI * at) ** 2, motions[mood](second)]);
	const much = mix(1, 0.35, busy);
	const sum = (of: (motion: Motion) => number) =>
		much * parts.reduce((all, [part, motion]) => all + part * of(motion), 0);
	const [fore, up] = [sum((it) => it.fore), sum((it) => it.up)];
	const [down, round, tip] = [0, 1, 2].map((k) => sum((it) => it.nod[k]!)) as [
		number,
		number,
		number,
	];
	if (!fore && !up && !down && !round && !tip) return undefined;
	return {
		chest: about(X, fore),
		shoulder: (g) => about(Z, g * up),
		nod: all(about(Y, round), about(Z, tip), about(X, down)),
	};
}
