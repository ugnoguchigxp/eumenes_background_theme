/** Looking: the eyes go first, then the head, then the breast, each as far as it can. */
import { Euler, Quaternion, Vector3 } from "three";
import type { Built } from "./built";
import { type Side, sides } from "./people";
import {
	about,
	all,
	type Bones,
	clamp,
	eased,
	inverse,
	mix,
	most,
	within,
	X,
	Y,
} from "./turns";

/** Which way something is from the eyes: degrees to the left, degrees down, and metres. */
type Way = { left: number; down: number; far: number };
export type Gaze = {
	/** What they look at when nothing is said: ahead of them. */
	ahead: Way;
	/** From one thing to the next, and how far they have turned: places in the person's own frame. */
	before?: Vector3;
	at?: Vector3;
	how: number;
	/** What they have to look at for what their hands do, and how much they do. */
	work?: { at: Vector3; much: number };
	/** What they have in both hands, as a ball: no face goes into it. */
	thing?: Ball;
	/** Degrees that their head goes round at the most, if a hand is at it that has to stay there. */
	round?: number;
};
export type Ball = { at: Vector3; wide: number };
const DEG = 180 / Math.PI;
/** Degrees that a head goes round at the most. */
export const ROUND = 72;
/** Degrees that a head can be held up from a bent back. */
const RAISED = 66;

function wayTo(place: Vector3 | undefined, eyes: Vector3, ahead: Way): Way {
	if (!place) return ahead;
	const { x, y, z } = place.clone().sub(eyes);
	const far = Math.hypot(x, y, z);
	// What is so near is in their hands or before their knees, even where a bent head has gone past it.
	const off = eased(far, 0.6, 1.1);
	const flat = Math.hypot(x, mix(most(z, 0, 0.05), z, off));
	// What is all but under their chin has no left and right.
	const aside = eased(flat / (far || 1), 0.15, 0.6);
	const left = Math.atan2(x, most(z, 0.35 * Math.abs(y), 0.05)) * DEG;
	// What is right behind them they let be: nobody's head goes from one shoulder to the other for it.
	const seen =
		1 - eased(Math.abs(Math.atan2(x, z)) * DEG, 115, 165) * aside * off;
	return {
		left: left * aside * seen + ahead.left * (1 - seen),
		down: mix(ahead.down, Math.atan2(-y, flat) * DEG, seen),
		far,
	};
}
const between = (a: Way, b: Way, t: number): Way => ({
	left: mix(a.left, b.left, t),
	down: mix(a.down, b.down, t),
	far: 1 / mix(1 / Math.max(0.15, a.far), 1 / Math.max(0.15, b.far), t),
});
const eyesOf = (bones: Bones) =>
	bones.at("left_eye").add(bones.at("right_eye")).multiplyScalar(0.5);

function aimed(gaze: Gaze, eyes: Vector3, from: number, to: number): Way {
	const { ahead, before, at, how, work } = gaze;
	const own = between(
		wayTo(before, eyes, ahead),
		wayTo(at, eyes, ahead),
		eased(how, from, to),
	);
	return work ? between(own, wayTo(work.at, eyes, ahead), work.much) : own;
}

/** The breast turns a little to what is looked at, but for somebody whose arms are full (`free` 0). */
export function chestTurned(bones: Bones, gaze: Gaze, free: number) {
	const { left } = aimed(gaze, eyesOf(bones), 0.12, 1);
	const turn = about(Y, (within(left * 0.2, 16) * free) / 3);
	for (const name of ["spine_1", "spine_2", "spine_3"]) bones.add(name, turn);
}

/** Turns the head as near to `wanted` as the neck lets it, and the neck with it. */
function headed(bones: Bones, wanted: Quaternion) {
	const { x, y, z } = new Euler().setFromQuaternion(
		inverse(bones.turn("spine_3")).multiply(wanted),
		"YXZ",
	);
	const limited = (angle: number, end: number) =>
		within(angle * DEG, end) / DEG;
	const turn = new Quaternion().setFromEuler(
		new Euler(limited(x, 62), limited(y, 74), limited(z, 32), "YXZ"),
	);
	const neck = new Quaternion().slerp(turn, 0.42);
	bones.turns.set("neck", neck);
	bones.turns.set("head", inverse(neck).multiply(turn));
}

/** Metres from the face to what they hold; less than 0 if it is in it. */
function clearOf(bones: Bones, { profile }: Built, { at, wide }: Ball) {
	const [rest, head] = [bones.rest("head"), bones.at("head")];
	const turn = bones.turn("head");
	return (
		Math.min(
			...profile.map((it) =>
				it.clone().sub(rest).applyQuaternion(turn).add(head).distanceTo(at),
			),
		) - wide
	);
}
/** Degrees down that they look with their head as far up as it goes. */
function highest(bones: Bones) {
	const up = Y.clone().applyQuaternion(bones.turn("spine_3"));
	return Math.max(-25, Math.atan2(up.z, up.y) * DEG - RAISED);
}
/** How far their face can keep from it, bent as they are. */
export function clearest(bones: Bones, built: Built, thing: Ball) {
	headed(bones, about(X, highest(bones)));
	return clearOf(bones, built, thing);
}

/** `level` is how the head is held when it looks straight ahead; `nod` is what else it does. */
export function looked(
	bones: Bones,
	built: Built,
	gaze: Gaze,
	level: Quaternion,
	nod: Quaternion,
) {
	// (Seen from where their eyes will about be: on a bent back a head that hangs from it is far from there.)
	headed(bones, about(X, 45).multiply(level));
	const head = aimed(gaze, eyesOf(bones), 0.04, 1);
	// (The eyes do the rest, and all of what is only a little to the side.)
	const bowed = (down: number) => {
		const aside = about(Y, within(head.left * 0.74, gaze.round ?? ROUND));
		headed(bones, all(aside, about(X, down), nod, level));
	};
	const bow = within(head.down * 0.7, 60);
	bowed(bow);
	const { thing } = gaze;
	// They hold their head up from what they have in their hands, by no more than it takes.
	if (thing && clearOf(bones, built, thing) < 0) {
		let [free, into] = [Math.min(bow, highest(bones)), bow];
		for (let i = 0; i < 9; i++) {
			const half = (free + into) / 2;
			bowed(half);
			if (clearOf(bones, built, thing) < 0) into = half;
			else free = half;
		}
		bowed(free);
	}

	const now = eyesOf(bones);
	const { left, down, far } = aimed(gaze, now, 0, 0.42);
	const [side, low] = [left / DEG, down / DEG];
	const seen = new Vector3(
		Math.sin(side) * Math.cos(low),
		-Math.sin(low),
		Math.cos(side) * Math.cos(low),
	)
		.multiplyScalar(clamp(far, 0.2, 30))
		.add(now);
	const back = inverse(bones.turn("head"));
	for (const [i, name] of sides.map(({ side }): [number, Side] => [
		side === "left" ? 0 : 1,
		side,
	])) {
		const to = seen
			.clone()
			.sub(bones.at(`${name}_eye`))
			.applyQuaternion(back);
		const turned = within(Math.atan2(to.x, to.z) * DEG, 34) / DEG;
		const sunk =
			within(Math.atan2(-to.y, Math.hypot(to.x, to.z)) * DEG, 26) / DEG;
		bones.turns.set(
			`${name}_eye`,
			new Quaternion().setFromUnitVectors(
				built.sight[i]!,
				new Vector3(
					Math.sin(turned) * Math.cos(sunk),
					-Math.sin(sunk),
					Math.cos(turned) * Math.cos(sunk),
				),
			),
		);
	}
}
