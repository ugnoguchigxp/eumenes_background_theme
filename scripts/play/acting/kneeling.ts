/** Down on one knee and up again, as whoever begs, swears or asks for a hand. The other knee is before them, and their back stays upright. */
import { Vector3 } from "three";
import { laid } from "./arms";
import type { Goes } from "./at-head";
import type { Built } from "./built";
import { onBreast } from "./outbursts";
import { type Side, sides } from "./people";
import { put, sideOf } from "./poses";
import { type FootNow, printed, raisedHeel } from "./steps";
import { about, both, Bones, eased, mix, X } from "./turns";

/** Metres from the middle of a knee to the ground that it is on, and that their hips go back for the foot that goes ahead. */
const KNEE = 0.062;
const BACK = 0.12;
/** Degrees that the foot behind is up on its toes, those that its heel is over them by the shoe with it. */
const TIPS = 72;
/** Metres that a foot is off the ground on its way, and that the one before goes outwards. */
const RAISED = 0.035;
const OUT = 0.03;
/** Of how far they are in it: the feet go first, and then the hips come down between them. */
const steps = (much: number) => eased(much, 0, 0.62);
const sinks = (much: number) => eased(much, 0.18, 1);

const partsOf = (bones: Bones, side: Side) => {
	const [hip, knee, foot] = ["leg", "knee", "foot"].map((name) =>
		bones.rest(`${side}_${name}`),
	) as [Vector3, Vector3, Vector3];
	return { thigh: hip.distanceTo(knee), shin: knee.distanceTo(foot) };
};
/** Lets them down on the knee of that side: how they are bent for it. */
export function knelt(bones: Bones, built: Built, side: Side, much: number) {
	const part = sinks(much);
	const { thigh } = partsOf(bones, side);
	const lower = bones.at(`${side}_leg`).y + built.lift - thigh - KNEE;
	bones.hips.y -= lower * part;
	bones.hips.z -= BACK * part;
	// (Their weight is over neither foot.)
	bones.hips.x *= 1 - part;
	bones.add("hips", about(X, 4 * much));
	bones.add("spine_2", about(X, -3 * much));
	return { deep: part, open: 0, pitch: 4 * much };
}
/** Where their feet are meanwhile: that of the knee behind them on its toes, and the other before them. */
export function kneltFeet(
	feet: Record<Side, FootNow>,
	built: Built,
	knee: Side,
	much: number,
	ground: (x: number, z: number) => number,
): Record<Side, FootNow> {
	if (much <= 0) return feet;
	const part = steps(much);
	const upright = new Bones(built, built.idle.at(0));
	return both((side) => {
		const foot = built.feet[side];
		const { x, z, out } = foot.stands;
		// (Its toes go straight ahead: a knee goes the way of its foot, and this one would else come down far out to the side.)
		const print = (goes: number, on = 1) => {
			const own = {
				x: x + (side === knee ? 0 : sideOf(side) * OUT * on),
				z: z + goes,
				out: side === knee ? out * (1 - on) : out,
			};
			return printed(foot, [0, 0], 0, own, ground);
		};
		const { thigh, shin } = partsOf(upright, side);
		// (By where the hips are at the end, and not just now.)
		const hip = upright.at(`${side}_leg`).z - BACK;
		const down = side === knee;
		const toes = new Vector3(0, 0, 1).applyQuaternion(print(0).turn);
		const tips = down ? TIPS + (Math.asin(toes.y) * 180) / Math.PI : 0;
		const own = raisedHeel(print(0), foot, tips).ankle;
		const far = down
			? hip -
				Math.sqrt(shin ** 2 - (own.y + built.lift - ground(0, 0) - KNEE) ** 2)
			: hip + 0.97 * thigh;
		const now = raisedHeel(
			print((far - own.z) * part, part),
			foot,
			tips * part,
		);
		const ankle = now.ankle.clone();
		// (From wherever it stood before.)
		ankle.addScaledVector(
			feet[side].ankle.clone().sub(raisedHeel(print(0, 0), foot, 0).ankle),
			1 - part,
		);
		ankle.y += RAISED * Math.sin(Math.PI * part);
		return { ...now, ankle, down: part === 1 };
	});
}
/** Both hands clasped, held out to whom they beg; or the one that is free on their breast. */
export function begged(
	bones: Bones,
	built: Built,
	free: readonly Side[],
	goes: Goes,
	since: number,
) {
	if (free.length < 2) {
		for (const side of free) onBreast(bones, built, side, goes);
		return;
	}
	const { much } = goes;
	const x = Math.abs(bones.at("left_arm").x) / built.arm;
	// (They shake a little, as if to say it again.)
	const shakes = 0.012 * Math.sin(2 * Math.PI * 1.3 * since);
	for (const { side, g } of sides)
		laid(
			bones,
			put(bones, built, side, {
				at: [-x + 0.035, -0.12 + 0.02 * g + shakes, mix(0.6, 0.66, much)],
				into: [-1, 0.05 * g, -0.1],
				along: [-0.35, 0.72, 0.62],
				aside: 74,
				curl: 1.15,
				low: 0.95,
			}),
			much,
		);
}
