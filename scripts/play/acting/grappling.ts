/**
 * Two who wrestle: bent to each other, one foot far behind, a hand of each on the shoulder of the other and one at their
 * arm; and now the one gives way, now the other. Places are from the middle between their own feet, on the ground there.
 */
import { Vector3 } from "three";
import { arm, laid, type Touch } from "./arms";
import type { Built } from "./built";
import type { Other, Pair } from "./pairs";
import { type Side, sides } from "./people";
import { sideOf } from "./poses";
import type { FootNow } from "./steps";
import { about, type Bones, both, X, Y, Z } from "./turns";

/** Degrees that they are bent; metres that this takes their hips back and down; and that the one pushes the other. */
const BENT = 34;
const BACK = 0.13;
const DOWN = 0.09;
const PUSHES = 0.075;
/** Metres from the middle of somebody to the joint of their shoulder. */
const WIDE = 0.16;
/** Of a leg's length: how far behind and before them their feet are. */
const STEPS: Record<Side, number> = { left: 0.16, right: -0.34 };

/** The shoulders of whoever is bent so: how high, and how far before the middle between their feet. */
function shouldersOf({ shoulders, hips: [, y] }: Other) {
	const [sin, cos] = [
		Math.sin((BENT * Math.PI) / 180),
		Math.cos((BENT * Math.PI) / 180),
	];
	const up = shoulders - y;
	return { high: y + up * cos - DOWN, ahead: up * sin - BACK };
}

export function grappling(
	bones: Bones,
	built: Built,
	{ much, sway }: Pair,
	other: Other,
	feet: Record<Side, FootNow>,
) {
	const push = PUSHES * sway;
	bones.hips.z += much * (push - BACK);
	bones.hips.y -= much * DOWN;
	bones.add(
		"hips",
		about(Y, 4 * sway * much).multiply(about(X, 0.7 * BENT * much)),
	);
	for (const name of ["spine_1", "spine_2", "spine_3"])
		bones.add(name, about(X, 0.1 * BENT * much));
	bones.add("spine_1", about(Z, -7 * much));
	const lay = (bones: Bones) => {
		const { high, ahead } = shouldersOf(other);
		for (const { side } of sides) {
			const g = sideOf(side);
			const over = side === "left";
			const at = new Vector3(
				g * (over ? WIDE - 0.01 : WIDE + 0.075),
				high + other.up - built.lift + (over ? 0.075 : -0.1),
				other.far - ahead + push + (over ? 0.03 : -0.03),
			);
			const to: Touch = {
				palm: at,
				into: (over
					? new Vector3(0, -1, 0.15)
					: new Vector3(-g, 0.1, 0.2)
				).normalize(),
				along: (over
					? new Vector3(0, 0.1, 1)
					: new Vector3(0, 0.25, 1)
				).normalize(),
			};
			const how = {
				aside: over ? 60 : 44,
				curl: over ? 0.7 : 0.9,
				along: to.along!,
				firm: 1,
				low: 0.8,
			};
			laid(bones, arm(bones, built, side, to, how).turns, much);
		}
	};
	return {
		bent: { deep: 0, open: 12 * much, pitch: 0.7 * BENT * much },
		feet: stepped(feet, built, much),
		lay,
	};
}
/** Each foot goes there in half of the time, one after the other. */
function stepped(
	feet: Record<Side, FootNow>,
	{ leg }: Built,
	much: number,
): Record<Side, FootNow> {
	return both((side, g) => {
		const part = side === "left" ? much * 2 : much * 2 - 1;
		const gone = Math.min(1, Math.max(0, part));
		if (!gone) return feet[side];
		const foot = feet[side];
		const ankle = foot.ankle.clone();
		ankle.x += g * 0.05 * leg * gone;
		ankle.z += STEPS[side] * leg * gone;
		ankle.y += 0.05 * Math.sin(Math.PI * gone);
		return {
			...foot,
			ankle,
			turn: about(Y, side === "right" ? -22 * gone : 0).multiply(foot.turn),
			down: gone === 1,
		};
	});
}
