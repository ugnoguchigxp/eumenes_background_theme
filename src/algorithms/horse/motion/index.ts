/**
 * How a horse moves: its pose at any second by itself, from what it does and how far it has gone. Nothing is
 * remembered from one picture to the next.
 */
import { randomOf } from "../../random";
import { smooth, type V } from "../../vector";
import { acted, type HorseAct, resting } from "./acts";
import { going, type Going } from "./gait";
import {
	type Built,
	feet,
	type FootName,
	type Pose,
	poseOf,
	square,
	type Stance,
	toeOf,
} from "./stance";

export {
	beatOf,
	type HorseAct,
	horseActs,
	type HorseHow,
	tapping,
} from "./acts";
export {
	type GaitName,
	gaits,
	type Going,
	landings,
	paced,
	type Way,
} from "./gait";
export { type Path, pathOf, pathsOf, type Post, turnsIn, wayOn } from "./path";
export {
	type Built,
	muzzleOf,
	placeIn,
	type Pose,
	type Stance,
} from "./stance";

export type HorseNow = {
	second: number;
	/** What it does by itself (its ears, its tail, its eyes) hangs on this. */
	seed: number;
	acts: readonly HorseAct[];
	going?: Going;
	/** How free all its feet are to be shifted, 0 to 1; if it is not said, not at all while it goes. */
	rests?: number;
	/** Where it looks as long as it does nothing else, from the middle between its feet. */
	eyes?: V;
};

/** The place that something has in a run of stretches of so many seconds, and what is drawn for that stretch. */
function stretch(second: number, long: number, ...keys: number[]) {
	const k = Math.floor(second / long);
	return { u: second - k * long, random: randomOf(...keys, k) };
}
/** Up and down again once in `lasts` seconds from `from` on. */
const once = (u: number, from: number, lasts: number) =>
	smooth(from, from + lasts * 0.35, u) *
	smooth(from + lasts, from + lasts * 0.55, u);

/** What it does when it does nothing: it breathes, flicks an ear, swishes its tail, blinks, and shifts its weight. */
function idles(
	now: Stance,
	second: number,
	seed: number,
	H: number,
	stands: number,
) {
	const breath = Math.sin((second * 2 * Math.PI) / 4.2 + seed);
	now.root = [now.root[0], now.root[1] + 0.0018 * H * breath, now.root[2]];
	now.low += 0.012 * breath + 0.02 * Math.sin(second * 0.43 + seed * 1.7);
	now.left += 0.05 * Math.sin(second * 0.31 + seed) * stands;
	(["L", "R"] as const).forEach((side, k) => {
		const { u, random } = stretch(second + k * 1.3, 2.9, seed, 21 + k);
		if (random() < 0.62) {
			const w = once(u, random() * 1.6, 0.5 + 0.7 * random());
			const [back, aside] = [0.5 * random(), 0.9 * random()];
			now.ears[side].back += w * back;
			now.ears[side].aside += w * aside;
		}
	});
	{
		const { u, random } = stretch(second, 3.7, seed, 25);
		now.lids = Math.max(now.lids, once(u, random() * 3, 0.24));
	}
	{
		const { u, random } = stretch(second, 5.3, seed, 26);
		const w = random() < 0.7 ? once(u, random() * 2.6, 1.9) : 0;
		const way = random() < 0.5 ? -1 : 1;
		now.tail.swing += way * w * 0.55 * Math.sin(u * 3.6);
		now.tail.tip += way * w * 1.15 * Math.sin(u * 3.6 - 0.9);
	}
	now.tail.tip += 0.06 * Math.sin(second * 0.9 + seed);
	{
		const { u, random } = stretch(second, 17, seed, 27);
		const w = smooth(1, 2.6, u) * smooth(16.6, 15, u) * stands;
		if (random() < 0.55) resting(now, random() < 0.5 ? "LH" : "RH", w, H);
	}
}

/** How much of it a horse gives to what it is at from one second to another: it stands on all four before, and for a little after. */
export const givenTo = (from: number, to: number, second: number) =>
	smooth(from - 1.2, from, second) * smooth(to + 0.8, to, second);

export function stanceAt(
	built: Built,
	{ second, seed, acts, going: goes, eyes, rests = goes ? 0 : 1 }: HorseNow,
): Stance {
	const { skeleton, measures } = built;
	const H = measures.high;
	const now = square();
	/** How much all four of its feet are its own to stand on: those that are asked for something are not shifted. */
	const busy = Math.max(
		0,
		...acts.map(({ from, lasts }) => givenTo(from, from + lasts, second)),
	);
	const walks = goes && goes.gone > 0 && goes.gone < goes.total;
	idles(now, second, seed, H, Math.min(rests, 1 - busy));
	if (walks) {
		const stands = Object.fromEntries(
			feet.map((name) => {
				const [, , z] = toeOf(skeleton, H, name[1] === "F");
				const joint = skeleton.spots[name[1] === "F" ? "hoof" : "heel"];
				return [
					name,
					[joint[0] * (name[0] === "L" ? 1 : -1), 0, joint[2] + z] as V,
				];
			}),
		) as Record<FootName, V>;
		const {
			feet: down,
			root,
			pitch,
			roll,
			stride,
			calm,
		} = going(goes, H, stands);
		now.feet = down;
		now.root = [
			now.root[0] + root[0],
			now.root[1] + root[1],
			now.root[2] + root[2],
		];
		now.pitch += pitch;
		now.roll += roll;
		const beat = 2 * Math.PI * stride;
		// It nods as it walks, once for each fore foot; and its tail and its back go from side to side.
		now.low +=
			calm *
			(goes.gait === "walk"
				? 0.1 + 0.055 * Math.sin(2 * beat + 0.9)
				: goes.gait === "canter"
					? 0.1 * Math.sin(beat + 0.6)
					: 0);
		now.nose += calm * 0.03 * Math.sin(2 * beat + 0.2);
		now.bend += calm * 0.03 * Math.sin(beat);
		now.tail.swing += calm * 0.2 * Math.sin(beat);
		now.tail.tip += calm * 0.35 * Math.sin(beat - 0.9);
		now.tail.lift +=
			calm * (goes.gait === "walk" ? 0.08 : goes.gait === "trot" ? 0.4 : 0.65);
	}
	if (eyes)
		acted(
			built,
			now,
			{ how: "look", from: second - 100, lasts: 200, to: eyes },
			second,
			seed,
		);
	for (const act of acts) acted(built, now, act, second, seed);
	return now;
}
export const horseAt = (built: Built, now: HorseNow): Pose =>
	poseOf(built, stanceAt(built, now));
/** It stands square, and does nothing at all. */
export const still = (built: Built): Pose => poseOf(built, square());
