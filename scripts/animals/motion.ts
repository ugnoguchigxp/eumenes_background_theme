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

export interface MotionFrame {
	rotations: BoneRots;
	rootOffsetY: number;
}

export interface AnimalMotion {
	name: MotionKind;
	seconds: number;
	/** In-place ground travel speed in metres per second (0 for idle/sit/graze). */
	speed: number;
	at: (second: number) => MotionFrame;
}

export interface ExpressiveOverlay {
	lookYaw?: number;
	lookPitch?: number;
	headTilt?: number;
	earMood?: number; // -1 flat .. +1 perked
	tailWag?: { second: number; speed?: number; amp: number; lift?: number };
	bark?: number; // 0..1
}

function clamp(v: number, lo: number, hi: number): number {
	return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
	const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
	return t * t * (3 - 2 * t);
}

/** Smoothly blends two `MotionFrame`s using cubic smoothstep on bone rotations and root offset. */
export function blendMotionFrames(
	a: MotionFrame,
	b: MotionFrame,
	t: number,
): MotionFrame {
	const u = smoothstep(0, 1, t);
	if (u <= 0)
		return { rotations: { ...a.rotations }, rootOffsetY: a.rootOffsetY };
	if (u >= 1)
		return { rotations: { ...b.rotations }, rootOffsetY: b.rootOffsetY };
	const out: BoneRots = {};
	const keys = new Set<number>();
	for (const k of Object.keys(a.rotations)) keys.add(Number(k));
	for (const k of Object.keys(b.rotations)) keys.add(Number(k));
	for (const j of keys) {
		const ra = a.rotations[j] ?? [0, 0, 0];
		const rb = b.rotations[j] ?? [0, 0, 0];
		out[j] = [
			ra[0] + (rb[0] - ra[0]) * u,
			ra[1] + (rb[1] - ra[1]) * u,
			ra[2] + (rb[2] - ra[2]) * u,
		];
	}
	return {
		rotations: out,
		rootOffsetY: a.rootOffsetY + (b.rootOffsetY - a.rootOffsetY) * u,
	};
}

/** Adds pure, non-mutating expressive head/ear/tail/jaw motion on top of any base `MotionFrame`. */
export function applyExpressiveOverlay(
	frame: MotionFrame,
	opts: ExpressiveOverlay,
): MotionFrame {
	const rot: BoneRots = {};
	for (const [k, v] of Object.entries(frame.rotations)) {
		rot[Number(k)] = [v[0], v[1], v[2]];
	}
	const addRot = (bone: number, rx: number, ry: number, rz: number) => {
		const cur = rot[bone] ?? [0, 0, 0];
		rot[bone] = [cur[0] + rx, cur[1] + ry, cur[2] + rz];
	};

	const yaw = clamp(opts.lookYaw ?? 0, -1.2, 1.2);
	const pitch = clamp(opts.lookPitch ?? 0, -0.65, 0.65);
	if (Math.abs(yaw) > 1e-4 || Math.abs(pitch) > 1e-4) {
		addRot(BONE_INDEX.neck1, pitch * 0.35, yaw * 0.35, 0);
		addRot(BONE_INDEX.neck2, pitch * 0.3, yaw * 0.3, 0);
		addRot(BONE_INDEX.head, pitch * 0.35, yaw * 0.35, 0);
	}

	if (opts.headTilt && Math.abs(opts.headTilt) > 1e-4) {
		addRot(BONE_INDEX.head, 0, 0, clamp(opts.headTilt, -0.45, 0.45));
	}

	if (opts.earMood && Math.abs(opts.earMood) > 1e-4) {
		const em = clamp(opts.earMood, -1, 1);
		if (em > 0) {
			// Perked alert ears
			addRot(BONE_INDEX.ear_l_1, -0.18 * em, 0, 0.08 * em);
			addRot(BONE_INDEX.ear_r_1, -0.18 * em, 0, -0.08 * em);
			addRot(BONE_INDEX.ear_l_2, -0.1 * em, 0, 0);
			addRot(BONE_INDEX.ear_r_2, -0.1 * em, 0, 0);
		} else {
			// Flattened back / sideways ears
			const f = -em;
			addRot(BONE_INDEX.ear_l_1, 0.25 * f, 0, -0.35 * f);
			addRot(BONE_INDEX.ear_r_1, 0.25 * f, 0, 0.35 * f);
			addRot(BONE_INDEX.ear_l_2, 0.2 * f, 0, 0);
			addRot(BONE_INDEX.ear_r_2, 0.2 * f, 0, 0);
		}
	}

	if (opts.tailWag) {
		const { second, amp, lift = 0 } = opts.tailWag;
		const speed = opts.tailWag.speed ?? 3.2;
		const ph = second * speed * TAU;
		const wagBones = [
			BONE_INDEX.tail1,
			BONE_INDEX.tail2,
			BONE_INDEX.tail3,
			BONE_INDEX.tail4,
		] as const;
		for (let i = 0; i < wagBones.length; i++) {
			const w = amp * Math.sin(ph - i * 0.55) * (0.7 + i * 0.22);
			const l = i < 2 ? lift * (i === 0 ? 0.65 : 0.4) : 0;
			addRot(wagBones[i]!, l, w, 0);
		}
	}

	if (opts.bark && opts.bark > 1e-4) {
		const b = clamp(opts.bark, 0, 1);
		addRot(BONE_INDEX.jaw, 0.32 * b, 0, 0);
		addRot(BONE_INDEX.head, -0.14 * b, 0, 0);
		addRot(BONE_INDEX.chest, -0.06 * b, 0, 0);
	}

	return { rotations: rot, rootOffsetY: frame.rootOffsetY };
}

/**
 * Computes local neck/head yaw & pitch to look at a world-space target.
 * Convention: +Z forward, +X left, +Y up; +ry turns nose left, -rx pitches nose up.
 */
export function computeLookAngles(
	worldPos: readonly [number, number, number],
	worldYaw: number,
	headLocal: readonly [number, number, number],
	targetWorld: readonly [number, number, number],
): { yaw: number; pitch: number } {
	const cos = Math.cos(worldYaw);
	const sin = Math.sin(worldYaw);
	const headWorldX = worldPos[0] + headLocal[0] * cos + headLocal[2] * sin;
	const headWorldY = worldPos[1] + headLocal[1];
	const headWorldZ = worldPos[2] - headLocal[0] * sin + headLocal[2] * cos;

	const dx = targetWorld[0] - headWorldX;
	const dy = targetWorld[1] - headWorldY;
	const dz = targetWorld[2] - headWorldZ;

	// Inverse Y rotation (by -worldYaw) into animal local frame
	const dxLocal = dx * cos - dz * sin;
	const dzLocal = dx * sin + dz * cos;
	const horiz = Math.hypot(dxLocal, dzLocal);
	return {
		yaw: clamp(Math.atan2(dxLocal, dzLocal), -1.2, 1.2),
		pitch: clamp(-Math.atan2(dy, Math.max(0.05, horiz)), -0.65, 0.65),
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

function groundedOffsetY(
	rest: BoneRest,
	rot: BoneRots,
	isSitOrLie: boolean,
	family: FamilyName,
	H: number,
): number {
	const fk = rotateBoneChain(rest, rot);
	const toeIndices = [
		BONE_INDEX.front_toe_l,
		BONE_INDEX.front_toe_r,
		BONE_INDEX.hind_toe_l,
		BONE_INDEX.hind_toe_r,
	];
	let minContactY = Infinity;
	let restToeY = Infinity;
	for (const bi of toeIndices) {
		const y = fk.positions[bi * 3 + 1]!;
		const ry = rest.head[bi * 3 + 1]!;
		if (y < minContactY) minContactY = y;
		if (ry < restToeY) restToeY = ry;
	}
	if (!isSitOrLie) {
		return restToeY - minContactY;
	}
	const bodyContacts: Array<[keyof typeof BONE_INDEX, number]> = [
		["pelvis", 0.05 * H],
		["thigh_l", 0.02 * H],
		["thigh_r", 0.02 * H],
		["shin_l", 0.02 * H],
		["shin_r", 0.02 * H],
	];
	if (family !== "carnivore") {
		bodyContacts.push(
			["chest", 0.05 * H],
			["forearm_l", 0.02 * H],
			["forearm_r", 0.02 * H],
		);
	}
	for (const [bName, pad] of bodyContacts) {
		const y = fk.positions[BONE_INDEX[bName] * 3 + 1]! - pad;
		if (y < minContactY) minContactY = y;
	}
	return restToeY - minContactY;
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
	const stanceTravel = stride * duty;
	let zOff = 0;
	let yLift = 0;
	if (p < duty) {
		// Stance phase: linear ground sweep backward at exact ground speed (stanceTravel / (duty * seconds) = speed)
		const u = p / duty;
		zOff = (0.5 - u) * stanceTravel;
		yLift = 0;
	} else {
		// Swing phase: smooth arc forward
		const u = (p - duty) / (1 - duty);
		zOff = (-0.5 + 0.5 * (1 - Math.cos(Math.PI * u))) * stanceTravel;
		yLift = Math.sin(Math.PI * u) * liftH;
	}

	if (isFront) {
		const L1 = boneLen(rest, `upper_arm_${side}`);
		const L2 = boneLen(rest, `forearm_${side}`);
		const shIdx = BONE_INDEX[`upper_arm_${side}`] * 3;
		const mcIdx = BONE_INDEX[`metacarpus_${side}`] * 3;
		const dxRest = rest.head[mcIdx + 2]! - rest.head[shIdx + 2]!;
		const dyRest = Math.max(
			0.05,
			rest.head[shIdx + 1]! - rest.head[mcIdx + 1]!,
		);
		const targetDrop = Math.max(0.05, dyRest - yLift);
		const scap = -0.08 * (zOff / Math.max(0.01, stanceTravel * 0.5));
		const [uRest, lRest] = solve2LinkPitch(L1, L2, dxRest, dyRest, true);
		const [uNow, lNow] = solve2LinkPitch(
			L1,
			L2,
			dxRest + zOff,
			targetDrop,
			true,
		);
		const hip = uNow - uRest - scap * 0.5;
		const knee = lNow - lRest;
		const ankle =
			-(hip + knee + scap) +
			(yLift > 0 ? 0.18 * (yLift / Math.max(0.005, liftH)) : 0);
		return { hip, knee, ankle, scap, footY: yLift, footZ: zOff };
	} else {
		const L1 = boneLen(rest, `thigh_${side}`);
		const L2 = boneLen(rest, `shin_${side}`);
		const hipIdx = BONE_INDEX[`thigh_${side}`] * 3;
		const mtIdx = BONE_INDEX[`metatarsus_${side}`] * 3;
		const dxRest = rest.head[mtIdx + 2]! - rest.head[hipIdx + 2]!;
		const dyRest = Math.max(
			0.05,
			rest.head[hipIdx + 1]! - rest.head[mtIdx + 1]!,
		);
		const targetDrop = Math.max(0.05, dyRest - yLift);
		const [uRest, lRest] = solve2LinkPitch(L1, L2, dxRest, dyRest, false);
		const [uNow, lNow] = solve2LinkPitch(
			L1,
			L2,
			dxRest + zOff,
			targetDrop,
			false,
		);
		const hip = uNow - uRest;
		const knee = lNow - lRest;
		// Keep distal metatarsus vertical during stance so toe Z tracks zOff accurately
		const ankle =
			-(hip + knee) + (yLift > 0 ? 0.22 * (yLift / Math.max(0.005, liftH)) : 0);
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
				return {
					rotations: rot,
					rootOffsetY: groundedOffsetY(rest, rot, true, family, H),
				};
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
				return {
					rotations: rot,
					rootOffsetY: groundedOffsetY(rest, rot, false, family, H),
				};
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

	const restToeY = Math.min(
		rest.head[BONE_INDEX.front_toe_l * 3 + 1]!,
		rest.head[BONE_INDEX.front_toe_r * 3 + 1]!,
		rest.head[BONE_INDEX.hind_toe_l * 3 + 1]!,
		rest.head[BONE_INDEX.hind_toe_r * 3 + 1]!,
	);

	const evalAt = (second: number) => {
		const p = (((second / seconds) % 1) + 1) % 1;
		const fl = legAngles(rest, p + offsets.fl, duty, stride, liftH, true, "l");
		const fr = legAngles(rest, p + offsets.fr, duty, stride, liftH, true, "r");
		const hl = legAngles(rest, p + offsets.hl, duty, stride, liftH, false, "l");
		const hr = legAngles(rest, p + offsets.hr, duty, stride, liftH, false, "r");

		const bobAmp =
			(name === "walk" ? 0.015 : name === "trot" ? 0.032 : 0.052) * H;
		const bob = bobAmp * Math.cos(p * TAU * (name === "run" ? 1 : 2));
		const flexAmp = name === "run" ? 0.14 : name === "trot" ? 0.035 : 0.012;
		const yawAmp = name === "walk" ? 0.01 : 0.035;
		const spineFlex = flexAmp * Math.sin(p * TAU * (name === "run" ? 1 : 2));

		const rotations: BoneRots = {
			[BONE_INDEX.pelvis]: [spineFlex * 0.7, yawAmp * Math.sin(p * TAU), 0],
			[BONE_INDEX.spine1]: [spineFlex * 0.5, 0, 0],
			[BONE_INDEX.spine2]: [-spineFlex * 0.4, 0, 0],
			[BONE_INDEX.chest]: [-spineFlex * 0.5, -yawAmp * Math.sin(p * TAU), 0],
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

		// Compute FK toe ground height so grounded feet stay pinned to y = restToeY (no lift bob during walk/trot)
		const fk = rotateBoneChain(rest, rotations);
		const toeY = Math.min(
			fk.positions[BONE_INDEX.front_toe_l * 3 + 1]!,
			fk.positions[BONE_INDEX.front_toe_r * 3 + 1]!,
			fk.positions[BONE_INDEX.hind_toe_l * 3 + 1]!,
			fk.positions[BONE_INDEX.hind_toe_r * 3 + 1]!,
		);
		const rootOffsetY =
			name === "run"
				? Math.max(0, restToeY - toeY) + Math.max(0, bob) * 0.35
				: restToeY - toeY;
		return { rotations, rootOffsetY };
	};

	// Calibrate ground speed to actual achieved FK stance toe velocity so GLB readback slip is minimal
	let calibratedSpeed = speed;
	const dt = seconds / 48;
	let velSum = 0;
	let velCount = 0;
	const toePairs: Array<[keyof typeof BONE_INDEX, number]> = [
		["front_toe_l", offsets.fl],
		["front_toe_r", offsets.fr],
		["hind_toe_l", offsets.hl],
		["hind_toe_r", offsets.hr],
	];
	for (let f = 0; f < 48; f++) {
		const s0 = f * dt;
		const s1 = s0 + dt;
		const p0 = s0 / seconds;
		const p1 = s1 / seconds;
		const fk0 = rotateBoneChain(rest, evalAt(s0).rotations);
		const fk1 = rotateBoneChain(rest, evalAt(s1).rotations);
		for (const [bName, off] of toePairs) {
			const lp0 = (((p0 + off) % 1) + 1) % 1;
			const lp1 = (((p1 + off) % 1) + 1) % 1;
			if (
				lp0 > duty * 0.2 &&
				lp0 < duty * 0.8 &&
				lp1 > lp0 &&
				lp1 < duty * 0.85
			) {
				const bi = BONE_INDEX[bName] * 3 + 2;
				const v = (fk0.positions[bi]! - fk1.positions[bi]!) / dt;
				if (v > 0) {
					velSum += v;
					velCount++;
				}
			}
		}
	}
	if (velCount > 0) calibratedSpeed = velSum / velCount;

	return {
		name,
		seconds,
		speed: calibratedSpeed,
		at: evalAt,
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

/** Grounded resting `lie` motion with tucked limbs, lowered head, and gentle breathing. */
export function buildLieMotion(
	rest: BoneRest,
	family: FamilyName,
	shoulderHeight: number,
): AnimalMotion {
	const H = Math.max(0.15, shoulderHeight);
	const seconds = 5.0;
	const basePose: BoneRots = {
		[BONE_INDEX.pelvis]: [0, 0, 0],
		[BONE_INDEX.neck1]: [0.08, 0, 0],
		[BONE_INDEX.neck2]: [0.06, 0, 0],
		[BONE_INDEX.head]: [-0.14, 0, 0],
		[BONE_INDEX.scapula_l]: [0.18, 0, 0],
		[BONE_INDEX.upper_arm_l]: [0.95, 0.14, 0],
		[BONE_INDEX.forearm_l]: [-1.85, 0, 0],
		[BONE_INDEX.metacarpus_l]: [0.76, 0, 0],
		[BONE_INDEX.scapula_r]: [0.18, 0, 0],
		[BONE_INDEX.upper_arm_r]: [0.95, -0.14, 0],
		[BONE_INDEX.forearm_r]: [-1.85, 0, 0],
		[BONE_INDEX.metacarpus_r]: [0.76, 0, 0],
		[BONE_INDEX.thigh_l]: [-0.78, 0.22, 0],
		[BONE_INDEX.shin_l]: [1.38, 0, 0],
		[BONE_INDEX.metatarsus_l]: [-0.58, 0, 0],
		[BONE_INDEX.thigh_r]: [-0.78, -0.22, 0],
		[BONE_INDEX.shin_r]: [1.38, 0, 0],
		[BONE_INDEX.metatarsus_r]: [-0.58, 0, 0],
		[BONE_INDEX.tail1]: [-0.14, 0.35, 0],
		[BONE_INDEX.tail2]: [0.05, 0.42, 0],
		[BONE_INDEX.tail3]: [0.04, 0.36, 0],
	};
	return {
		name: "sit",
		seconds,
		speed: 0,
		at(second) {
			const t = (second / seconds) * TAU;
			const breath = Math.sin(t);
			const rot: BoneRots = { ...basePose };
			rot[BONE_INDEX.spine2] = [-0.025 * breath, 0, 0];
			rot[BONE_INDEX.chest] = [0.025 * breath, 0, 0];
			rot[BONE_INDEX.ear_l_1] = [
				0.1 * Math.pow(Math.max(0, Math.sin(t * 2 + 0.5)), 8),
				0,
				0,
			];
			rot[BONE_INDEX.tail2] = [0.06, 0.38 + 0.08 * Math.sin(t), 0];
			return {
				rotations: rot,
				rootOffsetY: groundedOffsetY(rest, rot, true, family, H),
			};
		},
	};
}

/** Classic cat/dog arch-back forward stretch with smooth bell envelope (2.4 s). */
export function buildStretchMotion(
	rest: BoneRest,
	family: FamilyName,
	shoulderHeight: number,
): AnimalMotion {
	const H = Math.max(0.15, shoulderHeight);
	const seconds = 2.4;
	return {
		name: "graze",
		seconds,
		speed: 0,
		at(second) {
			const u = clamp(second / seconds, 0, 1);
			const env = smoothstep(0, 0.25, u) * (1 - smoothstep(0.75, 1, u));
			const rot: BoneRots = {
				[BONE_INDEX.pelvis]: [0.1 * env, 0, 0],
				[BONE_INDEX.spine1]: [0.08 * env, 0, 0],
				[BONE_INDEX.spine2]: [-0.08 * env, 0, 0],
				[BONE_INDEX.chest]: [-0.1 * env, 0, 0],
				[BONE_INDEX.neck1]: [-0.26 * env, 0, 0],
				[BONE_INDEX.head]: [-0.12 * env, 0, 0],
				[BONE_INDEX.scapula_l]: [-0.28 * env, 0, 0],
				[BONE_INDEX.upper_arm_l]: [-0.62 * env, 0, 0],
				[BONE_INDEX.forearm_l]: [-0.12 * env, 0, 0],
				[BONE_INDEX.metacarpus_l]: [0.85 * env, 0, 0],
				[BONE_INDEX.scapula_r]: [-0.28 * env, 0, 0],
				[BONE_INDEX.upper_arm_r]: [-0.62 * env, 0, 0],
				[BONE_INDEX.forearm_r]: [-0.12 * env, 0, 0],
				[BONE_INDEX.metacarpus_r]: [0.85 * env, 0, 0],
				[BONE_INDEX.thigh_l]: [0.08 * env, 0, 0],
				[BONE_INDEX.shin_l]: [-0.06 * env, 0, 0],
				[BONE_INDEX.metatarsus_l]: [-0.04 * env, 0, 0],
				[BONE_INDEX.thigh_r]: [0.08 * env, 0, 0],
				[BONE_INDEX.shin_r]: [-0.06 * env, 0, 0],
				[BONE_INDEX.metatarsus_r]: [-0.04 * env, 0, 0],
				[BONE_INDEX.tail1]: [0.5 * env, 0, 0],
				[BONE_INDEX.tail2]: [0.32 * env, 0, 0],
				[BONE_INDEX.tail3]: [0.22 * env, 0, 0],
			};
			const fk = rotateBoneChain(rest, rot);
			let minContactY = Infinity;
			let restToeY = Infinity;
			for (const bi of [
				BONE_INDEX.front_toe_l,
				BONE_INDEX.front_toe_r,
				BONE_INDEX.hind_toe_l,
				BONE_INDEX.hind_toe_r,
			]) {
				minContactY = Math.min(minContactY, fk.positions[bi * 3 + 1]!);
				restToeY = Math.min(restToeY, rest.head[bi * 3 + 1]!);
			}
			minContactY = Math.min(
				minContactY,
				fk.positions[BONE_INDEX.chest * 3 + 1]! - 0.06 * H,
			);
			return {
				rotations: rot,
				rootOffsetY: restToeY - minContactY,
			};
		},
	};
}
