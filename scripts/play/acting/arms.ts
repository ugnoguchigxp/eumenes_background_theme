/** Arms whose palms come to lie on a thing. */
import { Quaternion, Vector3 } from "three";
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
	const from = shoulderDelta
		? bones.at(`${side}_shoulder`).add(
				bones
					.rest(`${side}_arm`)
					.sub(bones.rest(`${side}_shoulder`))
					.applyQuaternion(shoulderWorld),
			)
		: baseFrom;
	const way = new Vector3(
		g * Math.sin((aside * Math.PI) / 180),
		-low,
		-Math.cos((aside * Math.PI) / 180),
	);
	if (poleFrame) way.applyQuaternion(poleFrame);

	/** From a place for the wrist to the elbow. */
	const bent = (wrist: Vector3) => {
		const line = wrist.clone().sub(from);
		const whole = line.length();
		const far = clamp(
			within(whole, (upper + fore) * STRETCH, 0.96),
			Math.abs(upper - fore) + 0.03,
			upper + fore,
		);
		line.normalize();
		const cos = clamp(
			(upper ** 2 + far ** 2 - fore ** 2) / (2 * upper * far),
			-1,
			1,
		);
		const out = way.clone().addScaledVector(line, -way.dot(line)).normalize();
		const elbow = line
			.clone()
			.multiplyScalar(cos * upper)
			.addScaledVector(out, Math.sqrt(1 - cos ** 2) * upper);
		return { far, whole, out, elbow };
	};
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
	const line = palm.clone().sub(from);
	const straight = eased(line.length() / (upper + fore), 0.55, 1.05);
	const fingers_ = along.clone().lerp(line.normalize(), straight);
	const turn = turned(own ? fingers_.normalize().lerp(own, firm) : fingers_);
	const wrist = palm.clone().sub(hand.palm.clone().applyQuaternion(turn));
	const { far, whole, out, elbow } = bent(wrist);

	const y = elbow.clone().normalize().negate();
	const x = new Vector3().crossVectors(y, out.clone().negate()).normalize();
	const aim = frame(x, y, new Vector3().crossVectors(x, y)).multiply(hang);
	const over = Math.acos(
		clamp((upper ** 2 + fore ** 2 - far ** 2) / (2 * upper * fore), -1, 1),
	);
	const hinge = X.clone().applyQuaternion(inverse(hang));
	const elbowTurn = all(
		new Quaternion().setFromAxisAngle(hinge, over - Math.PI),
		new Quaternion().setFromUnitVectors(lower, down),
	);
	const wristTurn = inverse(aim.clone().multiply(elbowTurn)).multiply(turn);
	// The forearm takes half of what the hand is turned about it.
	const spin =
		2 *
		Math.atan2(
			new Vector3(wristTurn.x, wristTurn.y, wristTurn.z).dot(lower),
			wristTurn.w,
		);
	const round = Math.atan2(Math.sin(spin), Math.cos(spin));
	const armLocal = inverse(shoulderWorld).multiply(aim);
	const uSpin =
		2 *
		Math.atan2(
			new Vector3(armLocal.x, armLocal.y, armLocal.z).dot(down),
			armLocal.w,
		);
	const uRound = Math.atan2(Math.sin(uSpin), Math.cos(uSpin));
	const turns = new Map<string, Quaternion>([
		[`${side}_shoulder`, shoulderTurn ?? bones.own(`${side}_shoulder`).clone()],
		[`${side}_arm`, armLocal],
		[
			`${side}_arm_twist`,
			new Quaternion().setFromAxisAngle(down, -0.5 * uRound),
		],
		[`${side}_elbow`, elbowTurn],
		[
			`${side}_forearm_twist`,
			new Quaternion().setFromAxisAngle(lower, round / 2),
		],
		[`${side}_forearm_wrist`, new Quaternion().setFromAxisAngle(lower, round)],
		[`${side}_hand`, wristTurn],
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
const DEG = Math.PI / 180;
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
