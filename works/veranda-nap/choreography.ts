/**
 * Stateless timeline choreography for 「縁側の日だまり」 (14 s, 4 cuts).
 * Every position, yaw, pose blend, gaze target, and camera shot is computed purely from `time`.
 */
import {
	applyExpressiveOverlay,
	blendMotionFrames,
	computeLookAngles,
	type AnimalMotion,
	type MotionFrame,
} from "../../scripts/animals/motion";
import {
	BONE_INDEX,
	rotateBoneChain,
	type BoneRest,
} from "../../scripts/animals/rig";
import type { Seen } from "../../src/player";
import { smooth } from "../../src/algorithms/vector";

export const EPISODE_DURATION = 14;

export interface AnimalClipSet {
	idle: AnimalMotion;
	walk: AnimalMotion;
	sit: AnimalMotion;
	lie: AnimalMotion;
	stretch: AnimalMotion;
	rest: BoneRest;
}

export interface ActorPose {
	frame: MotionFrame;
	blink: number;
	pos: [number, number, number];
	yaw: number;
	label: string;
}

export interface EpisodeState {
	cut: number;
	camera: Seen;
	shiba: ActorPose;
	cat: ActorPose;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const bell = (a: number, b: number, t: number) => {
	if (t <= a || t >= b) return 0;
	const u = (t - a) / (b - a);
	return Math.sin(u * Math.PI);
};

function headOf(
	clips: AnimalClipSet,
	frame: MotionFrame,
): [number, number, number] {
	const positions = rotateBoneChain(clips.rest, frame.rotations).positions;
	const i = BONE_INDEX.head * 3;
	return [
		positions[i]!,
		positions[i + 1]! + frame.rootOffsetY,
		positions[i + 2]!,
	];
}

function worldHead(
	[x, y, z]: ActorPose["pos"],
	[px, py, pz]: ActorPose["pos"],
	yaw: number,
): [number, number, number] {
	return [
		px + x * Math.cos(yaw) + z * Math.sin(yaw),
		py + y,
		pz + z * Math.cos(yaw) - x * Math.sin(yaw),
	];
}

export function buildClipSet(
	idle: AnimalMotion,
	walk: AnimalMotion,
	sit: AnimalMotion,
	lie: AnimalMotion,
	stretch: AnimalMotion,
	rest: BoneRest,
): AnimalClipSet {
	return { idle, walk, sit, lie, stretch, rest };
}

/** Evaluates positions, poses, gaze/tail/ear/bark overlays, and camera framing at `time`. */
export function evaluateEpisode(
	time: number,
	shiba: AnimalClipSet,
	cat: AnimalClipSet,
): EpisodeState {
	// Key veranda coordinates (y = 0 boards, shoji at z = -0.4, edge at z = +1.5)
	const catRestX = -0.15;
	const catRestZ = 0.36;
	const catEndX = 0.85;
	const catEndZ = 0.62;
	const shibaSitX = -1.12;
	const shibaSitZ = 0.22;
	const shibaEndX = -0.27;
	const shibaEndZ = 0.36;
	const approach = Math.atan2(shibaEndX - shibaSitX, shibaEndZ - shibaSitZ);

	// ---- CAT TIMELINE ----
	// Align each walking path with its declared ground speed.
	const catWalkStart = 9.4;
	const heading = Math.atan2(catEndX - catRestX, catEndZ - catRestZ);
	const catWalkDur =
		Math.hypot(catEndX - catRestX, catEndZ - catRestZ) /
		Math.max(0.1, cat.walk.speed);
	const catWalkEnd = catWalkStart + catWalkDur;

	let catPos: [number, number, number] = [catRestX, 0, catRestZ];
	let catYaw = lerp(-Math.PI * 0.38, heading, smooth(7.62, 8.41, time)); // curled facing slightly left & garden
	let catLabel = "lie";
	let catFrame: MotionFrame;

	if (time < 7.6) {
		catFrame = cat.lie.at(time);
		catLabel = "lie";
	} else if (time < 8.0) {
		catFrame = blendMotionFrames(
			cat.lie.at(time),
			cat.stretch.at(0),
			(time - 7.6) / 0.4,
		);
		catLabel = "lie->stretch";
	} else if (time < 9.4) {
		// Iconic cat stretch (2.4 s clip mapped cleanly across 1.4 s hold/stretch)
		const sTime = ((time - 8.0) / 1.4) * cat.stretch.seconds;
		catFrame = cat.stretch.at(sTime);

		catLabel = "stretch";
	} else if (time < catWalkEnd) {
		const u = (time - catWalkStart) / catWalkDur;
		catPos = [lerp(catRestX, catEndX, u), 0, lerp(catRestZ, catEndZ, u)];
		catYaw = heading;
		const wFrame = cat.walk.at(time - catWalkStart);
		const blendIn = clamp01((time - catWalkStart) / 0.25);
		catFrame =
			blendIn < 1
				? blendMotionFrames(
						cat.stretch.at(cat.stretch.seconds),
						wFrame,
						blendIn,
					)
				: wFrame;
		catLabel = "walk";
	} else if (time < catWalkEnd + 0.78) {
		catPos = [catEndX, 0, catEndZ];
		catYaw = lerp(
			heading,
			-Math.PI * 0.35,
			smooth(catWalkEnd, catWalkEnd + 0.78, time),
		);
		catFrame = blendMotionFrames(
			cat.walk.at(catWalkDur),
			cat.sit.at(time),
			(time - catWalkEnd) / 0.78,
		);
		catLabel = "walk->sit";
	} else {
		catPos = [catEndX, 0, catEndZ];
		catYaw = -Math.PI * 0.35;
		catFrame = cat.sit.at(time);
		catLabel = "sit";
	}

	// ---- SHIBA TIMELINE ----
	// Arrival walk ends at t = 3.6 s at shibaSitX, driven at exact shiba.walk.speed
	const shibaArrEnd = 3.6;
	const shibaArrStart = 0.2;
	const shibaArrDist = (shibaArrEnd - shibaArrStart) * shiba.walk.speed;
	const shibaStartX = shibaSitX - shibaArrDist;

	// Second walk claims the warm sun spot (10.5 -> ~11.6 s) at exact shiba.walk.speed
	const shibaClaimStart = 10.5;
	const shibaClaimDist = Math.hypot(
		shibaEndX - shibaSitX,
		shibaEndZ - shibaSitZ,
	);
	const shibaClaimDur = shibaClaimDist / Math.max(0.1, shiba.walk.speed);
	const shibaClaimEnd = shibaClaimStart + shibaClaimDur;

	let shibaPos: [number, number, number] = [shibaSitX, 0, shibaSitZ];
	let shibaYaw = Math.PI * 0.46;
	let shibaLabel = "walk";
	let shibaFrame: MotionFrame;

	if (time < shibaArrStart) {
		shibaPos = [shibaStartX, 0, shibaSitZ];
		shibaFrame = shiba.walk.at(0);
	} else if (time < shibaArrEnd) {
		const u = (time - shibaArrStart) / (shibaArrEnd - shibaArrStart);
		shibaPos = [lerp(shibaStartX, shibaSitX, u), 0, shibaSitZ];
		shibaYaw = Math.PI * 0.5;
		shibaFrame = shiba.walk.at(time - shibaArrStart);
		shibaLabel = "walk";
	} else if (time < 4.15) {
		shibaFrame = blendMotionFrames(
			shiba.walk.at(shibaArrEnd - shibaArrStart),
			shiba.idle.at(time),
			(time - shibaArrEnd) / 0.55,
		);
		shibaYaw = lerp(Math.PI * 0.5, Math.PI * 0.38, smooth(3.6, 4.15, time));
		shibaLabel = "walk->idle";
	} else if (time < 4.75) {
		shibaFrame = blendMotionFrames(
			shiba.idle.at(time),
			shiba.sit.at(time),
			(time - 4.15) / 0.6,
		);
		shibaYaw = Math.PI * 0.38;
		shibaLabel = "idle->sit";
	} else if (time < 10.2) {
		shibaFrame = shiba.sit.at(time);
		shibaYaw = Math.PI * 0.38;
		shibaLabel = "sit";
	} else if (time < shibaClaimStart) {
		shibaFrame = blendMotionFrames(
			shiba.sit.at(time),
			shiba.walk.at(0),
			(time - 10.2) / 0.3,
		);
		shibaYaw = lerp(Math.PI * 0.38, approach, smooth(10.2, 10.5, time));
		shibaLabel = "sit->walk";
	} else if (time < shibaClaimEnd) {
		const u = (time - shibaClaimStart) / shibaClaimDur;
		shibaPos = [
			lerp(shibaSitX, shibaEndX, u),
			0,
			lerp(shibaSitZ, shibaEndZ, u),
		];
		shibaYaw = approach;
		shibaFrame = shiba.walk.at(time - shibaClaimStart);
		shibaLabel = "walk-claim";
	} else if (time < shibaClaimEnd + 0.55) {
		shibaPos = [shibaEndX, 0, shibaEndZ];
		shibaYaw = lerp(
			approach,
			Math.PI * 0.28,
			smooth(shibaClaimEnd, shibaClaimEnd + 0.55, time),
		);
		shibaFrame = blendMotionFrames(
			shiba.walk.at(shibaClaimDur),
			shiba.lie.at(time),
			(time - shibaClaimEnd) / 0.55,
		);
		shibaLabel = "walk->lie";
	} else {
		shibaPos = [shibaEndX, 0, shibaEndZ];
		shibaYaw = Math.PI * 0.28;
		shibaFrame = shiba.lie.at(time);
		shibaLabel = "lie";
	}

	// ---- EXPRESSIVE OVERLAYS (Gaze, Ears, Tail Wag, Bark) ----
	const catLocal = headOf(cat, catFrame),
		shibaLocal = headOf(shiba, shibaFrame);
	const catHeadWorld = worldHead(catLocal, catPos, catYaw);
	const shibaHeadWorld = worldHead(shibaLocal, shibaPos, shibaYaw);

	// Shiba watches cat curiously, tilts head, barks twice at 5.35..6.05 s, wags happily
	const shibaLookWeight =
		smooth(1.0, 1.8, time) * (1 - smooth(12.2, 12.8, time));
	const shibaLook = computeLookAngles(
		shibaPos,
		shibaYaw,
		shibaLocal,
		catHeadWorld,
	);
	const barkPulse = Math.max(bell(5.3, 5.58, time), bell(5.72, 6.02, time));
	const shibaTilt =
		0.22 * smooth(4.5, 4.9, time) * (1 - smooth(6.8, 7.4, time));
	const shibaWagAmp =
		time < 7.6
			? 0.28 + 0.1 * smooth(4.5, 5.0, time)
			: time < 12.4
				? 0.22
				: 0.2 * bell(12.6, 13.5, time);
	const shibaEarMood =
		time < 7.6
			? 0.65
			: lerp(0.65, -0.2, smooth(8.0, 9.6, time)) +
				0.55 * smooth(10.6, 11.4, time);

	shibaFrame = applyExpressiveOverlay(shibaFrame, {
		lookYaw: shibaLook.yaw * shibaLookWeight * 0.68,
		lookPitch: shibaLook.pitch * shibaLookWeight * 0.82,
		headTilt: shibaTilt,
		earMood: shibaEarMood,
		tailWag: {
			second: time,
			phase: time * 2.8 + 1.6 * Math.max(0, Math.min(1.7, time - 4.7)),
			curl: 1,
			amp: shibaWagAmp,
			lift: time < 12.1 ? 0.18 : 0.05,
		},
		bark: barkPulse,
	});

	// Cat snaps ears & stares unimpressed after bark, then gracefully watches shiba settle in
	const catAlertLook =
		smooth(5.45, 5.8, time) * (1 - smooth(7.45, 7.9, time)) +
		smooth(catWalkEnd + 0.2, catWalkEnd + 0.6, time);
	const catLook = computeLookAngles(catPos, catYaw, catLocal, shibaHeadWorld);
	const catEarMood =
		time < 5.4
			? 0
			: time < 7.7
				? 0.9 * smooth(5.45, 5.65, time)
				: time < 10.9
					? 0.15
					: 0.35;
	const catTailAmp = time < 7.6 ? 0.04 : time < catWalkEnd ? 0.2 : 0.12;

	const glance = smooth(12.72, 13.66, time);
	catFrame = applyExpressiveOverlay(catFrame, {
		lookYaw: lerp(catLook.yaw * clamp01(catAlertLook) * 0.52, 0.71, glance),
		headTilt: -0.15 * glance,
		lookPitch: lerp(catLook.pitch * clamp01(catAlertLook) * 0.66, 0.04, glance),
		earMood: catEarMood,
		tailWag: {
			second: time,
			phase: time * 0.6 + 0.8 * Math.max(0, time - 7.6),
			amp: catTailAmp,
			lift: time >= 9.4 && time < catWalkEnd ? 0.25 : 0,
		},
	});

	// The cat wakes at the first bark. The dog settles into the same
	// pool of sunlight, then closes its eyes before the last glance.
	const blink = (at: number, duration: number) =>
		smooth(at, at + duration * 0.32, time) *
		(1 - smooth(at + duration * 0.51, at + duration, time));
	const catBlink = Math.max(
		1 - smooth(5.38, 5.67, time),
		blink(7.11, 0.34),
		blink(12.53, 0.32),
	);
	const shibaBlink = Math.max(
		blink(3.17, 0.22),
		blink(6.83, 0.23),
		smooth(13.06, 13.64, time),
	);

	// ---- CAMERA (4 cuts) ----
	let cut = 1;
	let camera: Seen;
	if (time < 4.2) {
		cut = 1;
		const p = smooth(0, 4.2, time);
		camera = {
			eye: [lerp(-1.65, -0.62, p), lerp(0.88, 0.78, p), lerp(3.45, 2.95, p)],
			to: [lerp(-0.95, -0.56, p), 0.3, 0.38],
			fov: 32,
		};
	} else if (time < 7.6) {
		cut = 2;
		const p = smooth(4.2, 7.6, time);
		camera = {
			eye: [lerp(-0.56, -0.5, p), lerp(0.64, 0.62, p), lerp(2.22, 2.08, p)],
			to: [-0.632, 0.29, 0.38],
			fov: 28,
		};
	} else if (time < 11.2) {
		cut = 3;
		const p = smooth(8.55, 11.35, time);
		camera = {
			eye: [lerp(-0.28, 0.28, p), 0.68, lerp(2.52, 2.93, p)],
			to: [lerp(-0.42, 0.23, p), 0.28, 0.38],
			fov: 35,
		};
	} else {
		cut = 4;
		const p = smooth(11.2, 14.0, time);
		camera = {
			eye: [lerp(0.45, 0.54, p), lerp(0.63, 0.49, p), lerp(2.73, 2.08, p)],
			to: [0.33, 0.21, 0.42],
			fov: 32,
		};
	}

	return {
		cut,
		camera,
		shiba: {
			frame: shibaFrame,
			blink: shibaBlink,
			pos: shibaPos,
			yaw: shibaYaw,
			label: shibaLabel,
		},
		cat: {
			frame: catFrame,
			blink: catBlink,
			pos: catPos,
			yaw: catYaw,
			label: catLabel,
		},
	};
}
