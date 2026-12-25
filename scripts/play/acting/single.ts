/** Things that one hand has: how the hand is turned says how they are, before somebody or at the end of a hanging arm. */
import { Matrix4, type Quaternion, Vector3 } from "three";
import type { V } from "../../../src/algorithms/vector";
import type { Grip, Hold } from "../../../src/player";
import type { Built } from "./built";
import type { Side } from "./people";
import { about, type Bones, frame, inverse, X, Y } from "./turns";

/** The hand that has a thing, if it is one alone. */
export const handOf = ({ left, right }: Hold): Side | undefined =>
	left && right ? undefined : left ? "left" : "right";

/** Fingers that point one way as far as they can from a palm that looks another, as three ways square to each other. */
function hand(points: Vector3, looks: Vector3) {
	const fingers = points.clone().addScaledVector(looks, -points.dot(looks));
	fingers.normalize();
	const side = new Vector3().crossVectors(fingers, looks);
	return frame(fingers, looks, side);
}
/** How a thing is turned while the hand that has it looks one way and points another. */
export const turnedBy = (
	{ into, along }: Grip,
	looks: Vector3,
	points: Vector3,
) =>
	hand(points, looks).multiply(
		inverse(hand(new Vector3(...along!), new Vector3(...into))),
	);

const lefts = new WeakMap<Hold, Hold>();
/**
 * How the left hand has what is made for the right one. A handle it has from the other side, so that the head of a hammer
 * is over its thumb as well and the edge of a knife under its fingers. Of all else it has the same place, with its fingers
 * coming from the other side: just as somebody gets it whom the other faces. The same thing gets the same answer.
 */
export function leftHand(grips: Hold): Hold {
	const { right, ...rest } = grips;
	const { palm, into, along, about = 0, ...grip } = right!;
	const turned = (it: V) => it.map((much) => (much ? -much : 0)) as never as V;
	const made: Hold = lefts.get(grips) ?? {
		...rest,
		left: grips.hangs
			? {
					...grip,
					palm: palm.map((at, i) => at + into[i]! * about) as never as V,
					into: turned(into),
					along: along!,
					about,
				}
			: { ...grip, palm, into, along: turned(along!), about },
	};
	lefts.set(grips, made);
	return made;
}
/** So high up is the hand, if the shoulder allows it: what hangs under it goes over a counter. */
const OVER = 1.13;
/** The middle of a handle where the hand is, and which way it goes. */
export function handleOf(grips: Hold) {
	const { palm, into, along, about = 0 } = (grips.right ?? grips.left)!;
	const way = new Vector3(...into);
	return {
		axis: new Vector3(...along!).cross(way).normalize(),
		middle: new Vector3(...palm).addScaledVector(way, about / 2),
	};
}
/**
 * What has a handle, turned `part` of half a turn in the hand that has it: that goes by the handle, and the hand stays as
 * it is. So it is handed over with its edge to whoever gives it, and laid down on the side that it lies on.
 */
export function rolled(grips: Hold, part: number): Matrix4 {
	const { axis, middle } = handleOf(grips);
	return new Matrix4()
		.makeRotationAxis(axis, Math.PI * part)
		.setPosition(middle)
		.multiply(new Matrix4().setPosition(middle.clone().negate()));
}

/** Which way the thumb is on what the hand has: to the end of a handle that is used. */
export function thumb({ into, along }: Grip, side: Side) {
	const way = new Vector3(...along!).cross(new Vector3(...into));
	return side === "left" ? way.negate() : way;
}

/** How the hand is while its owner stands and has a thing in it: where the palm is, where it looks and where it points. */
export function carriedSo(
	bones: Bones,
	built: Built,
	side: Side,
	hangs: boolean | "low",
	over = false,
): { palm: Vector3; looks: Vector3; points: Vector3 } {
	const g = side === "left" ? 1 : -1;
	if (hangs) {
		// (What is long points at the ground before them, and a little aside.)
		const points = new Vector3(0, -1, -0.24).normalize();
		const looks = new Vector3(-g, 0, 0);
		if (hangs === "low")
			for (const way of [points, looks])
				way.applyQuaternion(about(X, 22)).applyQuaternion(about(Y, g * 12));
		return {
			// (Hardly less stretched than an arm that has nothing.)
			palm: bones
				.at(`${side}_hand`)
				.addScaledVector(points, built.hands[side].palm.length())
				.add(new Vector3(g * 0.015, 0.02, 0.03)),
			looks,
			points,
		};
	}
	const [upper, fore] = [
		["arm", "elbow"],
		["elbow", "hand"],
	].map(([a, b]) =>
		bones.rest(`${side}_${a}`).distanceTo(bones.rest(`${side}_${b}`)),
	) as [number, number];
	if (over) {
		const palm = bones.at(`${side}_arm`);
		const high = Math.min(OVER, palm.y - 0.3 * upper);
		palm.add(new Vector3(g * 0.05, -0.84 * upper, 0.84 * fore));
		palm.y = Math.max(palm.y, high);
		return {
			palm,
			looks: new Vector3(0, -1, 0),
			points: new Vector3(-0.3 * g, 0, 1).normalize(),
		};
	}
	return {
		palm: bones
			.at(`${side}_arm`)
			.add(new Vector3(g * 0.01, -0.86 * upper, fore + 0.02)),
		looks: new Vector3(-g, 0, -0.35).normalize(),
		points: new Vector3(-0.35 * g, 0, 1).normalize(),
	};
}
/** Where the middle of a thing is, turned so, with the hand there. */
export const middleBy = ({ palm }: Grip, turn: Quaternion, hand: Vector3) =>
	hand.clone().sub(new Vector3(...palm).applyQuaternion(turn));
