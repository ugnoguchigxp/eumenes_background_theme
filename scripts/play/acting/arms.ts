/** Arms whose palms come to lie on a thing. */
import { Matrix4, Quaternion, Vector3 } from "three";
import type { Built } from "./built";
import type { Side } from "./people";
import {
	about as turnBy,
	all,
	type Bones,
	clamp,
	eased,
	frame,
	inverse,
	mix,
	within,
	X,
	Y,
	Z,
} from "./turns";

/**
 * Where a palm is to be, and which way it looks; `about`: how thick what the fingers close round is, in metres. `along`:
 * which way the fingers point, if what they have says so.
 */
export type Touch = {
	palm: Vector3;
	into: Vector3;
	about?: number;
	along?: Vector3;
};

/** Where a palm is as they stand, which way it looks, and which way its fingers go. */
export function handAt(bones: Bones, built: Built, side: Side): Touch {
	const { palm, faces, fingers } = built.hands[side];
	const turn = bones.turn(`${side}_hand`);
	const own = (it: Vector3) => it.clone().applyQuaternion(turn);
	return {
		palm: own(palm).add(bones.at(`${side}_hand`)),
		into: own(faces),
		along: own(fingers),
	};
}
/** So much of the way from one touch to another, round which the fingers close as far as it goes. */
export function between(from: Touch, to: Touch, much: number): Touch {
	const near = (a: Vector3, b: Vector3) => a.clone().lerp(b, much);
	return {
		...to,
		palm: near(from.palm, to.palm),
		into: near(from.into, to.into).normalize(),
		along: near(from.along!, to.along!).normalize(),
	};
}

export type How = {
	/** Degrees that the elbow stands off to the side; 0 is straight back. */
	aside: number;
	/** How far they are bent about the thing, 0 to 1. */
	curl: number;
	/** Which way the fingers point while the arm is bent. */
	along: Vector3;
	/** How much they point as the thing has it instead, 0 to 1. */
	firm?: number;
	/** How far down the elbow goes for each metre that it goes back or aside. */
	low?: number;
	/** Explicit shoulder forward protraction in degrees (positive moves the shoulder forward). */
	protract?: number;
	/** Optional chest rotation delta applied to the elbow pole direction. */
	frame?: Quaternion;
	/** Multiplier on finger splay (default 1; 0 keeps fingers close together). */
	spread?: number;
};

/** How far an arm stretches, of its whole length. */
const STRETCH = 0.985;
const DEG = Math.PI / 180;
/** Maximum anatomical elbow flexion angle (radians). */
const MAX_ELBOW_BEND = 165 * DEG;

const _proj = new Vector3();
const _out = new Vector3();
const _out0 = new Vector3();
const _natChest = new Vector3();
const _natWorld = new Vector3();
const _projNat = new Vector3();
const _latWorld = new Vector3();
const _projLat = new Vector3();
const _elbowDir = new Vector3();
const _d = new Vector3();
const _hingeChest = new Vector3();
const _refH = new Vector3();
const _crossH = new Vector3();
const _y = new Vector3();
const _x = new Vector3();
const _z = new Vector3();
const _vTmp = new Vector3();
const _flexAxis = new Vector3();
const _devAxis = new Vector3();
const _rv = new Vector3();
const _aim = new Quaternion();
const _wristTurn = new Quaternion();
const _qTwist = new Quaternion();
const _qSwing = new Quaternion();
const _mTmp = new Matrix4();

const sq = (x: number) => (x > 0 ? x * x : 0);
const twistAngle = (q: Quaternion, axis: Vector3) => {
	const s = 2 * Math.atan2(q.x * axis.x + q.y * axis.y + q.z * axis.z, q.w);
	return Math.atan2(Math.sin(s), Math.cos(s));
};
const setBasisQuat = (q: Quaternion, x: Vector3, y: Vector3, z: Vector3) =>
	q.setFromRotationMatrix(_mTmp.makeBasis(x, y, z));

/** Holonomy-free humeral axial twist in chest frame, comparing elbow hinge axis to neutral lateral hinge. */
function humeralTwist(dChest: Vector3, hingeChest: Vector3, g: 1 | -1) {
	const sideBlend = eased(Math.abs(dChest.x), 0.7, 0.95);
	_refH.set(1 - sideBlend, 0, -g * sideBlend);
	_refH.addScaledVector(dChest, -_refH.dot(dChest)).normalize();
	_crossH.crossVectors(_refH, hingeChest);
	return Math.atan2(_crossH.dot(dChest), _refH.dot(hingeChest));
}

function clampWristLocal(
	wristTurn: Quaternion,
	lower: Vector3,
	hand: Built["hands"][Side],
	g: 1 | -1,
) {
	// Decompose wristTurn into forearm axial twist and hand-local swing (left-multiply by inverse twist).
	const round = twistAngle(wristTurn, lower);
	const clampedPron = 20 * DEG + within(g * round - 20 * DEG, 108 * DEG, 0.88);
	const clampedRound = g * clampedPron;
	_qTwist.setFromAxisAngle(lower, round);
	_qSwing.copy(_qTwist).invert().multiply(wristTurn);
	if (_qSwing.w < 0)
		_qSwing.set(-_qSwing.x, -_qSwing.y, -_qSwing.z, -_qSwing.w);
	let swingClamped = false;
	const sinH = Math.hypot(_qSwing.x, _qSwing.y, _qSwing.z);
	if (sinH > 1e-6) {
		const ang = 2 * Math.atan2(sinH, _qSwing.w);
		const scale = ang / sinH;
		_rv.set(_qSwing.x * scale, _qSwing.y * scale, _qSwing.z * scale);
		_flexAxis
			.copy(hand.across)
			.addScaledVector(lower, -hand.across.dot(lower))
			.normalize();
		_devAxis.crossVectors(lower, _flexAxis).normalize();
		const flex = _rv.dot(_flexAxis);
		const dev = _rv.dot(_devAxis);
		const r = Math.hypot(flex / (96 * DEG), dev / (92 * DEG));
		if (r > 0.9) {
			swingClamped = true;
			const k = within(r, 1, 0.9) / r;
			_rv
				.copy(_flexAxis)
				.multiplyScalar(flex * k)
				.addScaledVector(_devAxis, dev * k);
			const ang2 = _rv.length();
			if (ang2 > 1e-6) {
				_rv.divideScalar(ang2);
				_qSwing.setFromAxisAngle(_rv, ang2);
			} else {
				_qSwing.identity();
			}
		}
	}
	// Keep raw axial twist on hand bone so ±180° flips never snap palm orientation; clamp forearm bones only.
	return {
		wristTurn: _qTwist.setFromAxisAngle(lower, round).multiply(_qSwing).clone(),
		round: clampedRound,
		swingClamped,
	};
}

/** The turns that bring one palm there. `far`: how far the arm is stretched for it, as a part of its length. */
export function arm(
	bones: Bones,
	built: Pick<Built, "hands">,
	side: Side,
	{ palm, into, about, along: own }: Touch,
	{
		aside,
		curl,
		along,
		firm = 0,
		low = 0.25,
		protract = 0,
		frame: poleFrame,
		spread = 1,
	}: How,
) {
	const g = side === "left" ? 1 : -1;
	const hand = built.hands[side];
	const [a, b, c] = ["arm", "elbow", "hand"].map((name) =>
		bones.rest(`${side}_${name}`),
	) as [Vector3, Vector3, Vector3];
	const [upper, fore] = [a.distanceTo(b), b.distanceTo(c)];
	const down = b.clone().sub(a).normalize();
	const lower = c.clone().sub(b).normalize();
	const hang = new Quaternion().setFromUnitVectors(down, new Vector3(0, -1, 0));
	const baseFrom = bones.at(`${side}_arm`);
	const reachDir = palm.clone().sub(baseFrom).normalize();
	const raised = eased(reachDir.y, 0.3, 0.92);
	const liftDeg = 10 * raised;
	const protractDeg = protract + 3 * raised * eased(reachDir.z, 0.2, 0.9);
	const hasShoulder = Math.abs(liftDeg) > 0.01 || Math.abs(protractDeg) > 0.01;
	const shoulderDelta = hasShoulder
		? all(turnBy(Y, -g * protractDeg), turnBy(Z, g * liftDeg))
		: undefined;
	const shoulderTurn = shoulderDelta
		? bones.own(`${side}_shoulder`).clone().multiply(shoulderDelta)
		: undefined;
	const shoulderWorld = shoulderDelta
		? bones.turn(`${side}_shoulder`).multiply(shoulderDelta)
		: bones.turn(`${side}_shoulder`);
	const shoulderInv = inverse(shoulderWorld);
	const chestWorld = bones.names.includes("spine_3")
		? bones.turn("spine_3")
		: new Quaternion();
	const chestInv = inverse(chestWorld);
	const from = shoulderDelta
		? bones.at(`${side}_shoulder`).add(
				bones
					.rest(`${side}_arm`)
					.sub(bones.rest(`${side}_shoulder`))
					.applyQuaternion(shoulderWorld),
			)
		: baseFrom;
	const way = new Vector3(
		g * Math.sin(aside * DEG),
		-low,
		-Math.cos(aside * DEG),
	).normalize();
	if (poleFrame) way.applyQuaternion(poleFrame);

	const minDist = Math.max(
		Math.abs(upper - fore) + 0.03,
		Math.sqrt(
			Math.max(
				0,
				upper * upper +
					fore * fore +
					2 * upper * fore * Math.cos(MAX_ELBOW_BEND),
			),
		),
	);
	const alignLower = new Quaternion().setFromUnitVectors(lower, down);
	const hinge = X.clone().applyQuaternion(inverse(hang));

	/** The hand turned so that its palm looks into the thing, and its fingers go about that way. */
	const turned = (fingers: Vector3) => {
		const f = fingers.clone().addScaledVector(into, -fingers.dot(into));
		f.normalize();
		const side_ = new Vector3().crossVectors(f, into);
		return frame(f, into, side_).multiply(
			inverse(
				frame(
					hand.fingers,
					hand.faces,
					new Vector3().crossVectors(hand.fingers, hand.faces),
				),
			),
		);
	};
	// The straighter the arm, the more the fingers go on where it goes.
	const lineRaw = palm.clone().sub(from);
	const straight = eased(lineRaw.length() / (upper + fore), 0.55, 1.05);
	const fingers_ = along.clone().lerp(lineRaw.normalize(), straight);
	const turn = turned(own ? fingers_.normalize().lerp(own, firm) : fingers_);

	const solveTwoBone = (wristPt: Vector3) => {
		const line = wristPt.clone().sub(from);
		const whole = line.length();
		const far = clamp(
			within(whole, (upper + fore) * STRETCH, 0.96),
			minDist,
			upper + fore,
		);
		line.normalize();
		const cos = clamp(
			(upper ** 2 + far ** 2 - fore ** 2) / (2 * upper * far),
			-1,
			1,
		);
		const sin = Math.sqrt(Math.max(0, 1 - cos ** 2));
		const over = Math.acos(
			clamp((upper ** 2 + fore ** 2 - far ** 2) / (2 * upper * fore), -1, 1),
		);
		const elbowTurn = all(
			new Quaternion().setFromAxisAngle(hinge, over - Math.PI),
			alignLower,
		);
		return { line, whole, cos, sin, elbowTurn };
	};

	const aimFor = (line: Vector3, cos: number, sin: number, outDir: Vector3) => {
		_elbowDir.copy(line).multiplyScalar(cos).addScaledVector(outDir, sin);
		_elbowDir.normalize();
		_y.copy(_elbowDir).negate();
		_x.crossVectors(_y, _vTmp.copy(outDir).negate());
		if (_x.lengthSq() < 1e-8) _x.crossVectors(line, outDir);
		_x.normalize();
		_z.crossVectors(_x, _y);
		return setBasisQuat(_aim, _x, _y, _z).multiply(hang);
	};

	const wrist0 = palm.clone().sub(hand.palm.clone().applyQuaternion(turn));
	let { line, whole, cos, sin, elbowTurn } = solveTwoBone(wrist0);

	// Singularity-free O(1) natural anatomical pole in chest frame.
	const lineChest = line.clone().applyQuaternion(chestInv);
	const upBend = eased(lineChest.y, -0.2, 0.7);
	_natChest
		.set(
			g * 0.62,
			-0.78 * (1 - 0.65 * Math.abs(lineChest.y)),
			-0.55 + 1.25 * upBend,
		)
		.normalize();
	_natWorld.copy(_natChest).applyQuaternion(chestWorld);
	_projNat.copy(_natWorld).addScaledVector(line, -_natWorld.dot(line));
	if (_projNat.lengthSq() < 1e-6)
		_projNat.set(g, 0, 0).addScaledVector(line, -g * line.x);
	_projNat.normalize();

	_proj.copy(way).addScaledVector(line, -way.dot(line));
	const projLen = _proj.length();
	if (projLen > 1e-4) _out0.copy(_proj).divideScalar(projLen);
	else _out0.copy(_projNat);

	// Evaluate anatomical violation of caller pole in a single pass.
	aimFor(line, cos, sin, _out0);
	_d.copy(_elbowDir).applyQuaternion(chestInv);
	_hingeChest.copy(_x).applyQuaternion(chestInv);
	const dOut = g * _d.x;
	const dUp = _d.y;
	const dFwd = _d.z;
	const hTw0 = humeralTwist(_d, _hingeChest, g);
	_wristTurn.copy(_aim).multiply(elbowTurn).invert().multiply(turn);
	const fRound0 = twistAngle(_wristTurn, lower);
	const pron0 = g * fRound0;
	const minFwd = clamp(-0.34 + 0.56 * dUp, -0.82, 0.02);
	const vPostSup = 6 * sq(minFwd - dFwd);
	const minOut = dFwd > 0.25 ? -0.55 * clamp((dFwd - 0.25) / 0.55) : -0.14;
	const vMedial = 6 * sq(minOut - dOut);
	const vUTwist = 5 * sq(Math.abs(hTw0) - 96 * DEG);
	const raisedV = eased(dUp, -0.55, -0.15);
	const vFTwist = raisedV * 5 * (sq(pron0 - 120 * DEG) + sq(-80 * DEG - pron0));
	const viol0 = vPostSup + vMedial + vUTwist + vFTwist;

	const sing = eased(0.22 - projLen, 0, 0.18);
	const danger = clamp(Math.max(sing, viol0 / (0.65 + viol0)));
	if (danger > 0) {
		_latWorld.set(g, 0, 0).applyQuaternion(chestWorld);
		_projLat.copy(_latWorld).addScaledVector(line, -_latWorld.dot(line));
		if (_projLat.lengthSq() > 1e-6) _projLat.normalize();
		_out
			.copy(_out0)
			.multiplyScalar(1 - danger)
			.addScaledVector(_projNat, danger)
			.addScaledVector(_projLat, 0.35 * Math.sin(Math.PI * danger));
		if (_out.lengthSq() > 1e-6) _out.normalize();
		else _out.copy(_projNat);
	} else {
		_out.copy(_out0);
	}

	const out = _out.clone();
	let aim = aimFor(line, cos, sin, out).clone();
	let elbow = _elbowDir.clone().multiplyScalar(upper);
	let wristRes = clampWristLocal(
		inverse(aim.clone().multiply(elbowTurn)).multiply(turn),
		lower,
		hand,
		g,
	);

	// One palm-preserving refinement pass gated strictly on swingClamped (no ±180° twist branch cut).
	if (wristRes.swingClamped) {
		const clampedHandWorld = aim
			.clone()
			.multiply(elbowTurn)
			.multiply(wristRes.wristTurn);
		const wrist2 = palm
			.clone()
			.sub(hand.palm.clone().applyQuaternion(clampedHandWorld));
		const solved2 = solveTwoBone(wrist2);
		({ line, whole, cos, sin, elbowTurn } = solved2);
		_proj.copy(out).addScaledVector(line, -out.dot(line));
		const out2 = _proj.lengthSq() > 1e-6 ? _proj.normalize().clone() : out;
		aim = aimFor(line, cos, sin, out2).clone();
		elbow = _elbowDir.clone().multiplyScalar(upper);
		wristRes = clampWristLocal(
			inverse(aim.clone().multiply(elbowTurn)).multiply(clampedHandWorld),
			lower,
			hand,
			g,
		);
	}

	const armLocal = shoulderInv.clone().multiply(aim);
	const uRound = twistAngle(armLocal, down);
	const clampedURound = within(uRound, 125 * DEG, 0.88);
	const turns = new Map<string, Quaternion>([
		[`${side}_shoulder`, shoulderTurn ?? bones.own(`${side}_shoulder`).clone()],
		[`${side}_arm`, armLocal],
		[
			`${side}_arm_twist`,
			new Quaternion().setFromAxisAngle(down, -0.5 * clampedURound),
		],
		[`${side}_elbow`, elbowTurn],
		[
			`${side}_forearm_twist`,
			new Quaternion().setFromAxisAngle(lower, wristRes.round / 2),
		],
		[
			`${side}_forearm_wrist`,
			new Quaternion().setFromAxisAngle(lower, wristRes.round),
		],
		[`${side}_hand`, wristRes.wristTurn],
		...fingers(
			built,
			side,
			about ? curl * closed(about) : curl,
			about !== undefined,
			spread,
		),
	]);
	return {
		turns,
		far: whole / (upper + fore),
		elbow: elbow.add(from),
	};
}

/** Degrees that a finger bends in its three joints, laid round something wide, and metres that it is long. */
const JOINTS = [10, 24, 16] as const;
const FINGER = 0.075;
/** How many times as far fingers bend that close round something so thick. */
export const closed = (about: number) =>
	clamp(FINGER / (about / 2 + 0.008) / ((50 * Math.PI) / 180), 1, 3.8);
/** How far a thumb bends where fingers close round something thin: out, to lie along it. */
const ALONG = -1.5;
/** Degrees that a closed fist bends each finger joint, when nothing is held. */
const FIST_JOINTS = [82, 94, 65] as const;
/** Fingers a little apart, laid round something wide, or folded into a fist when nothing is held. */
export function fingers(
	built: Pick<Built, "hands">,
	side: Side,
	curl: number,
	holds = false,
	spread = 1,
) {
	const { across, faces, fingers: along } = built.hands[side];
	const g = side === "left" ? 1 : -1;
	const closed_ = holds ? 0 : clamp((curl - 1) / 2.4);
	const out: [string, Quaternion][] = [];
	for (const [f, finger] of ["index", "middle", "ring", "pinky"].entries())
		for (const [k, much] of JOINTS.entries()) {
			const angle =
				holds || curl <= 1 ? much * curl : mix(much, FIST_JOINTS[k]!, closed_);
			out.push([
				`${side}_hand_${finger}_${k + 1}`,
				all(
					new Quaternion().setFromAxisAngle(
						faces,
						k ? 0 : g * (f - 1.4) * -0.05 * spread,
					),
					new Quaternion().setFromAxisAngle(across, angle * DEG),
				),
			]);
		}
	if (holds || curl <= 1) {
		for (const [k, much] of [4, 10, 12].entries())
			out.push([
				`${side}_hand_thumb_${k + 1}`,
				new Quaternion().setFromAxisAngle(
					across,
					much * (curl > 1 ? ALONG : curl) * DEG,
				),
			]);
	} else {
		// Smoothly fold the thumb across the palm from the curl=1 state with no backward snap.
		out.push(
			[
				`${side}_hand_thumb_1`,
				all(
					new Quaternion().setFromAxisAngle(faces, g * -52 * closed_ * DEG),
					new Quaternion().setFromAxisAngle(along, g * 14 * closed_ * DEG),
					new Quaternion().setFromAxisAngle(across, mix(4, -4, closed_) * DEG),
				),
			],
			[
				`${side}_hand_thumb_2`,
				all(
					new Quaternion().setFromAxisAngle(along, g * 26 * closed_ * DEG),
					new Quaternion().setFromAxisAngle(across, mix(10, 4, closed_) * DEG),
				),
			],
			[
				`${side}_hand_thumb_3`,
				all(
					new Quaternion().setFromAxisAngle(along, g * 18 * closed_ * DEG),
					new Quaternion().setFromAxisAngle(across, mix(12, 4, closed_) * DEG),
				),
			],
		);
	}
	return out;
}

/**
 * A palm on its way from where it lies to a thing: at 0 there, at 1 as it is on that. (The arm is turned to each place
 * by itself. From one arm to another that is far off, bones would turn whichever way is shorter, and over one's head.)
 */
export function onTheWay(
	from: Touch & { along: Vector3; how: How },
	to: Touch,
	how: How,
	part: number,
): [Touch, How] {
	const palm = from.palm.clone().lerp(to.palm, part);
	palm.y += 0.07 * Math.sin(Math.PI * part);
	const { along, about } = to;
	const curl = how.curl * (about ? closed(about) : 1);
	const much = (a = 0.25, b = 0.25) => a + (b - a) * part;
	return [
		{
			palm,
			into: from.into.clone().lerp(to.into, part).normalize(),
			along: from.along
				.clone()
				.lerp(along ?? from.along, part)
				.normalize(),
		},
		{
			aside: much(from.how.aside, how.aside),
			low: much(from.how.low, how.low),
			curl: much(from.how.curl, curl),
			along: from.how.along.clone().lerp(how.along, part).normalize(),
			firm: much(1, along ? (how.firm ?? 0) : 0),
		},
	];
}

/** Lays turns over those that the bones have: at 1 they are as said, at 0 as they were. */
export function laid(
	bones: Bones,
	turns: ReadonlyMap<string, Quaternion>,
	much: number,
) {
	if (much <= 0) return;
	for (const [name, turn] of turns)
		bones.turns.set(name, bones.own(name).slerp(turn, much));
}
