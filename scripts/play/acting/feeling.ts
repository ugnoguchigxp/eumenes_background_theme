/** What chest, shoulders and head do for a moment when a face changes: so that it is seen from afar as well. */
import { Quaternion } from "three";
import type { PersonNow } from "../../../src/play";
import { about, all, mix, X, Y, Z } from "./turns";

type Feels = NonNullable<PersonNow["feels"]>;
type Motion = {
	/** Degrees that the breast bends forward. */
	fore: number;
	/** Degrees that the shoulders come up. */
	up: number;
	/** Degrees that the head nods down, turns to the left and tips to the left. */
	nod: readonly [down: number, round: number, tip: number];
};
const wave = (t: number, often: number) => Math.sin(2 * Math.PI * often * t);

const motions: Record<Exclude<Feels["mood"], "calm">, (t: number) => Motion> = {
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
	// (A short breath through the nose, and the chin comes up.)
	smirk: () => ({ fore: -3, up: 5, nod: [-6, -5, -6] }),
};

export type Felt = {
	chest: Quaternion;
	/** For the shoulder of the side `g`, 1 the left and -1 the right. */
	shoulder(g: 1 | -1): Quaternion;
	nod: Quaternion;
};
/**
 * It is there while the face changes, and gone when it has: `how` and the time of the work say all of it. Whose hands
 * are taken (`busy`) moves less.
 */
export function feeling(
	feels: PersonNow["feels"],
	second: number,
	busy: number,
): Felt | undefined {
	if (!feels || feels.mood === "calm" || feels.how >= 1) return undefined;
	const { mood, how } = feels;
	// (Whoever is surprised starts sooner than they settle.)
	const at = mood === "surprised" ? how ** 0.7 : how;
	const much = Math.sin(Math.PI * at) ** 2 * mix(1, 0.35, busy);
	const { fore, up, nod } = motions[mood](second);
	return {
		chest: about(X, much * fore),
		shoulder: (g) => about(Z, g * much * up),
		nod: all(
			about(Y, much * nod[1]),
			about(Z, much * nod[2]),
			about(X, much * nod[0]),
		),
	};
}
