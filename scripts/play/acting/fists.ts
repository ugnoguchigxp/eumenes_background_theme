/** Gestures of a closed hand: one that shakes, one that is drawn in, a thumb that is up or down; and feet that stamp. */
import { Quaternion, Vector3 } from "three";
import { laid } from "./arms";
import type { Built } from "./built";
import type { Side } from "./people";
import { type Put, put } from "./poses";
import type { FootNow } from "./steps";
import { about, type Bones, both, eased, mix, X, Z } from "./turns";

/** How far fingers are bent that make a fist. */
const FIST = 3.4;
const wave = (t: number, often: number) => Math.sin(2 * Math.PI * often * t);

/** A fist before the breast that shakes, the shoulder of it drawn up. */
export function clenched(
	bones: Bones,
	built: Built,
	side: Side,
	much: number,
	since: number,
) {
	const g = side === "left" ? 1 : -1;
	bones.add(`${side}_shoulder`, about(Z, g * 7 * much));
	// (Never quite even: it comes and goes.)
	const shakes = 0.012 * eased(much, 0.6, 1) * (0.7 + 0.3 * wave(since, 0.6));
	laid(
		bones,
		put(bones, built, side, {
			at: [
				-0.06 + shakes * wave(since, 7.3),
				-0.18 + shakes * wave(since, 8.9),
				0.52,
			],
			into: [-0.35, 0.1, -1],
			along: [-0.35, 1, 0.3],
			aside: 34,
			curl: FIST,
			low: 0.9,
		}),
		much,
	);
}

/** Seconds from which on the fist is drawn in, and by which it is. */
export const PUMPS = [0.72, 1] as const;
/** A fist goes up before the shoulder and is drawn in to the side. */
export function pumped(
	bones: Bones,
	built: Built,
	side: Side,
	much: number,
	since: number,
) {
	const goes = eased(since, ...PUMPS);
	const holds = 0.008 * goes * (1 - eased(since, 1.1, 1.7)) * wave(since, 7);
	laid(
		bones,
		put(bones, built, side, {
			at: [
				mix(0.12, 0.2, goes),
				mix(0.16, -0.2, goes) + holds,
				mix(0.5, 0.36, goes),
			],
			into: [-0.42, 0.12, -0.9],
			along: [-0.1, mix(0.82, 0.72, goes), mix(0.25, 0.68, goes)],
			aside: 24,
			curl: FIST,
			low: 0.9,
		}),
		much,
	);
}

/** A closed hand before them whose thumb is up; or down, the arm turned over for it. */
export function thumbed(
	bones: Bones,
	built: Built,
	side: Side,
	much: number,
	since: number,
	up: boolean,
) {
	/** It is put forward a little once it is there, so that it says something. */
	const says = eased(since, 0.85, 1.1) * (1 - eased(since, 1.15, 1.5));
	const pose: Put = up
		? {
				at: [0.02, -0.12 + 0.04 * says, 0.7 + 0.05 * says],
				into: [-1, 0, 0.1],
				along: [-0.12, 0.12, 1],
				aside: 22,
				curl: FIST,
				low: 0.9,
			}
		: {
				at: [0.06, -0.18 - 0.05 * says, 0.64],
				into: [0.98, -0.15, 0.08],
				along: [-0.12, -0.15, 0.98],
				aside: 58,
				curl: FIST,
				low: 0.4,
			};
	const turns = put(bones, built, side, pose);
	for (const [name, turn] of thumbOut(bones, side)) turns.set(name, turn);
	laid(bones, turns, much);
}
/** A thumb stretched away from the fingers, square to them. */
function thumbOut(bones: Bones, side: Side): [string, Quaternion][] {
	const at = (name: string) => bones.rest(`${side}_hand_${name}`);
	const [root, middle, tip] = [1, 2, 3].map((k) => at(`thumb_${k}`)) as [
		Vector3,
		Vector3,
		Vector3,
	];
	const way = at("index_1").sub(at("pinky_1")).normalize();
	const [first, second] = [middle.clone().sub(root), tip.clone().sub(middle)];
	const out = new Quaternion().setFromUnitVectors(first.normalize(), way);
	// (The next joint only makes it straight.)
	const on = new Quaternion().setFromUnitVectors(second.normalize(), first);
	return [
		[`${side}_hand_thumb_1`, out],
		[`${side}_hand_thumb_2`, on],
		[`${side}_hand_thumb_3`, new Quaternion()],
	];
}

/** How often feet stamp in a second, one after the other, and how high one goes: in metres, of a leg as long as `LEG`. */
const OFTEN = 1.7;
const HIGH = 0.13;
const LEG = 0.8;
/** How high a foot is just then, 0 to 1: it goes up softly and comes down hard. */
function lifted(since: number, side: Side) {
	const t = (since * OFTEN + (side === "left" ? 0.5 : 0)) % 1;
	return t < 0.32
		? eased(t, 0, 0.32)
		: t < 0.5
			? 1 - ((t - 0.32) / 0.18) ** 2
			: 0;
}
type Stamping = { much: number; since: number };
/** Feet that stamp, each where it stands. */
export function stampedBy(
	feet: Record<Side, FootNow>,
	{ leg }: Built,
	{ much, since }: Stamping,
): Record<Side, FootNow> {
	return both((side) => {
		const foot = feet[side];
		const high = much * lifted(since, side);
		if (!high) return foot;
		const ankle = foot.ankle.clone();
		ankle.y += (HIGH * leg * high) / LEG;
		ankle.z += 0.02 * high;
		return {
			...foot,
			ankle,
			turn: about(X, 12 * high).multiply(foot.turn),
			down: false,
		};
	});
}
/** Their weight goes to the foot that stands, and down with each stamp. */
export function stamps(bones: Bones, { much, since }: Stamping) {
	const [left, right] = [lifted(since, "left"), lifted(since, "right")];
	bones.hips.x += 0.028 * much * (right - left);
	bones.hips.y -= 0.016 * much * (1 - Math.max(left, right));
}
/** Two fists beside them that go down with the foot of the other side. */
export function drummed(
	bones: Bones,
	built: Built,
	side: Side,
	much: number,
	since: number,
) {
	const goes = lifted(since, side === "left" ? "right" : "left");
	laid(
		bones,
		put(bones, built, side, {
			at: [0.2, -0.6 + 0.15 * goes, 0.42],
			into: [-1, 0, 0],
			along: [-0.05, 0.1 + 0.35 * goes, 1],
			aside: 26,
			curl: FIST,
			low: 0.9,
		}),
		much,
	);
}
