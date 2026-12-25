/** What a body does while its owner speaks. The mouth cannot move yet. */
import { Quaternion, Vector3 } from "three";
import type { PersonNow } from "../../../src/play";
import { arm } from "./arms";
import type { Built } from "./built";
import type { Side } from "./people";
import { about, all, type Bones, eased, X, Y, Z } from "./turns";

type Says = NonNullable<PersonNow["says"]>;
const wave = (t: number, often: number, from: number) =>
	Math.sin(2 * Math.PI * often * t + from);
/** 0 before and after they speak, 1 between. */
const speaking = ({ since, long }: Says) => {
	const end = Math.min(0.5, long / 2);
	return eased(since, 0, end) * (1 - eased(since, long - end, long));
};

export type Talk = {
	/** What the head does, and degrees that the breast leans to the left, turns to the left and bends forward. */
	nod: Quaternion;
	chest: readonly [number, number, number];
	/** Which hand moves, how much, and its beats. */
	hand: Side;
	much: number;
	beat: readonly [number, number];
};
/**
 * `full`, 0 to 1: how far their hands are taken; with both full only head and breast are left to speak with. `free`: the
 * one hand that has nothing, if the other has.
 */
export function talking(
	says: Says | undefined,
	seed: number,
	full: number,
	free?: Side,
): Talk | undefined {
	if (!says) return undefined;
	const much = speaking(says);
	const { since: t, long } = says;
	const own = (seed % 17) * 0.7;
	// One clear nod at the beginning; then small ones, never quite alike.
	const first = Math.exp(-(((t - 0.45) / 0.2) ** 2));
	const down =
		5 * first + 2.1 * wave(t, 0.83, own) + 1.5 * wave(t, 1.37, own * 2);
	const more = 1 + 0.4 * full;
	return {
		nod: all(
			about(Y, much * more * 2.4 * wave(t, 0.41, own + 1)),
			about(Z, much * more * 1.7 * wave(t, 0.53, own)),
			about(X, much * more * down),
		),
		chest: [
			much * more * 0.9 * wave(t, 0.31, own),
			much * more * 1.3 * wave(t, 0.36, own + 2),
			much * more * (1.1 * wave(t, 0.62, own) + 1.2 * first),
		],
		hand: free ?? (seed % 3 ? "right" : "left"),
		much: much * (1 - full) * eased(long, 0.6, 1.6),
		beat: [wave(t, 0.83, own + 0.6), wave(t, 0.47, own + 3)],
	};
}

/** The head of whoever nods to somebody that they listen to: down, and up again more slowly. */
export const nodding = (how: number) =>
	about(X, 8.5 * eased(how, 0, 0.4) * (1 - eased(how, 0.36, 1)));

/** One hand comes up before the body, half open, and goes with the words. */
export function gesture(
	bones: Bones,
	built: Built,
	{ hand, beat: [up, out] }: Talk,
) {
	const g = hand === "left" ? 1 : -1;
	const shoulder = bones.at(`${hand}_arm`);
	const long = built.arm;
	const palm = shoulder.add(
		new Vector3(
			g * (0.02 + 0.03 * out) * long,
			(-0.5 + 0.045 * up) * long,
			(0.72 + 0.03 * out) * long,
		),
	);
	return arm(
		bones,
		built,
		hand,
		{
			palm,
			into: new Vector3(-g * 0.72, 0.62 + 0.08 * up, 0.12).normalize(),
		},
		{
			aside: 16,
			low: 0.8,
			curl: 0.9,
			along: new Vector3(-g * 0.3, 0.25, 1).normalize(),
		},
	).turns;
}
