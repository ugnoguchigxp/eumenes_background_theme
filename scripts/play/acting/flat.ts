/**
 * Falling flat: over their heels, stiff as a board, until they lie on their back, and there they stay. They come down to
 * the ground as it is there, with their seat first, and shoulders, head and heels give until they lie on it as well.
 */
import { Matrix4, Vector3 } from "three";
import type { PersonNow } from "../../../src/play";
import { tipped } from "../../../src/player/fallen";
import { arm, laid } from "./arms";
import type { Built } from "./built";
import { looked } from "./gaze";
import { stood } from "./legs";
import { bent, moved, type Side, sides } from "./people";
import type { FootNow } from "./steps";
import { about, Bones, both, clamp, eased, mix, X } from "./turns";

type Ground = (z: number) => number;
/** How they lie once they do: how far they have tipped over, in radians, and degrees that breast and head go back for it. */
export type Flat = { angle: number; breast: number; head: number };

/** Seconds from when they begin to fall in which their arms go out, and what of a leg's bend is left in it. */
const ARMS = [0.15, 1.25] as const;

/** Corners of their back as they stand so. */
export const backOf = (bones: Bones, { rig, joints, back }: Built) =>
	bent(back.at, back, moved(rig, joints, bones.stance()));
/** How high over the ground a corner is that has tipped over so far about `heel`. */
const over = (
	at: Float32Array,
	i: number,
	heel: number,
	angle: number,
	ground: Ground,
) => {
	const [y, z] = [at[i + 1]!, at[i + 2]! - heel];
	const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
	return y * cos + z * sin - ground(heel - y * sin + z * cos);
};
const heelOf = ({ feet }: Built) =>
	Math.min(...sides.map(({ side }) => feet[side].stands.z + feet[side].back));

/** Feet side by side, the toes a little out: as they stand, one may be before the other. */
export function evened(
	feet: Record<Side, FootNow>,
	{ feet: own }: Built,
	much: number,
): Record<Side, FootNow> {
	const least = Math.min(own.left.stands.z, own.right.stands.z);
	return both((side) => {
		const foot = feet[side];
		const ankle = foot.ankle.clone();
		ankle.z = mix(ankle.z, least, much);
		return { ...foot, ankle, down: foot.down && !much };
	});
}

/** Bends them as they lie, so `much` of it. */
export function stiff(bones: Bones, { breast }: Flat, much: number) {
	for (const name of ["spine_1", "spine_2", "spine_3"])
		bones.add(name, about(X, (-breast * much) / 3));
}
/** What hangs before their legs comes to lie on them. */
export function covered(bones: Bones, { slack, drop }: Built, much: number) {
	bones.add("hem_front", about(X, slack * much));
	bones.add("hem_front_low", about(X, drop * much));
}

/** They look straight before them, which is up in the end, their head so far back. */
export const upward = { left: 0, down: 0, far: 9 };
export const tippedBack = (degrees: number) => about(X, -degrees);

/** Worked out once for whoever falls somewhere. */
export function lyingFlat(
	built: Built,
	feet: Record<Side, FootNow>,
	ground: Ground,
): Flat {
	const heel = heelOf(built);
	const as = (breast: number, head: number) => {
		const bones = new Bones(built, built.idle.at(0));
		const level = bones.turn("head");
		stiff(bones, { angle: 0, breast, head }, 1);
		stood(bones, built, evened(feet, built, 1), { deep: 0, open: 0, pitch: 0 });
		const gaze = { ahead: upward, how: 0 };
		looked(bones, built, gaze, level, tippedBack(head));
		return { bones, at: backOf(bones, built) };
	};
	const { bones, at } = as(0, 0);
	const [hips, breast, neck] = ["hips", "spine_3", "neck"].map(
		(name) => bones.at(name).y,
	) as [number, number, number];
	/** The lowest of all corners between two heights. */
	const least = (
		at: Float32Array,
		angle: number,
		from: number,
		to: number,
	): [far: number, y: number] => {
		let [far, y] = [Infinity, 0];
		for (let i = 0; i < at.length; i += 3) {
			const high = at[i + 1]!;
			if (high < from || high > to) continue;
			const it = over(at, i, heel, angle, ground);
			if (it < far) [far, y] = [it, high];
		}
		return [far, y];
	};
	let angle = Math.PI / 2;
	// Heels and seat on the ground.
	for (let i = 0; i < 6; i++) {
		const [low, a] = least(at, angle, 0, 0.3 * hips);
		const [seat, b] = least(at, angle, 0.8 * hips, breast);
		angle += (seat - low) / (b - a);
	}
	const lies = (at: Float32Array) => least(at, angle, 0, breast)[0];
	/** Degrees at which that part of them comes to lie as low as their seat does. */
	const down = (gap: (degrees: number) => number, most: number) => {
		let [a, b] = [-most, most];
		for (let i = 0; i < 9; i++) {
			const half = (a + b) / 2;
			if (gap(half) > 0) a = half;
			else b = half;
		}
		return (a + b) / 2;
	};
	const back = down((degrees) => {
		const { at } = as(degrees, 0);
		return least(at, angle, breast, neck)[0] - lies(at);
	}, 24);
	const head = down((degrees) => {
		const { at } = as(back, degrees);
		return least(at, angle, neck + 0.03, Infinity)[0] - lies(at);
	}, 34);
	return { angle, breast: back, head };
}

/** Lays their arms out beside them. `much`: how far they are over. */
export function sprawled(
	bones: Bones,
	built: Built,
	{ since }: NonNullable<PersonNow["startle"]>,
	back: number,
) {
	const long = built.arm;
	const much = eased(since, ...ARMS);
	for (const { side, g } of sides) {
		const shoulder = bones.at(`${side}_arm`);
		const out = side === "left" ? 0.62 : 0.5;
		const { turns } = arm(
			bones,
			built,
			side,
			{
				palm: new Vector3(
					shoulder.x + g * out * long,
					shoulder.y - (side === "left" ? 0.7 : 0.78) * long,
					back + 0.02,
				),
				into: new Vector3(g * 0.25, 0, -1).normalize(),
				along: new Vector3(g * 0.6, -0.8, 0).normalize(),
			},
			{
				aside: 80,
				curl: 0.45,
				along: new Vector3(g * 0.6, -0.8, 0).normalize(),
				firm: 0.6,
			},
		);
		laid(bones, turns, much);
	}
	return much;
}

/** How far they are over, 0 to 1. */
export const overBy = (startle: NonNullable<PersonNow["startle"]>) =>
	clamp(tipped({ startle }) / (Math.PI / 2));

/** What takes them, as they stand, over their heels and down to the ground: in their own frame. */
export function toppled(
	bones: Bones,
	built: Built,
	flat: Flat,
	much: number,
	ground: Ground,
): Matrix4 {
	const heel = heelOf(built);
	const angle = flat.angle * much;
	const at = backOf(bones, built);
	let least = Infinity;
	for (let i = 0; i < at.length; i += 3)
		least = Math.min(least, over(at, i, heel, angle, ground));
	return new Matrix4()
		.makeTranslation(0, -least, heel)
		.multiply(new Matrix4().makeRotationX(-angle))
		.multiply(new Matrix4().makeTranslation(0, 0, -heel));
}
/** Where the ground is under their back, in the frame that they stand in. */
export function lowest(bones: Bones, built: Built) {
	const at = backOf(bones, built);
	let least = Infinity;
	for (let i = 2; i < at.length; i += 3) least = Math.min(least, at[i]!);
	return least;
}
