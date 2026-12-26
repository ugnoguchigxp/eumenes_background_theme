/** What somebody's body does of itself: how they bear their arms and on which foot they stand, and what they tell with words. */
import { Quaternion, Vector3 } from "three";
import { randomOf } from "../../../src/algorithms/random";
import {
	type Bearing,
	type MannersNow,
	type Telling,
} from "../../../src/play/manners";
import { arm, laid } from "./arms";
import type { Built } from "./built";
import { bent, moved, type Side, sides } from "./people";
import { palmAt, type Put, put, sideOf, ways } from "./poses";
import { gesture, type Talk } from "./talking";
import { deepIn, farAt, onTrunk } from "./trunk";
import { about, all, Bones, both, clamp, eased, mix, X, Y, Z } from "./turns";

type Turns = ReadonlyMap<string, Quaternion>;
type Arms = Exclude<Bearing, "hanging">;
/** Somebody of whom that is not known yet. */
type Unborne = Omit<Built, "borne">;
/** A hand on the trunk: how high, as a part of the way from the hips to the neck, and where round it, in degrees to the left. */
type On = Omit<Put, "at"> & { high: number; round: number; off: number };
const places: Readonly<Record<Arms, Readonly<Record<Side, On>>>> = {
	clasped: {
		left: {
			high: 0.02,
			round: 3,
			off: 0.025,
			into: [0, -0.05, -1],
			along: [-0.75, -0.65, 0.1],
			aside: 86,
			curl: 1.45,
			low: 0.5,
			protract: 6,
			spread: 0,
		},
		right: {
			high: 0.05,
			round: -3,
			off: 0.055,
			into: [0, -0.05, -1],
			along: [-0.75, -0.65, 0.1],
			aside: 86,
			curl: 1.45,
			low: 0.5,
			protract: 6,
			spread: 0,
		},
	},
	hips: both((_, g) => ({
		high: 0.01,
		round: g * 80,
		off: 0.004,
		into: [-1, 0, -0.3],
		along: [-0.35, -0.6, 1],
		aside: 46,
		curl: 0.45,
		low: 0.12,
	})),
	// (The left hand goes in under the other arm, and the right one lies on the left arm.)
	folded: {
		left: {
			high: 0.36,
			round: -18,
			off: 0.035,
			into: [0.55, 0, -0.85],
			along: [-0.85, 0.1, -0.55],
			aside: 108,
			curl: 0.5,
			low: 0.45,
		},
		right: {
			high: 0.44,
			round: 16,
			off: 0.105,
			into: [0.8, -0.1, -0.6],
			along: [-0.6, 0.25, -0.8],
			aside: 108,
			curl: 0.8,
			low: 0.45,
		},
	},
	behind: {
		left: {
			high: -0.13,
			round: 176,
			off: 0.035,
			into: [0, 0.1, -1],
			along: [-0.7, -0.7, -0.1],
			aside: 40,
			curl: 0.5,
			low: 0.1,
		},
		right: {
			high: -0.09,
			round: 184,
			off: 0.065,
			into: [0, 0.1, -1],
			along: [-0.7, -0.7, -0.1],
			aside: 40,
			curl: 0.5,
			low: 0.1,
		},
	},
};

/** Where on somebody each hand lies, as their trunk has it, with solved orientation and posture in its anchor bone's frame. */
export type Borne = Readonly<Record<Arms, Spots>>;
type Spot = {
	bone: string;
	at: Vector3;
	into: Vector3;
	along: Vector3;
	aside: number;
	low: number;
	protract: number;
	curl: number;
	spread: number;
	baseTurnInv: Quaternion;
};
type Spots = Readonly<Record<Side, Spot>>;
/** `off`: how much further from the trunk each hand is than it is said to be, and `up`, how much higher. */
function spotsOf(
	built: Unborne,
	stands: Bones,
	how: Arms,
	off: Readonly<Record<Side | "up", number>>,
	asideExtra = 0,
	protractExtra = 0,
): Spots {
	const [hips, neck] = [stands.at("hips").y, stands.at("neck").y];
	return both((side, g) => {
		const spec = places[how][side];
		const { high, round, off: own } = spec;
		const y = mix(hips, neck, high + off.up);
		const { at } = onTrunk(built.trunk, y, round, own + off[side]);
		const bone =
			["spine_3", "spine_2", "spine_1"].find((it) => stands.at(it).y < y) ??
			"hips";
		const boneInv = stands.turn(bone).invert();
		return {
			bone,
			at: at
				.sub(stands.at(bone))
				.applyQuaternion(boneInv)
				.add(stands.rest(bone)),
			into: ways(g, spec.into).applyQuaternion(boneInv),
			along: ways(g, spec.along).applyQuaternion(boneInv),
			aside: Math.min(120, (spec.aside ?? 40) + asideExtra),
			low: spec.low ?? 0.25,
			protract: Math.min(14, (spec.protract ?? 0) + protractExtra),
			curl: spec.curl ?? 0.4,
			spread: spec.spread ?? 1,
			baseTurnInv: boneInv,
		};
	});
}
/** The turns of both arms that are borne so; `far`: how far each is stretched for it. */
const bearing = (
	bones: Bones,
	built: Pick<Built, "hands">,
	_how: Arms,
	spots: Spots,
) =>
	sides.map(({ side }) => {
		const spot = spots[side];
		const boneTurn = bones.turn(spot.bone);
		const palm = bones.carried(spot.bone, spot.at);
		const into = spot.into.clone().applyQuaternion(boneTurn).normalize();
		const along = spot.along.clone().applyQuaternion(boneTurn).normalize();
		const frame = boneTurn.clone().multiply(spot.baseTurnInv);
		return {
			side,
			...arm(
				bones,
				built,
				side,
				{ palm, into, along },
				{
					aside: spot.aside,
					low: spot.low,
					protract: spot.protract,
					curl: spot.curl,
					spread: spot.spread,
					firm: 1,
					along,
					frame,
				},
			),
		};
	});

/** Wrist swing angle (twist removed) in degrees, matching test/acting-arm-quality.test.ts. */
function wristSwingDeg(bones: Bones, built: Unborne, side: Side): number {
	const eIdx = built.rig.names.indexOf(`${side}_elbow`);
	const hIdx = built.rig.names.indexOf(`${side}_hand`);
	const axis = new Vector3()
		.fromArray(built.joints, hIdx * 3)
		.sub(new Vector3().fromArray(built.joints, eIdx * 3))
		.normalize();
	const q = bones.own(`${side}_hand`);
	const spin = 2 * Math.atan2(new Vector3(q.x, q.y, q.z).dot(axis), q.w);
	const qTwist = new Quaternion().setFromAxisAngle(axis, spin);
	const qSwing = q.clone().multiply(qTwist.invert());
	return (2 * Math.acos(Math.min(1, Math.abs(qSwing.w))) * 180) / Math.PI;
}

/** Minimum distance between two 3D line segments [a0,a1] and [b0,b1]. */
function segDist(a0: Vector3, a1: Vector3, b0: Vector3, b1: Vector3): number {
	const u = a1.clone().sub(a0);
	const v = b1.clone().sub(b0);
	const w = a0.clone().sub(b0);
	const a = u.dot(u);
	const b = u.dot(v);
	const c = v.dot(v);
	const d = u.dot(w);
	const e = v.dot(w);
	const D = a * c - b * b;
	let sN: number;
	let sD = D;
	let tN: number;
	let tD = D;
	const EPS = 1e-8;
	if (D < EPS) {
		sN = 0;
		sD = 1;
		tN = e;
		tD = c;
	} else {
		sN = b * e - c * d;
		tN = a * e - b * d;
		if (sN < 0) {
			sN = 0;
			tN = e;
			tD = c;
		} else if (sN > sD) {
			sN = sD;
			tN = e + b;
			tD = c;
		}
	}
	if (tN < 0) {
		tN = 0;
		if (-d < 0) sN = 0;
		else if (-d > a) sN = sD;
		else {
			sN = -d;
			sD = a;
		}
	} else if (tN > tD) {
		tN = tD;
		if (-d + b < 0) sN = 0;
		else if (-d + b > a) sN = sD;
		else {
			sN = -d + b;
			sD = a;
		}
	}
	const sc = Math.abs(sN) < EPS ? 0 : sN / sD;
	const tc = Math.abs(tN) < EPS ? 0 : tN / tD;
	return w.addScaledVector(u, sc).addScaledVector(v, -tc).length();
}

/** Metres that a hand may go into what they wear: cloth gives. And how far an arm may stretch for it. */
const GIVES = 0.01;
const FAR = 0.985;
const TRIES = 10;
const FOLDED_WRIST = 58;
type Held = { at: Float32Array; of: Uint8Array; hold: Uint8Array };

/** Upper-arm trunk-depth limit relative to the character's idle upper arm (k=7..10, avoiding the armpit/shoulder-pad zone). */
function upperLimitOf(stands: Bones, trunk: Built["trunk"], side: Side) {
	const s0 = stands.at(`${side}_arm`);
	const e0 = stands.at(`${side}_elbow`);
	let idleMax = 0;
	for (let k = 7; k <= 10; k++)
		idleMax = Math.max(idleMax, deepIn(trunk, s0.clone().lerp(e0, k / 10)));
	return Math.max(GIVES, idleMax + GIVES);
}

/** Coupled 2-layer solver for folded arms anchored rigidly to `spine_2`. */
function solveFolded(
	built: Unborne,
	stands: Bones,
	hands: Readonly<Record<Side, Held>>,
): { spots: Spots; ok: boolean } {
	const { rig, joints, trunk, arms: rU } = built;
	const [hipsY, neckY] = [stands.at("hips").y, stands.at("neck").y];
	const anchor = "spine_2";
	const boneAt = stands.at(anchor);
	const boneRest = stands.rest(anchor);
	const boneInv = stands.turn(anchor).invert();
	const frontChestZ = (y: number) =>
		trunk.middle +
		Math.max(farAt(trunk, y, 0), farAt(trunk, y, 0.25), farAt(trunk, y, -0.25));
	const toSpot = (
		palm: Vector3,
		into: Vector3,
		along: Vector3,
		aside: number,
		low: number,
		protract: number,
		curl: number,
		spread: number,
	): Spot => ({
		bone: anchor,
		at: palm.clone().sub(boneAt).applyQuaternion(boneInv).add(boneRest),
		into: into.clone().applyQuaternion(boneInv).normalize(),
		along: along.clone().applyQuaternion(boneInv).normalize(),
		aside,
		low,
		protract,
		curl,
		spread,
		baseTurnInv: boneInv.clone(),
	});

	let offL = 0;
	let offR = 0;
	const asideExtra = { left: 0, right: 0 };
	const tries = { left: 0, right: 0 };
	const pullIn = { left: 0, right: 0 };
	let protractExtra = 0;
	const minSep = (rU.left.fore + rU.right.fore) * 0.5;
	const stackDir = new Vector3(0, 0.88, 0.47).normalize();
	const biasFront = new Vector3(-0.25, 0.05, 0.96).normalize();
	const intoRBase = new Vector3(-0.42, -0.08, -0.9).normalize();
	const nudgeUp = new Vector3(0, 0.08, 0);
	const upperLimits = both((side) => upperLimitOf(stands, trunk, side));

	let spots!: Spots;
	for (let i = 0; ; i++) {
		const yBase = mix(hipsY, neckY, 0.36);
		const protract = clamp(10 + protractExtra, 0, 15);
		const asideL = clamp(78 + asideExtra.left, 0, 98);
		const asideR = clamp(88 + asideExtra.right, 0, 98);
		const lowOf = (side: Side) => Math.max(0.35, 0.72 - 0.06 * tries[side]);
		const lowL = lowOf("left");
		const lowR = lowOf("right");

		// Inner fixed-point coupling (3 iterations) from resting upper arms/elbows.
		let lArm = stands.at("left_arm");
		let lElbow = lArm.clone().add(new Vector3(0.06, -0.2, 0.08));
		let rArm = stands.at("right_arm");
		let rElbow = rArm.clone().add(new Vector3(-0.06, -0.2, 0.08));
		const maxReach = (side: Side) =>
			(stands.rest(`${side}_arm`).distanceTo(stands.rest(`${side}_elbow`)) +
				stands.rest(`${side}_elbow`).distanceTo(stands.rest(`${side}_hand`))) *
			0.93;

		let lSpot!: Spot;
		let rSpot!: Spot;
		for (let iter = 0; iter < 3; iter++) {
			const tmp = new Bones(built, stands.stance());

			// Left arm (lower / tucked behind/under right upper arm).
			const rUpperPt = rArm.clone().lerp(rElbow, 0.78);
			const zChestL = frontChestZ(yBase);
			const palmL = new Vector3(
				Math.min(-0.02, rUpperPt.x + rU.right.upper * 0.18) + pullIn.left,
				mix(yBase, rUpperPt.y - 0.02, 0.35),
				Math.max(zChestL + rU.left.fore * 0.52, rUpperPt.z + 0.008) + offL,
			);
			const dL = palmL.clone().sub(lArm);
			const mL = maxReach("left");
			if (dL.length() > mL)
				palmL.copy(lArm).addScaledVector(dL.normalize(), mL);
			const foreDirL = palmL.clone().sub(lElbow).normalize();
			const alongL = foreDirL
				.clone()
				.add(new Vector3(0, 0.04, -0.28))
				.normalize();
			const intoL = new Vector3(0.2, -0.25, -0.95);
			intoL.addScaledVector(alongL, -intoL.dot(alongL)).normalize();
			const resL = arm(
				tmp,
				built,
				"left",
				{ palm: palmL, into: intoL, along: alongL },
				{
					aside: asideL,
					low: lowL,
					protract,
					curl: 1.75,
					spread: 0,
					firm: 1,
					along: alongL,
				},
			);
			laid(tmp, resL.turns, 1);
			lArm = tmp.at("left_arm");
			lElbow = tmp.at("left_elbow");
			lSpot = toSpot(palmL, intoL, alongL, asideL, lowL, protract, 1.75, 0);

			// Right arm (upper / resting on front-medial face of left bicep, above left forearm).
			const lUpperDir = lElbow.clone().sub(lArm).normalize();
			const lUpperPt = lArm.clone().lerp(lElbow, 0.7);
			const nOut = biasFront
				.clone()
				.addScaledVector(lUpperDir, -lUpperDir.dot(biasFront))
				.normalize();
			const zChestR = frontChestZ(yBase + 0.05);
			const palmR = lUpperPt
				.clone()
				.addScaledVector(nOut, rU.left.upper * 0.52 + 0.006);
			palmR.x =
				Math.min(palmR.x, lUpperPt.x - rU.left.upper * 0.15) - pullIn.right;
			palmR.y = Math.max(palmR.y, palmL.y + Math.max(0.05, minSep * 0.7));
			palmR.z = Math.max(palmR.z, zChestR + rU.right.fore * 0.48);
			palmR.addScaledVector(stackDir, offR);
			const dR = palmR.clone().sub(rArm);
			const mR = maxReach("right");
			if (dR.length() > mR)
				palmR.copy(rArm).addScaledVector(dR.normalize(), mR);
			const foreDirR = palmR.clone().sub(rElbow).normalize();
			const intoR = intoRBase
				.clone()
				.addScaledVector(foreDirR, -intoRBase.dot(foreDirR))
				.normalize();
			const alongR = foreDirR
				.clone()
				.addScaledVector(intoR, -foreDirR.dot(intoR))
				.add(nudgeUp);
			alongR.addScaledVector(intoR, -alongR.dot(intoR)).normalize();
			const resR = arm(
				tmp,
				built,
				"right",
				{ palm: palmR, into: intoR, along: alongR },
				{
					aside: asideR,
					low: lowR,
					protract,
					curl: 1.55,
					spread: 0,
					firm: 1,
					along: alongR,
				},
			);
			laid(tmp, resR.turns, 1);
			rArm = tmp.at("right_arm");
			rElbow = tmp.at("right_elbow");
			rSpot = toSpot(palmR, intoR, alongR, asideR, lowR, protract, 1.55, 0);
		}
		spots = { left: lSpot, right: rSpot };

		// Evaluate final solved pose.
		const bones = new Bones(built, stands.stance());
		const solved = bearing(bones, built, "folded", spots);
		for (const { turns } of solved) laid(bones, turns, 1);
		const now = moved(rig, joints, bones.stance());

		const deepHandFore = both((side) => {
			const at = bent(hands[side].at, hands[side], now);
			let most = -Infinity;
			for (let k = 0; k < at.length; k += 3)
				most = Math.max(most, deepIn(trunk, new Vector3().fromArray(at, k)));
			const elbow = bones.at(`${side}_elbow`);
			const hand = bones.at(`${side}_hand`);
			for (let k = 2; k <= 10; k++)
				most = Math.max(most, deepIn(trunk, elbow.clone().lerp(hand, k / 10)));
			return most;
		});
		const deepUpper = both((side) => {
			const shoulder = bones.at(`${side}_arm`);
			const elbow = bones.at(`${side}_elbow`);
			let most = -Infinity;
			for (let k = 7; k <= 10; k++)
				most = Math.max(
					most,
					deepIn(trunk, shoulder.clone().lerp(elbow, k / 10)),
				);
			return most;
		});
		const dFore = segDist(
			bones.at("left_elbow"),
			bones.at("left_hand"),
			bones.at("right_elbow"),
			bones.at("right_hand"),
		);
		const reached = solved.every(({ far }) => far < FAR);
		const wristOk = sides.every(
			({ side }) => wristSwingDeg(bones, built, side) <= FOLDED_WRIST,
		);
		const worstFore = Math.max(deepHandFore.left, deepHandFore.right);
		const upperOk = sides.every(
			({ side }) => deepUpper[side] <= upperLimits[side],
		);
		const ok =
			worstFore <= GIVES &&
			upperOk &&
			dFore >= minSep * 0.6 &&
			reached &&
			wristOk;
		if (ok || i === TRIES) return { spots, ok };

		for (const { side } of sides) {
			if (deepUpper[side] <= upperLimits[side]) continue;
			tries[side]++;
			asideExtra[side] = Math.min(18, asideExtra[side] + 4);
			pullIn[side] = Math.min(0.09, pullIn[side] + 0.02);
			protractExtra = Math.min(5, protractExtra + 0.75);
		}
		if (deepHandFore.left > GIVES) offL += deepHandFore.left - 0.6 * GIVES;
		const foreGap = minSep - dFore;
		if (deepHandFore.right > GIVES || foreGap > 0)
			offR = Math.min(
				0.08,
				offR +
					Math.max(
						deepHandFore.right > GIVES ? deepHandFore.right - 0.6 * GIVES : 0,
						foreGap > 0 ? foreGap : 0,
					),
			);
	}
}

/**
 * Lays somebody's hands where they bear them, each as far off as it takes for no hand and no forearm to go into them, and
 * says in which ways that comes out well. `hands`: some corners of these.
 */
export function bearingsOf(
	built: Unborne,
	hands: Readonly<Record<Side, Held>>,
): { borne: Borne; bears: Bearing[] } {
	const { rig, joints, trunk } = built;
	const stands = new Bones(built, built.idle.at(0));
	const bears: Bearing[] = ["hanging"];
	const laying = (how: Arms) => {
		const off = { left: 0, right: 0, up: 0 };
		let asideExtra = 0;
		let protractExtra = 0;
		for (let i = 0; ; i++) {
			const spots = spotsOf(built, stands, how, off, asideExtra, protractExtra);
			const bones = new Bones(built, stands.stance());
			const arms = bearing(bones, built, how, spots);
			for (const { turns } of arms) laid(bones, turns, 1);
			const now = moved(rig, joints, bones.stance());
			const deep = both((side) => {
				const at = bent(hands[side].at, hands[side], now);
				let most = -Infinity;
				for (let k = 0; k < at.length; k += 3)
					most = Math.max(most, deepIn(trunk, new Vector3().fromArray(at, k)));
				const elbow = bones.at(`${side}_elbow`);
				const hand = bones.at(`${side}_hand`);
				for (let k = 1; k <= 10; k++)
					most = Math.max(
						most,
						deepIn(trunk, elbow.clone().lerp(hand, k / 10)),
					);
				return most;
			});
			const deepUpper =
				how === "clasped"
					? both((side) => {
							const shoulder = bones.at(`${side}_arm`);
							const elbow = bones.at(`${side}_elbow`);
							let most = -Infinity;
							for (let k = 7; k <= 10; k++)
								most = Math.max(
									most,
									deepIn(trunk, shoulder.clone().lerp(elbow, k / 10)),
								);
							return most;
						})
					: { left: -Infinity, right: -Infinity };
			const upperOk =
				how !== "clasped" ||
				sides.every(
					({ side }) => deepUpper[side] <= upperLimitOf(stands, trunk, side),
				);
			const worst = Math.max(deep.left, deep.right);
			const reached = arms.every(({ far }) => far < FAR);
			if ((worst <= GIVES && upperOk && reached) || i === TRIES) {
				if (worst <= GIVES && upperOk && reached) bears.push(how);
				return spots;
			}
			if (!reached) off.up += 0.05;
			if (!upperOk) {
				asideExtra = Math.min(28, asideExtra + 5);
				protractExtra = Math.min(7, protractExtra + 2);
			}
			// (One lies on the other, but for those that are on either side.)
			const more = both((side) => Math.max(0, deep[side] - 0.8 * GIVES));
			off.left += more.left;
			off.right +=
				how === "hips" ? more.right : Math.max(more.left, more.right);
		}
	};
	const clasped = laying("clasped");
	const hips = laying("hips");
	const folded = solveFolded(built, stands, hands);
	if (folded.ok) bears.push("folded");
	const behind = laying("behind");
	return {
		borne: {
			clasped,
			hips,
			folded: folded.spots,
			behind,
		},
		bears,
	};
}

/** Metres that the hips go over the foot that bears them, and degrees that they and the back turn with it. */
const OVER = 0.05;
const TIPS = 5;
/** Has them stand on one foot more than on the other. */
export function weighed(bones: Bones, weight: number) {
	if (!weight) return;
	bones.hips.x += OVER * weight;
	bones.hips.y -= 0.008 * Math.abs(weight);
	bones.add("hips", all(about(Z, TIPS * weight), about(Y, 3 * weight)));
	bones.add("spine_1", about(Z, -0.7 * TIPS * weight));
	bones.add("spine_2", about(Z, -0.7 * TIPS * weight));
	bones.add("spine_3", about(Y, -3 * weight));
}
/** Seconds from one small move of the head to the next, and that one takes at the least and at the most. */
const STIRS = 2.6;
const TAKES = [1.25, 1.75] as const;
/**
 * Nobody who stands is quite still: their head comes to be held a little otherwise every few seconds, and their weight
 * goes to and fro. `much`, 0 to 1: how far they have nothing else to do.
 */
export function stirring(seed: number, second: number, much: number) {
	const t = second / STIRS + ((seed * 0.618) % 1);
	const i = Math.floor(t);
	const held = (i: number) => {
		const random = randomOf(seed, i, 7);
		const [late, long] = [0.5 * random(), mix(...TAKES, random())];
		const [turn, tip, down, sway] = [6, 3.5, 2.6, 0.22].map(
			(most) => most * (2 * random() - 1),
		) as [number, number, number, number];
		return { late, long, turn, tip, down, sway };
	};
	const [was, now] = [held(i - 1), held(i)];
	const since = (t - i) * STIRS;
	const part = eased(since, now.late, now.late + now.long);
	const at = (of: "turn" | "tip" | "down" | "sway") =>
		much * mix(was[of], now[of], part);
	return {
		nod: all(about(Y, at("turn")), about(Z, at("tip")), about(X, at("down"))),
		sway: at("sway"),
		/** Whether they are at it, and do not hold it. */
		moves: part > 0 && part < 1,
	};
}
/** Degrees that arms go aside and back half way to where they are borne so. */
const ROUND: Readonly<Record<Arms, readonly [number, number]>> = {
	clasped: [7, 0],
	hips: [5, 0],
	folded: [16, -6],
	behind: [31, 14],
};
/** Takes an arm so many degrees aside and back, as it is bent. */
export function away(bones: Bones, side: Side, aside: number, back: number) {
	const turn = about(Z, sideOf(side) * aside).multiply(about(X, back));
	bones.face(`${side}_arm`, turn.multiply(bones.turn(`${side}_arm`)));
}
/** Has them bear their arms as they do at that time. */
export function borneBy(
	bones: Bones,
	built: Built,
	{ arms, weight }: Pick<MannersNow, "arms" | "weight">,
	bow = 0,
) {
	const hang = 1 - arms.reduce((all, { much }) => all + much, 0);
	let sum = hang;
	const laying = arms.map(({ how, much }) => {
		sum += much;
		const kind = how as Arms;
		return {
			how: kind,
			all: bearing(bones, built, kind, built.borne[kind]),
			part: much / sum,
		};
	});
	for (const { all, part } of laying)
		for (const { turns } of all) laid(bones, turns, part);
	// On their way there the arms go round whoever they belong to, and not through them.
	const round = [0, 0];
	for (const { how, much } of arms)
		for (const [i, most] of ROUND[how as Arms].entries())
			round[i]! += most * 4 * much * (1 - much);
	// (And hanging arms clear the body as it bends or leans to one side.)
	for (const { side, g } of sides) {
		const aside = round[0]! + hang * (7 * Math.max(0, g * weight) + 0.25 * bow);
		if (aside) away(bones, side, aside, round[1]!);
	}
}

export type Tells = {
	/** What their head does, and degrees that the breast bends forward. */
	nod: Quaternion;
	fore: number;
	much: number;
	how: Telling;
	since: number;
};
/** Seconds in which hands come up to tell something, and in which they go down again. */
const UP = 0.65;
const DOWN = 0.8;
/** How much longer it takes to where hands have further to go: to a chin, or from folded arms out to either side. */
const SLOW: Partial<Record<Telling, number>> = {
	think: 1.7,
	offer: 1.4,
	open: 1.25,
};
/** What somebody tells with at a time, with as much of their hands as is free. */
export function telling(tells: MannersNow["tells"]): Tells | undefined {
	if (!tells) return undefined;
	const { how, since, long, much: strength } = tells;
	const slow = SLOW[how] ?? 1;
	const much =
		eased(since, 0, Math.min(UP * slow, 0.45 * long)) *
		(1 - eased(since, long - Math.min(DOWN * slow, 0.5 * long), long));
	const wave = (often: number) => Math.sin(2 * Math.PI * often * since);
	const part = much * strength;
	const nods: Partial<Record<Telling, Quaternion>> = {
		head: about(Z, 5 * part).multiply(about(X, 3 * part * wave(0.9))),
		ask: about(Z, 8 * part).multiply(about(X, -3 * part)),
		deny: about(Y, 11 * part * wave(1.15) * (1 - eased(since, 1.2, 2.2))),
		thank: about(X, 17 * part * (1 - eased(since, 0.9, 1.7))),
		think: about(X, 7 * part).multiply(about(Z, 5 * part)),
		strong: about(X, 4 * part * wave(1.4)),
		open: about(Z, -4 * part),
	};
	return {
		nod: nods[how] ?? new Quaternion(),
		fore:
			how === "thank"
				? 11 * part * (1 - eased(since, 0.9, 1.7))
				: how === "strong"
					? 4 * part
					: 0,
		much: much * Math.min(1, strength),
		how,
		since,
	};
}

type Beats = Pick<Talk, "beat" | "hand">;
/** Whoever speaks with their hands has their elbows by their sides, and lets them hang. */
const NEAR = { aside: 16, low: 0.8 } as const;
/** What each hand does that tells so, by the hand that they speak with; none of what only the head does. */
const hands: Partial<
	Record<Telling, (talk: Beats, since: number) => readonly Put[]>
> = {
	both: ({ beat: [up, out] }) =>
		[
			[0.12, -0.46, 0.66],
			[0.2, -0.38, 0.69],
		].map(([x, y, z], i) => ({
			at: [x! + 0.05 * out, y! + (i ? -0.04 : 0.05) * up, z! + 0.02 * out],
			into: [-0.35, 1, 0.1],
			along: [0.32, 0.12, 1],
			curl: 0.3,
			firm: 0.8,
			...NEAR,
		})),
	open: ({ beat: [up] }) =>
		[0, 1].map((i) => ({
			at: [0.4, -0.6 + 0.03 * up, 0.42 + 0.03 * i],
			into: [-0.2, 1, 0.35],
			along: [0.6, 0.05, 0.8],
			curl: 0.2,
			firm: 0.8,
			...NEAR,
		})),
	ask: ({ beat: [up] }) => [
		{
			at: [0.24, -0.42 + 0.03 * up, 0.66],
			into: [-0.1, 1, 0.1],
			along: [0.42, 0.12, 1],
			curl: 0.25,
			firm: 0.8,
			...NEAR,
		},
	],
	deny: (_, since) => [
		{
			at: [0.02 + 0.16 * Math.sin(2 * Math.PI * 1.15 * since), -0.2, 0.64],
			into: [-0.15, -0.2, 1],
			along: [-0.12, 0.88, 0.46],
			curl: 0.2,
			firm: 1,
			...NEAR,
		},
	],
	strong: ({ beat: [up, out] }) =>
		[0, 1].map((i) => ({
			at: [0.12 + 0.04 * out, -0.36 + (i ? 0.09 : 0.12) * up, 0.7],
			into: [-1, 0.25, 0.1],
			along: [0.05, 0.3, 1],
			curl: 0.9,
			firm: 0.9,
			...NEAR,
		})),
};
const other = (side: Side): Side => (side === "left" ? "right" : "left");

/**
 * Has their hands tell it, by as much as `much` says. `talk` has the beats of what they say, `at` is where what they look
 * at is in their own frame, and `alone` says that only the one hand is free.
 */
export function told(
	bones: Bones,
	built: Built,
	{ how, since }: Tells,
	{
		talk,
		much,
		at,
		alone,
	}: {
		talk: Talk;
		much: number;
		at: Vector3 | undefined;
		alone: boolean;
	},
) {
	if (much <= 0) return;
	const { hand } = talk;
	if (how === "one") return laid(bones, gesture(bones, built, talk), much);
	if (how === "offer") {
		laid(bones, offered(bones, built, hand, at), much);
		return;
	}
	if (how === "think") return pondered(bones, built, hand, much, alone);
	for (const [i, pose] of (hands[how]?.(talk, since) ?? []).entries())
		if (!i || !alone)
			laid(bones, put(bones, built, i ? other(hand) : hand, pose), much);
}
/** A chin on a hand, and the elbow of that on the other, unless this has something in it (`alone`). */
export function pondered(
	bones: Bones,
	built: Built,
	hand: Side,
	much: number,
	alone: boolean,
) {
	if (!alone) {
		const arms = bearing(bones, built, "folded", built.borne.folded);
		laid(bones, arms[+(hand === "left")]!.turns, much);
	}
	laid(bones, chinned(bones, built, hand), much);
	// (Up and down before their breast, and not through it.)
	for (const { side } of sides)
		if (side === hand || !alone)
			away(bones, side, 36 * much * (1 - much), -42 * much * (1 - much));
}
/** An open hand towards what they look at. */
function offered(
	bones: Bones,
	built: Built,
	side: Side,
	at = new Vector3(0, built.eyes - 0.4, 3),
): Turns {
	const g = sideOf(side);
	const from = bones.at(`${side}_arm`);
	const way = at.clone().sub(from);
	const dist = way.length();
	const round = clamp(g * Math.atan2(way.x, way.z), -0.35, 1.5);
	const up = clamp(Math.atan2(way.y, Math.hypot(way.x, way.z)), -0.45, 0.25);
	const to = new Vector3(
		g * Math.sin(round) * Math.cos(up),
		Math.sin(up),
		Math.cos(round) * Math.cos(up),
	).normalize();
	const reach = clamp((dist - 0.34) / built.arm, 0.66, 0.84);
	const palm = from.clone().addScaledVector(to, reach * built.arm);
	palm.y -= 0.06 * built.arm;
	const sideAxis = new Vector3().crossVectors(Y, to).normalize();
	const upPerp = new Vector3().crossVectors(to, sideAxis).normalize();
	const into = upPerp
		.clone()
		.multiplyScalar(0.94)
		.addScaledVector(sideAxis, -g * 0.34)
		.normalize();
	return arm(
		bones,
		built,
		side,
		{ palm, into, along: to },
		{ curl: 0.2, firm: 0.9, aside: 22, low: 0.6, along: to },
	).turns;
}
/** A hand at their chin. */
function chinned(bones: Bones, built: Built, side: Side): Turns {
	const chin = built.lips.clone().add(new Vector3(0, -0.095, 0));
	const at = bones.carried("head", chin);
	at.x += sideOf(side) * 0.012;
	return palmAt(bones, built, side, at, {
		into: [-0.45, 0.35, -0.82],
		along: [-0.32, 0.88, 0.35],
		aside: 112,
		curl: 0.75,
		low: 0.95,
	}).turns;
}
