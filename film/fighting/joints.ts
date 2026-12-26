/** How far wrists and ankles go against what they hang on, and a hand that is really closed. Whatever is asked of them, no joint goes past where a person's ends. */
import { Quaternion, Vector3 } from "three";
import type { Built } from "../../scripts/play/acting/built";
import type { Side } from "../../scripts/play/acting/people";
import {
	type Bones,
	clamp,
	eased,
	inverse,
	mix,
	within,
} from "../../scripts/play/acting/turns";

const DEG = 180 / Math.PI;
/** Degrees that a joint goes to either side of `middle`: it goes ever more stiffly from two thirds of that on. */
type Range = { ends: number; middle?: number };
const held = (degrees: number, { ends, middle = 0 }: Range) =>
	middle + within(degrees - middle, ends, 0.65);

/** A turn in two: degrees round the limb itself, which come first, and the bend after that, as an axis so many degrees long. */
function parted(turn: Quaternion, limb: Vector3) {
	const { x, y, z, w } = turn;
	const spin = 2 * Math.atan2(new Vector3(x, y, z).dot(limb), w);
	const own = Math.atan2(Math.sin(spin), Math.cos(spin));
	const back = new Quaternion().setFromAxisAngle(limb, -own);
	const bend = turn.clone().multiply(back);
	const flat = new Vector3(bend.x, bend.y, bend.z);
	const sine = flat.length();
	const angle = 2 * Math.atan2(sine, Math.abs(bend.w)) * Math.sign(bend.w || 1);
	if (sine > 1e-6) flat.multiplyScalar((angle * DEG) / sine);
	return { spun: own * DEG, flat };
}

/**
 * The same turn within what the joint allows: round two axes that lie across the limb, and round the limb itself. The
 * last comes first, as a forearm turns before the wrist does.
 */
function kept(
	turn: Quaternion,
	limb: Vector3,
	axes: readonly (readonly [axis: Vector3, range: Range])[],
	round: Range,
) {
	const { spun, flat } = parted(turn, limb);
	// (Right round either way is the same: near there it is let go of, or it would spring from one end to the other.)
	const back = 1 - eased(Math.abs(spun), 125, 180);
	const about = (axis: Vector3, angle: number) =>
		new Quaternion().setFromAxisAngle(axis, angle);
	const now = new Vector3();
	for (const [axis, range] of axes)
		now.addScaledVector(axis, held(flat.dot(axis), range));
	const much = now.length();
	return (
		much > 1e-6 ? about(now.divideScalar(much), much / DEG) : about(limb, 0)
	).multiply(about(limb, (held(spun, round) * back) / DEG));
}

/** Degrees that a foot goes against its shin: down and up, over to its edges, and in and out. */
export const ANKLE = {
	down: { ends: 39, middle: 11 },
	over: { ends: 20 },
	out: { ends: 16 },
} as const;
/** Along the shin, and the axes that a foot goes down and over round. `rest`: from the knee to the ankle. */
function shin(rest: Vector3) {
	const limb = rest.clone().normalize();
	const x = new Vector3(1, 0, 0);
	x.addScaledVector(limb, -x.dot(limb)).normalize();
	return { limb, x, z: new Vector3().crossVectors(x, limb).normalize() };
}
/** A foot against its shin, as it is asked for. */
export function ankled(rest: Vector3, asked: Quaternion) {
	const { limb, x, z } = shin(rest);
	return kept(
		asked,
		limb,
		[
			[x, ANKLE.down],
			[z, ANKLE.over],
		],
		ANKLE.out,
	);
}
/** And how it is by then. */
export function ankleOf(rest: Vector3, turn: Quaternion) {
	const { limb, x, z } = shin(rest);
	const { spun, flat } = parted(turn, limb);
	return { down: flat.dot(x), over: flat.dot(z), out: spun };
}

/**
 * A hand against its forearm. `closed`: how much of a fist it is, 0 to 1; behind a fist the wrist is straight. `limp`:
 * how far it only hangs there, a little bent, whatever is asked of it.
 */
export function wristed(
	bones: Pick<Bones, "rest">,
	{ hands }: Pick<Built, "hands">,
	side: Side,
	asked: Quaternion,
	closed: number,
	limp: number,
) {
	const { across, faces } = hands[side];
	const limb = bones
		.rest(`${side}_hand`)
		.sub(bones.rest(`${side}_elbow`))
		.normalize();
	const over = across.clone().addScaledVector(limb, -across.dot(limb));
	over.normalize();
	const aside = new Vector3().crossVectors(limb, over).normalize();
	if (aside.dot(faces) < 0) aside.negate();
	const turn = kept(
		asked,
		limb,
		[
			[over, { ends: mix(52, 9, closed) }],
			[aside, { ends: mix(22, 9, closed) }],
		],
		{ ends: 88 },
	);
	return turn.slerp(new Quaternion().setFromAxisAngle(over, HANGS / DEG), limp);
}

/** Degrees that a hand is bent which nobody holds. */
const HANGS = 16;

/** How much of a fist fingers make that are bent so far. */
export const fistOf = (curl: number) => eased(curl, 1.6, 3.2);
/** Degrees that the joints of a finger bend in a fist, and how the parts of its thumb lie: on, into the palm, and over to the little finger. */
const FIST = [86, 102, 62] as const;
const THUMB = [
	[0.74, 0.5, -0.36],
	[0.5, 0.3, 0.8],
	[-0.05, -0.12, 1],
] as const;
/** Closes a hand to a fist, from however its fingers are. */
export function clenched(
	bones: Bones,
	{ hands }: Pick<Built, "hands">,
	side: Side,
	much: number,
) {
	if (much <= 0) return;
	const { across, faces, fingers } = hands[side];
	const name = (finger: string, k: number) => `${side}_hand_${finger}_${k + 1}`;
	const lay = (bone: string, turn: Quaternion) =>
		bones.turns.set(bone, bones.own(bone).slerp(turn, clamp(much)));
	for (const finger of ["index", "middle", "ring", "pinky"]) {
		// (Spread as they are at rest, they lie side by side only once they are drawn together.)
		const goes = bones.rest(name(finger, 1)).sub(bones.rest(name(finger, 0)));
		goes.addScaledVector(faces, -goes.dot(faces)).normalize();
		const own = new Vector3().crossVectors(goes, faces).normalize();
		const together = new Quaternion().setFromUnitVectors(goes, fingers);
		for (const [k, degrees] of FIST.entries()) {
			const bends = new Quaternion().setFromAxisAngle(
				k ? own : across,
				degrees / DEG,
			);
			lay(name(finger, k), k ? bends : bends.multiply(together));
		}
	}
	const little = bones
		.rest(name("pinky", 0))
		.sub(bones.rest(name("index", 0)))
		.normalize();
	const at = [0, 1, 2].map((k) => bones.rest(name("thumb", k)));
	let up = new Quaternion();
	for (const [k, [on, into, over]] of THUMB.entries()) {
		const was = at[Math.min(k, 1) + 1]!.clone().sub(at[Math.min(k, 1)]!);
		const goes = new Vector3()
			.addScaledVector(fingers, on)
			.addScaledVector(faces, into)
			.addScaledVector(little, over);
		const turn = new Quaternion().setFromUnitVectors(
			was.normalize(),
			goes.normalize(),
		);
		lay(name("thumb", k), inverse(up).multiply(turn));
		up = turn;
	}
}
