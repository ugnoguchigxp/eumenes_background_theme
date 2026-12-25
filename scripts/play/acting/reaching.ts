/** A hand that is free works what stands there: it presses a switch or a lever, or draws a door open and shuts it. */
import { Matrix4, Quaternion, Vector3 } from "three";
import type { PersonNow } from "../../../src/play";
import type { Around, Grip, Hold, Working } from "../../../src/player";
import { followed } from "../../../src/props/made";
import { arm, laid, type Touch } from "./arms";
import type { Built } from "./built";
import { type Lifting, lifting, REACHING, touched } from "./lifting";
import type { Side } from "./people";
import { type Bones, clamp, eased } from "./turns";
import { type Using, using } from "./using";

type Use = NonNullable<PersonNow["use"]>;
export type Reaching = {
	use: Using;
	side: Side;
	/** How they get near to it, and how high up that is. */
	plan: Lifting;
	high: number;
	/** Lays their arm so that the hand is on it, or on its way there or back. */
	lay(bones: Bones): void;
};

/** The same place for the other hand: it closes round a bar from the other side. */
function mirrored(grip: Working): Working {
	const { palm, into, about } = grip;
	if (about === undefined) return grip;
	const across = palm.map((at, i) => at + into[i]! * about);
	return {
		...grip,
		palm: across as never as Grip["palm"],
		into: into.map((it) => (it ? -it : 0)) as never as Grip["into"],
	};
}
/** The hand whose palm looks that way, if it does not close round a bar from either side, or that is on the side where it is; the right one if it is all the same. */
function nearer({ palm, into, about }: Working, place: Matrix4): Side {
	const looks = new Vector3(...into).transformDirection(place).x;
	if (about === undefined && Math.abs(looks) > 0.3)
		return looks > 0 ? "right" : "left";
	return new Vector3(...palm).applyMatrix4(place).x > 0.06 ? "left" : "right";
}

/** Metres over it by which the hand comes and goes: from under a table's edge it would come through that. */
const OVER = 0.13;
/** How far fingers are bent that press something. */
const PRESSES = 0.35;
/** Metres from the middle of a palm to the tip of its forefinger. */
const FINGER = 0.1;
/** From the last joint of a finger to its tip, as a part of the bone before that. */
const TIP = 0.95;

/** `there`: how the thing stands, in their own frame. `holding`: the hand that has something, and is not free. */
export function reaching(
	built: Built,
	{ how, what, lies, much = 0, ...now }: Use,
	there: Matrix4,
	around: Around,
	{
		holding,
		planned,
		groundAt,
	}: {
		holding: Side | undefined;
		/** What has been planned for the same before. */
		planned(key: string, make: () => Lifting): Lifting;
		groundAt(x: number, z: number): number;
	},
): Reaching {
	const { works } = around.prop(what);
	if (!works) throw new RangeError(`nobody can ${how} ${what}`);
	const shuts = how === "close";
	const draws = shuts || how === "open";
	// (A hand goes with a door for a part of the way only.)
	const far = (much: number) =>
		draws ? (shuts ? 1 - followed(1 - much) : followed(much)) : much;
	const goes = far(much);
	const first = works(shuts ? 1 : 0, shuts);
	const side = holding
		? holding === "left"
			? "right"
			: "left"
		: nearer(first, there);
	const own = (it: Working) => (side === "left" ? mirrored(it) : it);
	const use = using({ how, what, ...now });
	const from = own(first);
	const at = new Vector3(...from.palm).applyMatrix4(there);
	const plan = planned(`${how} ${side}`, () => {
		// (As it lies before them. The palm is behind the tips by the length of a finger.)
		const turned = (it: Grip["palm"]) =>
			new Vector3(...it).transformDirection(there).toArray();
		const reached = (grip: Working): Hold => {
			const along = turned(grip.along);
			const palm = new Vector3(...grip.palm).applyMatrix4(there);
			palm.sub(at);
			if (grip.tips) palm.addScaledVector(new Vector3(...along), -FINGER);
			const hand = { ...grip, palm: palm.toArray(), into: turned(grip.into) };
			return { [side]: { ...hand, along }, thick: 0 };
		};
		return lifting(built, at.z, new Quaternion(), reached(from), groundAt, {
			raised: true,
			aside: at.x,
			leans: true,
			closed: !!lies?.closed,
			further: reached(own(works(far(shuts ? 0 : 1), shuts))),
		});
	});
	return {
		use,
		side,
		plan,
		high: at.y,
		lay(bones) {
			const grip = own(works(goes, shuts));
			const off = 0.05 * (1 - eased(use.much, 0.6, 1));
			const to = touched(grip, there, off);
			to.palm.y += OVER * (1 - eased(use.much, 0.45, 0.95));
			const manner = {
				...REACHING,
				aside: 30,
				firm: 1,
				curl: grip.tips ? PRESSES : 1,
			};
			const goal = grip.tips ? tipped(bones, built, side, to, manner) : to;
			// (The hand goes there from where it is; were it the joints that went, an arm could go round the other way.)
			const way = between(handAt(bones, built, side), goal, use.much);
			const { turns } = arm(bones, built, side, way, manner);
			laid(bones, turns, clamp(use.much / 0.55));
		},
	};
}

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

/** Where the palm has to be for the tip of the forefinger to be where it is said that the palm is. */
function tipped(
	bones: Bones,
	built: Built,
	side: Side,
	to: Touch,
	manner: Parameters<typeof arm>[4],
): Touch {
	const names = ["arm", "elbow", "forearm_twist", "hand"].map(
		(name) => `${side}_${name}`,
	);
	const finger = [1, 2, 3].map((k) => `${side}_hand_index_${k}`);
	const kept = [...names, ...finger].map(
		(name) => [name, bones.own(name).clone()] as const,
	);
	const palm = to.palm.clone().addScaledVector(to.along!, -FINGER);
	for (let round = 0; round < 8; round++) {
		const { turns } = arm(bones, built, side, { ...to, palm }, manner);
		laid(bones, turns, 1);
		const [before, last] = [bones.at(finger[1]!), bones.at(finger[2]!)];
		const tip = last.clone().addScaledVector(last.clone().sub(before), TIP);
		palm.add(to.palm).sub(tip);
	}
	for (const [name, turn] of kept) bones.turns.set(name, turn);
	return { ...to, palm };
}
