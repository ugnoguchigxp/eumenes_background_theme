/**
 * A blade against somebody: held before them, brought down on them from over the head, and laid across to keep another
 * off. It comes down as far as whom it is for, and no further: its point goes by before them.
 */
import { type Matrix4, Quaternion, Vector3 } from "three";
import { BLOWS, MEETS } from "../../../src/play/blows";
import type { Grip, Used } from "../../../src/player";
import { arm, laid } from "./arms";
import type { Built } from "./built";
import type { Opponent } from "./fighting";
import { setApart } from "./footwork";
import type { Side } from "./people";
import { sideOf } from "./poses";
import { thumb, turnedBy } from "./single";
import type { FootNow } from "./steps";
import { about, all, type Bones, clamp, eased, span, X, Y } from "./turns";
import type { Placed, Using } from "./using";

export type Bladed = "ready" | "slash" | "parry";
export const isBladed = (how: string): how is Bladed =>
	how === "ready" || how === "slash" || how === "parry";
const { lands } = BLOWS.slash;
/** Seconds in which a blade comes down. */
const FALLS = 0.2;

/** How far they are with a cut, or with keeping one off. */
export function crossed({
	how,
	since,
	long,
}: {
	how: "slash" | "parry";
	since: number;
	long: number;
}): Pick<Using, "much" | "back" | "goes" | "looks" | "bends"> {
	const none = { when: 0, knees: 0, back: 0 };
	if (how === "parry") {
		const much = eased(since, 0, MEETS) * (1 - span(since, long - 1.05, long));
		const jolt =
			eased(since, MEETS, MEETS + 0.07) *
			(1 - eased(since, MEETS + 0.07, 0.95));
		return {
			much,
			back: 0,
			goes: jolt,
			looks: much,
			bends: { ...none, knees: 0.35 * much + 0.12 * jolt, back: 0 },
		};
	}
	const goes = clamp((since - lands + FALLS) / FALLS) ** 1.7;
	const much =
		span(since, 0, lands - FALLS) * (1 - span(since, long - 1.05, long));
	const down = goes * (1 - eased(since, long - 1, long - 0.2));
	return {
		much,
		back: eased(since, 0, lands - FALLS) * (1 - goes),
		goes,
		looks: much,
		bends: { ...none, knees: 0.12 * much + 0.3 * down, back: 0.22 * down },
	};
}

/** How a blade is turned that points one way, its edge as near to the other as it can be. */
function pointing(grip: Grip, side: Side, blade: Vector3, edge: Vector3) {
	const [b, e] = [blade.clone().normalize(), edge.clone()];
	e.addScaledVector(b, -e.dot(b)).normalize();
	const looks = new Vector3().crossVectors(b, e);
	if (side === "left") looks.negate();
	return turnedBy(grip, looks, e);
}
/** How far over its brow somebody has a blade laid across, and how far before their shoulders, of an arm's length. */
const [OVER, BEFORE] = [0.1, 0.62];
/** Metres that a point stays off whom it is for, and that the blade of whoever keeps it off is before them. */
const OFF = 0.05;
/** How near a hand comes to their shoulders for it, of an arm's length. */
const LEAST = 0.2;
const ACROSS = 0.34;

export function bladed(
	bones: Bones,
	how: Bladed,
	carried: Placed,
	{
		built,
		grip,
		side,
		used,
		use,
		other,
	}: {
		built: Built;
		grip: Grip;
		side: Side;
		used: Used;
		use: Using;
		other: Opponent | undefined;
	},
	{
		round,
		toward,
	}: Record<"round" | "toward", (a: Placed, b: Placed, t: number) => Placed>,
): Placed {
	const g = sideOf(side);
	const long = built.arm;
	const middle = bones.at("left_arm").lerp(bones.at("right_arm"), 0.5);
	const at = (out: number, up: number, ahead: number) =>
		middle.clone().add(new Vector3(g * out * long, up * long, ahead * long));
	/** From the palm to the point, as the thing lies; and how far that is. */
	const blade = new Vector3(...used.at).sub(new Vector3(...grip.palm));
	const reach = blade.length();
	/** How far ahead a point may be that is so high. */
	const most = (high: number) =>
		other ? other.at.z - other.front(high) - OFF : Infinity;
	const as = (palm: Vector3, blade: Vector3, edge: Vector3): Placed => ({
		palm,
		turn: pointing(grip, side, blade, edge),
	});
	if (how === "ready") {
		// (Whoever stands near has it before them as well, and more upright.)
		const palm = at(0.08, -0.52, 0.62);
		const left = most(palm.y + 0.6 * reach) - palm.z;
		const ahead = clamp(left / reach, 0.17, 0.83);
		const up = Math.sqrt(1 - ahead ** 2);
		return toward(
			carried,
			as(palm, new Vector3(-0.06 * g, up, ahead), new Vector3(0, -ahead, up)),
			use.much,
		);
	}
	if (how === "parry") {
		const palm = at(0.42, 0, BEFORE);
		palm.y = bones.at("head").y + (OVER + 0.16) * long - 0.05 * use.goes;
		return round(
			carried,
			as(
				palm,
				new Vector3(-g, 0.16 - 0.1 * use.goes, 0.06),
				new Vector3(0, 0.75, 0.66),
			),
			use.much,
		);
	}
	const raised = as(
		at(0.1, 0.72, 0.3),
		new Vector3(-0.12 * g, 0.62, -0.78),
		new Vector3(0, 0.78, 0.62),
	);
	const cuts = toward(
		raised,
		other?.blow === "met" ? crossing() : down(),
		use.goes,
	);
	if (other?.blow !== "met") {
		// (Out before them on its way down, but no further than whom it is for.)
		cuts.palm.z += 0.16 * long * Math.sin(Math.PI * use.goes);
		const point = blade.applyQuaternion(cuts.turn).add(cuts.palm);
		const over = Math.max(0, point.z - most(point.y));
		cuts.palm.z -= Math.min(over, cuts.palm.z - middle.z - LEAST * long);
	}
	return round(carried, cuts, use.much);

	/** Past them, and down to the other side. */
	function down() {
		return as(
			at(-0.12, -0.62, 0.74),
			new Vector3(-0.42 * g, -0.42, 0.8),
			new Vector3(-0.3 * g, -0.86, -0.4),
		);
	}
	/** On the blade that lies across there, over their brow. */
	function crossing() {
		const to = other!.at.clone();
		to.z -= ACROSS;
		to.y += 0.13;
		const palm = middle.clone();
		palm.z += Math.min(0.72 * long, to.z - middle.z - 0.42 * reach);
		palm.y += clamp(to.y - 0.1 - middle.y, -0.3 * long, 0.2 * long);
		const way = to.sub(palm).normalize();
		return as(palm, way, new Vector3(0, -way.z, way.y));
	}
}

/** Metres from the middle of the one hand to that of the other. */
const UNDER = 0.085;
/** The other hand takes hold of the handle under the first. */
export function twoHanded(
	bones: Bones,
	built: Built,
	side: Side,
	grip: Grip,
	place: Matrix4,
	much: number,
) {
	const down = thumb(grip, side === "left" ? "right" : "left").multiplyScalar(
		-1,
	);
	const palm = new Vector3(...grip.palm)
		.addScaledVector(down.normalize(), UNDER)
		.applyMatrix4(place);
	const turn = new Quaternion().setFromRotationMatrix(place);
	const into = new Vector3(...grip.into).applyQuaternion(turn);
	const along = new Vector3(...grip.along!).applyQuaternion(turn);
	// (From its own side: the palm comes to the handle from there.)
	const half = new Quaternion().setFromAxisAngle(
		down.applyQuaternion(turn),
		Math.PI,
	);
	const own = into.clone().applyQuaternion(half);
	const thick = grip.about ?? 0;
	const { turns } = arm(
		bones,
		built,
		side,
		{
			palm: palm.addScaledVector(into, thick),
			into: own,
			about: thick,
			along,
		},
		{ aside: 46, curl: 1, along, firm: 1, low: 0.7 },
	);
	laid(bones, turns, much);
}

/** Feet apart for it, the one on the other side of the blade ahead. */
export function bladedFeet(
	feet: Record<Side, FootNow>,
	built: Built,
	{
		how,
		since,
		long,
		side,
	}: { how: Bladed; since: number; long: number; side: Side },
	ground: (x: number, z: number) => number,
) {
	const goes = (a: number, b: number) =>
		Math.min(eased(since, a, b), eased(long - since, a, b));
	const fore: Side = side === "left" ? "right" : "left";
	const [ahead, back] = {
		ready: [0.2, -0.2],
		slash: [0, 0.34],
		parry: [0, -0.24],
	}[how] as [number, number];
	const parts = {
		[fore]: ahead ? goes(0, 0.36) : 0,
		[side]:
			how === "slash"
				? Math.min(
						eased(since, lands - 0.42, lands),
						eased(long - since, 0.1, 0.6),
					)
				: how === "parry"
					? goes(0.02, 0.36)
					: goes(0.32, 0.72),
	} as Record<Side, number>;
	const steps = {
		[fore]: { out: 0.03, ahead },
		[side]: { out: 0.05, ahead: back, round: how === "slash" ? 0 : 24 },
	} as Record<Side, { out: number; ahead: number; round?: number }>;
	return setApart(feet, built, steps, parts, ground);
}
/** Turns them for it, before their legs are set under them: the side that the blade is on goes back, and comes round with a cut. */
export function wound(bones: Bones, side: Side, how: Bladed, use: Using) {
	const g = sideOf(side);
	const round =
		how === "slash" ? 16 * use.back - 30 * use.goes * use.much : 14 * use.much;
	bones.hips.z += how === "slash" ? 0.13 * use.goes * use.much : 0;
	bones.add("hips", about(Y, g * 0.4 * round));
	for (const name of ["spine_1", "spine_2", "spine_3"])
		bones.add(
			name,
			all(
				about(Y, (g * 0.6 * round) / 3),
				about(X, -(4 * use.back) + (how === "parry" ? -2 * use.much : 0)),
			),
		);
}
