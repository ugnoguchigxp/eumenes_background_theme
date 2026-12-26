/** Gestures that stand for a word: me, who knows, listen, hush, so big, one two three; a face behind a hand, and eyes under one. */
import { Quaternion, Vector3 } from "three";
import { KNOCKS, knocksIn } from "../../../src/play/gestures";
import { laid } from "./arms";
import { by, type Goes, onHead } from "./at-head";
import type { Built } from "./built";
import { type Side, sides } from "./people";
import { type Put, put, sideOf } from "./poses";
import { about, all, type Bones, clamp, eased, mix, X, Y, Z } from "./turns";

/** How far fingers are bent that make a fist, and that are only not stiff. */
const [FIST, OPEN] = [3.4, 0.14];
const wave = (t: number, often: number) => Math.sin(2 * Math.PI * often * t);
/** Up from 0, there for a while, and down again. */
const held = (t: number, [from, there, till, gone]: readonly number[]) =>
	eased(t, from, there) * (1 - eased(t, till, gone));

/** A hand of which some fingers are open and the others closed: 0 to 1, by the name of the finger. */
const fingered = (
	shown: (curl: number) => Map<string, Quaternion>,
	closed: (finger: string) => number,
) => {
	const [open, fist] = [shown(OPEN), shown(FIST)];
	return new Map(
		[...open].map(([name, turn]) => {
			const finger = /_hand_([a-z]+)_\d$/.exec(name)?.[1];
			return [
				name,
				finger ? turn.clone().slerp(fist.get(name)!, closed(finger)) : turn,
			] as const;
		}),
	);
};

/** When the shoulders of whoever shrugs come up, are there, begin to come down, and are down. */
const SHRUGS = [0.55, 0.95, 1.5, 2.1] as const;
/** The shoulders up to the ears, and both hands out with nothing in them. */
export function shrugged(
	bones: Bones,
	built: Built,
	free: readonly Side[],
	much: number,
	since: number,
) {
	const up = held(since, SHRUGS);
	for (const { side, g } of sides)
		bones.add(`${side}_shoulder`, about(Z, g * much * (4 + 13 * up)));
	for (const side of free)
		laid(
			bones,
			put(bones, built, side, {
				at: [0.3 + 0.05 * up, -0.4 + 0.05 * up, 0.5],
				into: [-0.25, 0.94, 0.22],
				along: [0.72, 0.1, 0.68],
				aside: 26,
				curl: 0.35,
				low: 1,
			}),
			much,
		);
}
export const shrugs = (much: number, since: number, hand: Side) =>
	about(Z, sideOf(hand) * -8 * much * held(since, SHRUGS));

/** Seconds from one finger to the next, and before the first. */
const COUNTS = 0.62;
const FIRST = 0.95;
const FINGERS = ["thumb", "index", "middle", "ring", "pinky"];
/** One finger after the other is folded into the palm, as one counts in Japan; and from six on they come out again, the last one first. */
export function counted(
	bones: Bones,
	built: Built,
	side: Side,
	much: number,
	since: number,
) {
	const t = (since - FIRST) / COUNTS;
	const closed = (finger: string) => {
		const own = FINGERS.indexOf(finger);
		const round = Math.max(0, Math.floor(t / 10)) * 10;
		return (
			eased(t - round, own, own + 0.6) *
			(1 - eased(t - round, 9 - own, 9.6 - own))
		);
	};
	// (With each the hand gives a little nod.)
	const dips = t > 0 ? Math.sin(Math.PI * clamp((t % 1) / 0.6)) : 0;
	laid(
		bones,
		fingered(
			(curl) =>
				put(bones, built, side, {
					at: [0.02, 0.02 - 0.03 * dips, 0.6],
					into: [-0.55, 0.1, 0.82],
					along: [-0.1, 1, 0.12],
					aside: 34,
					curl,
					low: 0.95,
				}),
			closed,
		),
		much,
	);
}

/** Metres that a table is high, as rooms have it, with a fist on it. */
const TABLE = 0.755;
/** Knuckles on the table before them: the hand comes up slowly and goes down fast. */
export function rapped(
	bones: Bones,
	built: Built,
	side: Side,
	much: number,
	since: number,
	long: number,
) {
	const { first, every } = KNOCKS;
	const last = knocksIn(long).at(-1) ?? first;
	// (After the last it stays up as the hand goes back to the lap.)
	const t =
		(((Math.min(since, last + 0.5 * every) - first) / every) % 1) +
		(since < first ? 1 : 0);
	const up =
		since < first - every
			? 1
			: Math.sin(
					Math.PI *
						clamp(
							t < 0.78 ? (t / 0.78) * 0.62 : 0.62 + ((t - 0.78) / 0.22) * 0.38,
						),
				);
	const down = clamp(
		(TABLE + 0.09 * up - bones.at(`${side}_arm`).y) / built.arm,
		-0.97,
		0,
	);
	const ahead = Math.min(0.8, Math.sqrt(Math.max(0.04, 0.97 - down * down)));
	const wrist = 0.42 * up;
	laid(
		bones,
		fingered(
			(curl) =>
				put(bones, built, side, {
					at: [-0.12, down, ahead],
					into: [0, -Math.cos(wrist), Math.sin(wrist)],
					along: [-0.16, Math.sin(wrist) - 0.12, Math.cos(wrist)],
					aside: 30,
					curl,
					low: 0.9,
				}),
			() => 1,
		),
		much,
	);
}
/** So big: two palms that go apart before them. */
export function measured(
	bones: Bones,
	built: Built,
	free: readonly Side[],
	much: number,
	since: number,
) {
	const wide = eased(since, 0.75, 1.55);
	const beats = 0.02 * wide * wave(since - 1.55, 0.9);
	for (const side of free)
		laid(
			bones,
			put(bones, built, side, {
				at: [mix(-0.1, 0.5, wide), mix(-0.3, -0.08, wide) + beats, 0.62],
				into: [-1, 0, 0.1],
				along: [0.1, 0.45, 0.9],
				aside: 52,
				curl: 0.2,
				low: 0.9,
			}),
			much,
		);
}

/** A palm on their own breast, that pats it twice; and what it says of them is said again each time that they mean it. */
export const meant = (since: number) =>
	0.02 * Math.max(0, wave(since - 1, 1.1)) * (1 - eased(since, 2.4, 2.8));

/** One finger at the lips. */
export function hushed(bones: Bones, built: Built, side: Side, goes: Goes) {
	const place = by(built.lips, side, [0.012, -0.098, 0.034]);
	const pose = (curl: number): Omit<Put, "at"> => ({
		into: [-0.9, 0, -0.35],
		along: [-0.1, 1, 0],
		aside: 118,
		curl,
		low: 1.15,
	});
	onHead(bones, built, side, place, pose(FIST), goes);
	// (All but the one.)
	const { across } = built.hands[side];
	for (const k of [1, 2, 3]) {
		const name = `${side}_hand_index_${k}`;
		const straight = new Quaternion().setFromAxisAngle(across, 0.02);
		bones.turns.set(name, bones.own(name).slerp(straight, goes.much));
	}
}

/** How far these are shut meanwhile. */
export const buries = ({ since, long }: { since: number; long: number }) =>
	0.9 * eased(since, 0.55, 0.95) * (1 - eased(since, long - 0.7, long - 0.3));
/** A hand over the brow and the eyes, that wipes down a little. */
export function buried(
	bones: Bones,
	built: Built,
	side: Side,
	goes: Goes,
	since: number,
) {
	const { eyes, lift, lips } = built;
	const rubs = 0.006 * wave(since, 0.55);
	onHead(
		bones,
		built,
		side,
		new Vector3(
			sideOf(side) * 0.022,
			eyes - lift + 0.018 + rubs,
			lips.z + 0.02,
		),
		{
			into: [-0.12, -0.12, -1],
			along: [-0.72, 0.8, 0.02],
			aside: 100,
			curl: 0.42,
			low: 1.1,
		},
		goes,
	);
}

/** A hand behind the ear. */
export function harked(bones: Bones, built: Built, side: Side, goes: Goes) {
	onHead(
		bones,
		built,
		side,
		by(built.ears[side], side, [0.022, 0.004, -0.02]),
		{
			into: [-0.42, 0, 0.9],
			along: [-0.02, 1, 0.12],
			aside: 112,
			curl: 0.5,
			low: 0.8,
		},
		goes,
	);
}
/** The ear on that side goes to what is to be heard, and the breast after it. */
export const hearkens = (much: number, hand: Side) =>
	all(about(Y, -sideOf(hand) * 30 * much), about(X, 3 * much));

/** A hand over the eyes, as a peak keeps the sun out. */
export function shaded(bones: Bones, built: Built, side: Side, goes: Goes) {
	const { eyes, lift, lips } = built;
	bones.add(`${side}_shoulder`, about(Z, sideOf(side) * 23 * goes.much));
	onHead(
		bones,
		built,
		side,
		new Vector3(sideOf(side) * 0.058, eyes - lift + 0.062, lips.z + 0.012),
		{
			into: [0.05, -1, -0.28],
			along: [-1, 0.08, 0.32],
			aside: 98,
			curl: 0.2,
			low: 0.75,
		},
		goes,
	);
}
/** Their eyes go over all of it. */
export const scans = (much: number, since: number) =>
	all(about(X, 4 * much), about(Y, 9 * much * wave(since - 0.9, 0.28)));
