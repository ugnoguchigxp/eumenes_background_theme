/**
 * Quadruped static poses (stand, alert, family-specific sit/lie, graze) and moods.
 * Uses right-handed Euler XYZ rotations around each bone's rest head:
 *   +rx swings a downward leg BACKWARD (-Z) and pitches a forward spine DOWN (-Y).
 *   -rx swings a downward leg FORWARD (+Z) and pitches a forward spine UP (+Y).
 */
import type { PoseKind } from "./dials";
import type { FamilyName } from "./model";
import { BONE_INDEX } from "./rig";

export type BoneRots = Record<number, [number, number, number]>;

export function poseRotationsFor(
	pose: PoseKind,
	family: FamilyName,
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

	if (pose === "sit" && family === "carnivore") {
		// Grounded carnivore sit with balanced front/hind paw heights
		Object.assign(out, {
			[BONE_INDEX.pelvis]: [-0.38, 0, 0],
			[BONE_INDEX.spine1]: [-0.04, 0, 0],
			[BONE_INDEX.spine2]: [0.02, 0, 0],
			[BONE_INDEX.chest]: [0.04, 0, 0],
			[BONE_INDEX.neck1]: [0.24, 0, 0],
			[BONE_INDEX.neck2]: [0.12, 0, 0],
			[BONE_INDEX.head]: [0.08, 0, 0],
			[BONE_INDEX.thigh_l]: [-0.82, 0.14, 0],
			[BONE_INDEX.shin_l]: [1.38, 0, 0],
			[BONE_INDEX.metatarsus_l]: [-0.22, 0, 0],
			[BONE_INDEX.thigh_r]: [-0.82, -0.14, 0],
			[BONE_INDEX.shin_r]: [1.38, 0, 0],
			[BONE_INDEX.metatarsus_r]: [-0.22, 0, 0],
			[BONE_INDEX.scapula_l]: [0.18, 0, 0],
			[BONE_INDEX.upper_arm_l]: [0.24, 0, 0],
			[BONE_INDEX.forearm_l]: [-0.04, 0, 0],
			[BONE_INDEX.scapula_r]: [0.18, 0, 0],
			[BONE_INDEX.upper_arm_r]: [0.24, 0, 0],
			[BONE_INDEX.forearm_r]: [-0.04, 0, 0],
			[BONE_INDEX.tail1]: [-0.18, 0, 0],
			[BONE_INDEX.tail2]: [0.16, 0, 0],
		});
		return out;
	}

	// Lie pose (also used for ungulate `sit` since deer/goat/sheep lie down rather than dog-sit)
	Object.assign(out, {
		[BONE_INDEX.pelvis]: [0.05, 0, 0],
		[BONE_INDEX.neck1]: [-0.14, 0, 0],
		[BONE_INDEX.head]: [0.1, 0, 0],
		[BONE_INDEX.scapula_l]: [0.12, 0, 0],
		[BONE_INDEX.upper_arm_l]: [0.55, 0.1, 0],
		[BONE_INDEX.forearm_l]: [-1.12, 0, 0],
		[BONE_INDEX.metacarpus_l]: [0.58, 0, 0],
		[BONE_INDEX.scapula_r]: [0.12, 0, 0],
		[BONE_INDEX.upper_arm_r]: [0.55, -0.1, 0],
		[BONE_INDEX.forearm_r]: [-1.12, 0, 0],
		[BONE_INDEX.metacarpus_r]: [0.58, 0, 0],
		[BONE_INDEX.thigh_l]: [-0.72, 0.14, 0],
		[BONE_INDEX.shin_l]: [1.28, 0, 0],
		[BONE_INDEX.metatarsus_l]: [-0.55, 0, 0],
		[BONE_INDEX.thigh_r]: [-0.72, -0.14, 0],
		[BONE_INDEX.shin_r]: [1.28, 0, 0],
		[BONE_INDEX.metatarsus_r]: [-0.55, 0, 0],
	});
	return out;
}
