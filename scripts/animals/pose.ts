/**
 * Quadruped static poses (stand, alert, family-specific sit/lie, graze) and moods.
 * Uses right-handed Euler XYZ rotations around each bone's rest head:
 *   +rx swings a downward leg BACKWARD (-Z) and pitches a forward spine DOWN (-Y).
 *   -rx swings a downward leg FORWARD (+Z) and pitches a forward spine UP (+Y).
 */
import type { PoseKind } from "./dials";
import type { FamilyName } from "./model";
import { BONE_INDEX, type BoneRest } from "./rig";
import { restPose } from "./support";

export type BoneRots = Record<number, [number, number, number]>;

export function poseRotationsFor(
	pose: PoseKind,
	family: FamilyName,
	rest: BoneRest,
	height: number,
	earDroop = 0,
): BoneRots {
	const out: BoneRots = {};
	if (earDroop > 0.05) {
		// Subtle ear pitch/roll hint on top of baked rest pose
		out[BONE_INDEX.ear_l_1] = [0.06 * earDroop, 0, -0.08 * earDroop];
		out[BONE_INDEX.ear_r_1] = [0.06 * earDroop, 0, 0.08 * earDroop];
	}

	if (pose === "stand") return out;

	if (pose === "alert") {
		Object.assign(out, {
			[BONE_INDEX.neck1]: [-0.14, 0, 0],
			[BONE_INDEX.neck2]: [-0.08, 0, 0],
			[BONE_INDEX.head]: [0.16, 0, 0],
			[BONE_INDEX.ear_l_1]: [-0.14, 0, 0],
			[BONE_INDEX.ear_r_1]: [-0.14, 0, 0],
			[BONE_INDEX.tail1]: [-0.22, 0, 0],
		});
		return out;
	}

	if (pose === "graze") {
		Object.assign(out, {
			[BONE_INDEX.neck1]: [0.68, 0, 0],
			[BONE_INDEX.neck2]: [0.46, 0, 0],
			[BONE_INDEX.head]: [-0.22, 0, 0],
			[BONE_INDEX.scapula_l]: [-0.08, 0, 0],
			[BONE_INDEX.scapula_r]: [-0.08, 0, 0],
		});
		return out;
	}

	return restPose(rest, family, height, pose).rotations;
}
