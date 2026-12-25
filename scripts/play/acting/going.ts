/** How they come along: where their feet are and how they hold themselves before anything else is asked of them. */
import { Matrix4, Quaternion, Vector3 } from "three";
import { type PersonNow, stepAt, type Step } from "../../../src/play";
import type { Around } from "../../../src/player";
import { type Built, rootAt } from "./built";
import { type Gait, gaitOf } from "./gaits";
import { kept } from "./kept";
import { sinking } from "./legs";
import { type Side } from "./people";
import {
	footAt,
	type FootNow,
	planned,
	smoothed,
	printed,
	type Walk,
} from "./steps";
import { about, Bones, both, clamp, eased, mix, X } from "./turns";

export type Footing = {
	yaw: number;
	/** The height of the ground that carries them. */
	ground: number;
	/** On the stage. */
	feet: Record<Side, FootNow>;
	walks?: ReturnType<Walk["at"]> & {
		gait: Gait;
		/** How far they are down, of those who keep low as they go. */
		low: number;
	};
	/** How far the hips come down for the feet to be reached. */
	sunk?: number;
};
/** Seconds in which whoever keeps low goes down for it, and comes up again. */
const LOW = 0.7;
/** Of a round of two steps: how much later in it a foot comes down of whoever runs. */
const LATER = 0.13;
/** Moments in one step at which it is seen how far the hips have to come down. */
const FINE = 10;
const NONE = new Quaternion();
/** A foot of the stage in somebody's own frame, which is at `root`. */
export function within(
	{ ankle, turn, ...rest }: FootNow,
	root: Matrix4,
): FootNow {
	const back = root.clone().invert();
	return {
		...rest,
		ankle: ankle.clone().applyMatrix4(back),
		turn: new Quaternion().setFromRotationMatrix(back).multiply(turn),
	};
}

export function going(built: Built) {
	const walks = new WeakMap<readonly Step[], Walk & { sunk: number[] }>();

	/** Where their feet are when they neither walk nor bend. */
	function standing({ at, yaw }: PersonNow, { groundAt }: Around): Footing {
		const prints = both((side) => {
			const foot = built.feet[side];
			return printed(foot, at, yaw, foot.stands, groundAt);
		});
		return {
			yaw,
			ground: (prints.left.ground + prints.right.ground) / 2,
			feet: both((side) => {
				const { ankle, turn } = prints[side];
				return { ankle, turn, toes: 0, down: true };
			}),
		};
	}
	function footing(now: PersonNow, second: number, around: Around): Footing {
		if (!now.walk) return standing(now, around);
		const { way } = now.walk;
		const gait = gaitOf(now.walk);
		const walk = kept(walks, way, () => {
			const plan = planned(way, built, around.groundAt, gait);
			return { ...plan, sunk: sunkIn(plan, way, gait) };
		});
		const at = walk.at(second);
		const [from, to] = [way[0]!.when, way.at(-1)!.when];
		const near = Math.min(second - from, to - second);
		const low = gait.low ? eased(near, 0, Math.min(LOW, (to - from) / 2)) : 0;
		const i = clamp(at.steps * FINE, 0, walk.sunk.length - 1.001);
		return {
			sunk:
				at.goes *
				mix(walk.sunk[Math.floor(i)]!, walk.sunk[Math.floor(i) + 1]!, i % 1),
			yaw: at.yaw,
			ground: at.ground,
			feet: both((side) =>
				footAt(walk.falls[side], built.feet[side], at.steps),
			),
			walks: { ...at, gait, low },
		};
	}

	/** How far the hips are to come down all along a way for the feet to be reached: seen ahead, so that it goes softly. */
	function sunkIn(walk: Walk, way: readonly Step[], gait: Gait) {
		const count = Math.round(walk.at(way.at(-1)!.when).steps) * FINE;
		const need = Array.from({ length: count + 1 }, (_, i) => {
			const second = walk.when(i / FINE);
			const { yaw, ground, steps, ...rest } = walk.at(second);
			const [x, z] = stepAt(way, second).at;
			const root = rootAt(new Vector3(x, ground + built.lift, z), yaw);
			const bones = posture(
				0,
				{ ...rest, yaw, ground, steps, gait, low: 0 },
				0,
			);
			const feet = both((side) =>
				within(footAt(walk.falls[side], built.feet[side], steps), root),
			);
			return sinking(bones, built, feet);
		});
		const wide = Math.round(0.36 * FINE);
		const highest = need.map((_, i) =>
			Math.max(...need.slice(Math.max(0, i - wide), i + wide + 1)),
		);
		return smoothed(highest, wide);
	}

	/** How they hold themselves before anything else is asked of them: at rest, or somewhere on the way to a full walk. */
	function posture(second: number, walks: Footing["walks"], full: number) {
		const rest = built.idle.at(second + (built.seed % 23) * 1.7);
		if (!walks) return new Bones(built, rest);
		const { round, pace, goes, quick, gait, run } = walks;
		const goer = built.walk.at((((round % 1) + 1) % 1) * built.walk.seconds);
		if (run) {
			const part = (((round - LATER) % 1) + 1) % 1;
			const runner = built.run.at(part * built.run.seconds);
			for (const [name, turn] of goer.turns)
				goer.turns.set(
					name,
					turn.clone().slerp(runner.turns.get(name) ?? NONE, run),
				);
			goer.hips.lerp(runner.hips, run);
		}
		const bones = new Bones(built, rest);
		for (const [name, turn] of goer.turns) {
			// Whoever carries something keeps the breast still over it.
			const still = /spine|neck|head/.test(name) ? 0.65 * full : 0;
			// Arms swing less the shorter the steps are.
			const much = /arm|elbow|hand/.test(name)
				? mix(gait.arms / quick, 1, run)
				: 1 - still;
			bones.turns.set(name, bones.own(name).slerp(turn, pace * much));
		}
		if (gait.fore) bones.add("spine_2", about(X, pace * gait.fore));
		bones.hips.lerp(goer.hips, pace);
		// At a slow step the weight has to go right over each foot.
		bones.hips.x += 0.03 * goes * (1 - pace) * Math.sin(2 * Math.PI * round);
		bones.hips.y -= 0.004 * goes * (1 - pace);
		return bones;
	}

	return { footing, posture };
}
