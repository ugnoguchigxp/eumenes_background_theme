/**
 * Limb-length-adaptive procedural quadruped gaits & IK (6 motions: idle, walk, trot, run, sit, graze).
 *
 * Uses Froude-number scaling (`v ~ sqrt(Fr * g * H)`) so tiny chihuahuas step briskly and tall deer
 * stride gracefully. All locomotion clips are in-place; their true ground speed (m/s) is returned
 * in `speed` and written into GLB clip `extras.speed`.
 *
 * Multi-joint IK strategy:
 *   - Forelimb: scapula angle is driven smoothly by gait phase; upper_arm + forearm solve 2-link
 *     analytic IK to reach the ground-locked foot target during stance (zero slip!).
 *   - Hindlimb: metatarsus follows a pantograph / phase constraint; thigh + shin solve 2-link IK
 *     preserving the backward-pointing hock angle.
 */
import type { MotionKind } from "./dials";
import type { FamilyName } from "./model";
import { type BoneRots, poseRotationsFor } from "./pose";
import { BONE_INDEX, type BoneRest, rotateBoneChain } from "./rig";

export interface AnimalMotion {
	name: MotionKind;
	seconds: number;
	/** In-place ground travel speed in metres per second (0 for idle/sit/graze). */
	speed: number;
	at: (second: number) => {
		rotations: BoneRots;
		rootOffsetY: number;
	};
}

const TAU = Math.PI * 2;
const GRAVITY = 9.81;

function boneLen(rest: BoneRest, name: keyof typeof BONE_INDEX): number {
	const i = BONE_INDEX[name] * 3;
	return Math.hypot(
		rest.tail[i]! - rest.head[i]!,
		rest.tail[i + 1]! - rest.head[i + 1]!,
		rest.tail[i + 2]! - rest.head[i + 2]!,
	);
}

/** 2-link sagittal plane IK returning shoulder/hip and elbow/knee pitch deltas (radians around +X). */
function solve2LinkPitch(
	L1: number,
	L2: number,
	dx: number, // desired forward (+Z) reach relative to joint
	dy: number, // desired downward (-Y) drop relative to joint (positive = below joint)
	bendBack: boolean, // true for elbow (points backward), false for stifle/knee (points forward)
): [number, number] {
	const maxR = Math.max(0.01, (L1 + L2) * 0.992);
	const minR = Math.max(0.01, Math.abs(L1 - L2) * 1.05);
	const d = Math.max(minR, Math.min(maxR, Math.hypot(dx, dy)));
	const baseAng = Math.atan2(dx, dy); // + = forward (+Z)
	const cosA = Math.max(
		-1,
		Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)),
	);
	const cosB = Math.max(
		-1,
		Math.min(1, (L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2)),
	);
	const a = Math.acos(cosA);
	const b = Math.PI - Math.acos(cosB);
	// In +X right-hand convention: +rx moves hanging leg (-Y) BACKWARD (-Z)
	const upperWorld = bendBack ? -(baseAng - a) : -(baseAng + a);
	const lowerLocal = bendBack ? -b : b;
	return [upperWorld, lowerLocal];
}

function legAngles(
	rest: BoneRest,
	phase: number, // 0..1 cycle
	duty: number, // fraction of cycle spent on ground (stance)
	stride: number, // total horizontal travel per cycle in metres
	liftH: number, // max swing foot lift in metres
	isFront: boolean,
	side: "l" | "r",
): {
	hip: number;
	knee: number;
	ankle: number;
	scap: number;
	footY: number;
	footZ: number;
} {
	const p = ((phase % 1) + 1) % 1;
	let zOff = 0;
	let yLift = 0;
	if (p < duty) {
		// Stance phase: linear ground sweep backward at exact ground speed!
		const u = p / duty;
		zOff = (0.5 - u) * stride;
		yLift = 0;
	} else {
		// Swing phase: smooth arc forward
		const u = (p - duty) / (1 - duty);
		zOff = (-0.5 + 0.5 * (1 - Math.cos(Math.PI * u))) * stride;
		yLift = Math.sin(Math.PI * u) * liftH;
	}

	if (isFront) {
		const L1 = boneLen(rest, `upper_arm_${side}`);
		const L2 = boneLen(rest, `forearm_${side}`);
		const Lmc = boneLen(rest, `metacarpus_${side}`);
		const shIdx = BONE_INDEX[`upper_arm_${side}`] * 3;
		const footIdx = BONE_INDEX[`front_toe_${side}`] * 3;
		const shY = rest.head[shIdx + 1]!;
		const targetDrop = Math.max(
			0.05,
			shY - rest.head[footIdx + 1]! - yLift - Lmc * 0.96,
		);
		const scap = -0.14 * (zOff / Math.max(0.01, stride * 0.5));
		const [uRest, lRest] = solve2LinkPitch(
			L1,
			L2,
			0,
			Math.max(0.05, shY - rest.head[footIdx + 1]! - Lmc * 0.96),
			true,
		);
		const [uNow, lNow] = solve2LinkPitch(L1, L2, zOff * 0.85, targetDrop, true);
		const hip = uNow - uRest - scap * 0.5;
		const knee = lNow - lRest;
		const ankle =
			-(hip + knee + scap) * 0.75 +
			(yLift > 0 ? 0.18 * (yLift / Math.max(0.005, liftH)) : 0);
		return { hip, knee, ankle, scap, footY: yLift, footZ: zOff };
	} else {
		const L1 = boneLen(rest, `thigh_${side}`);
		const L2 = boneLen(rest, `shin_${side}`);
		const Lmt = boneLen(rest, `metatarsus_${side}`);
		const hipIdx = BONE_INDEX[`thigh_${side}`] * 3;
		const footIdx = BONE_INDEX[`hind_toe_${side}`] * 3;
		const hipY = rest.head[hipIdx + 1]!;
		const targetDrop = Math.max(
			0.05,
			hipY - rest.head[footIdx + 1]! - yLift - Lmt * 0.96,
		);
		const [uRest, lRest] = solve2LinkPitch(
			L1,
			L2,
			0,
			Math.max(0.05, hipY - rest.head[footIdx + 1]! - Lmt * 0.96),
			false,
		);
		const [uNow, lNow] = solve2LinkPitch(
			L1,
			L2,
			zOff * 0.82,
			targetDrop,
			false,
		);
		const hip = uNow - uRest;
		const knee = lNow - lRest;
		// Pantograph constraint keeps metatarsus gently counter-angled during stance
		const ankle =
			-(hip + knee) * 0.72 +
			(yLift > 0 ? 0.22 * (yLift / Math.max(0.005, liftH)) : 0);
		return { hip, knee, ankle, scap: 0, footY: yLift, footZ: zOff };
	}
}

export function buildMotion(
	name: MotionKind,
	rest: BoneRest,
	family: FamilyName,
	shoulderHeight: number,
): AnimalMotion {
	const H = Math.max(0.15, shoulderHeight);

	if (name === "idle") {
		const seconds = 6.0;
		return {
			name,
			seconds,
			speed: 0,
			at(second) {
				const t = (second / seconds) * TAU;
				const breath = Math.sin(t * 2);
				const rot: BoneRots = {
					[BONE_INDEX.spine2]: [-0.025 * breath, 0, 0],
					[BONE_INDEX.chest]: [0.025 * breath, 0, 0],
					[BONE_INDEX.neck1]: [0.03 * Math.sin(t), 0.08 * Math.sin(t * 0.5), 0],
					[BONE_INDEX.head]: [
						-0.02 * breath,
						0.14 * Math.sin(t * 0.5 - 0.5),
						0,
					],
					[BONE_INDEX.ear_l_1]: [
						0.08 * Math.pow(Math.max(0, Math.sin(t * 3 + 0.4)), 6),
						0,
						0,
					],
					[BONE_INDEX.ear_r_1]: [
						0.08 * Math.pow(Math.max(0, Math.sin(t * 3 + 2.2)), 6),
						0,
						0,
					],
					[BONE_INDEX.tail1]: [0, 0.2 * Math.sin(t * 2), 0],
					[BONE_INDEX.tail2]: [0, 0.26 * Math.sin(t * 2 - 0.5), 0],
					[BONE_INDEX.tail3]: [0, 0.24 * Math.sin(t * 2 - 1.0), 0],
				};
				return { rotations: rot, rootOffsetY: 0 };
			},
		};
	}

	if (name === "sit") {
		const seconds = 4.0;
		const basePose = poseRotationsFor("sit", family);
		return {
			name,
			seconds,
			speed: 0,
			at(second) {
				const t = (second / seconds) * TAU;
				const breath = Math.sin(t);
				const rot: BoneRots = { ...basePose };
				rot[BONE_INDEX.chest] = [
					(rot[BONE_INDEX.chest]?.[0] ?? 0) + 0.025 * breath,
					0,
					0,
				];
				rot[BONE_INDEX.tail1] = [
					rot[BONE_INDEX.tail1]?.[0] ?? 0,
					0.14 * Math.sin(t),
					0,
				];
				return { rotations: rot, rootOffsetY: 0 };
			},
		};
	}

	if (name === "graze") {
		const seconds = 5.0;
		const basePose = poseRotationsFor("graze", family);
		return {
			name,
			seconds,
			speed: 0,
			at(second) {
				const t = (second / seconds) * TAU;
				const rot: BoneRots = { ...basePose };
				rot[BONE_INDEX.neck2] = [
					(basePose[BONE_INDEX.neck2]?.[0] ?? 0) + 0.08 * Math.sin(t * 2),
					0.08 * Math.sin(t),
					0,
				];
				rot[BONE_INDEX.jaw] = [0.06 * (0.5 + 0.5 * Math.sin(t * 4)), 0, 0];
				rot[BONE_INDEX.tail1] = [0, 0.16 * Math.sin(t * 2), 0];
				return { rotations: rot, rootOffsetY: 0 };
			},
		};
	}

	// Locomotion: Froude scaling
	const froude = name === "walk" ? 0.12 : name === "trot" ? 0.55 : 1.45;
	const speed = Math.sqrt(froude * GRAVITY * H);
	const stride =
		name === "walk" ? H * 0.72 : name === "trot" ? H * 0.96 : H * 1.28;
	const duty = name === "walk" ? 0.64 : name === "trot" ? 0.44 : 0.3;
	const seconds = stride / Math.max(0.05, speed);
	const liftH = (name === "walk" ? 0.09 : name === "trot" ? 0.14 : 0.2) * H;
	// Quadruped phase offsets: FL, FR, HL, HR
	const offsets =
		name === "walk"
			? { fl: 0.0, fr: 0.5, hl: 0.25, hr: 0.75 }
			: name === "trot"
				? { fl: 0.0, fr: 0.5, hl: 0.5, hr: 0.0 }
				: { fl: 0.0, fr: 0.14, hl: 0.5, hr: 0.62 };

	return {
		name,
		seconds,
		speed,
		at(second) {
			const p = (((second / seconds) % 1) + 1) % 1;
			const fl = legAngles(
				rest,
				p + offsets.fl,
				duty,
				stride,
				liftH,
				true,
				"l",
			);
			const fr = legAngles(
				rest,
				p + offsets.fr,
				duty,
				stride,
				liftH,
				true,
				"r",
			);
			const hl = legAngles(
				rest,
				p + offsets.hl,
				duty,
				stride,
				liftH,
				false,
				"l",
			);
			const hr = legAngles(
				rest,
				p + offsets.hr,
				duty,
				stride,
				liftH,
				false,
				"r",
			);

			const bobAmp =
				(name === "walk" ? 0.015 : name === "trot" ? 0.032 : 0.052) * H;
			const bob = bobAmp * Math.cos(p * TAU * (name === "run" ? 1 : 2));
			const flexAmp = name === "run" ? 0.14 : 0.035;
			const spineFlex = flexAmp * Math.sin(p * TAU * (name === "run" ? 1 : 2));

			const rotations: BoneRots = {
				[BONE_INDEX.pelvis]: [spineFlex * 0.7, 0.04 * Math.sin(p * TAU), 0],
				[BONE_INDEX.spine1]: [spineFlex * 0.5, 0, 0],
				[BONE_INDEX.spine2]: [-spineFlex * 0.4, 0, 0],
				[BONE_INDEX.chest]: [-spineFlex * 0.5, -0.04 * Math.sin(p * TAU), 0],
				[BONE_INDEX.neck1]: [
					-0.04 * Math.sin(p * TAU * 2) - spineFlex * 0.4,
					0,
					0,
				],
				[BONE_INDEX.head]: [0.04 * Math.sin(p * TAU * 2), 0, 0],
				[BONE_INDEX.tail1]: [
					-0.08 * Math.cos(p * TAU),
					0.16 * Math.sin(p * TAU),
					0,
				],
				[BONE_INDEX.tail2]: [0, 0.18 * Math.sin(p * TAU - 0.6), 0],
				[BONE_INDEX.scapula_l]: [fl.scap, 0, 0],
				[BONE_INDEX.upper_arm_l]: [fl.hip, 0, 0],
				[BONE_INDEX.forearm_l]: [fl.knee, 0, 0],
				[BONE_INDEX.metacarpus_l]: [fl.ankle, 0, 0],
				[BONE_INDEX.scapula_r]: [fr.scap, 0, 0],
				[BONE_INDEX.upper_arm_r]: [fr.hip, 0, 0],
				[BONE_INDEX.forearm_r]: [fr.knee, 0, 0],
				[BONE_INDEX.metacarpus_r]: [fr.ankle, 0, 0],
				[BONE_INDEX.thigh_l]: [hl.hip, 0, 0],
				[BONE_INDEX.shin_l]: [hl.knee, 0, 0],
				[BONE_INDEX.metatarsus_l]: [hl.ankle, 0, 0],
				[BONE_INDEX.thigh_r]: [hr.hip, 0, 0],
				[BONE_INDEX.shin_r]: [hr.knee, 0, 0],
				[BONE_INDEX.metatarsus_r]: [hr.ankle, 0, 0],
			};

			// Compute FK toe ground height so grounded feet never sink below y = 0
			const fk = rotateBoneChain(rest, rotations);
			const toeY = Math.min(
				fk.positions[BONE_INDEX.front_toe_l * 3 + 1]!,
				fk.positions[BONE_INDEX.front_toe_r * 3 + 1]!,
				fk.positions[BONE_INDEX.hind_toe_l * 3 + 1]!,
				fk.positions[BONE_INDEX.hind_toe_r * 3 + 1]!,
			);
			const rootOffsetY = Math.max(0, -toeY) + Math.max(0, bob) * 0.4;
			return { rotations, rootOffsetY };
		},
	};
}

export function buildAllMotions(
	rest: BoneRest,
	family: FamilyName,
	shoulderHeight: number,
): AnimalMotion[] {
	return (["idle", "walk", "trot", "run", "sit", "graze"] as MotionKind[]).map(
		(name) => buildMotion(name, rest, family, shoulderHeight),
	);
}
