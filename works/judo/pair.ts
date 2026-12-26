/** Two who have hold of each other: where hands grip, and in which order the two are put together. */
import { Quaternion, Vector3 } from "three";
import {
	bodied,
	type Hand,
	type Now,
	type Place,
	type Posed,
	type V,
} from "../../film/fighting/body";
import { balanced, type Shift } from "../../film/fighting/balance";
import { writing } from "../../film/fighting/writing";
import type { Built } from "../../scripts/play/acting/built";

/** Where a place that goes along with one of somebody's bones is on the stage; `off`: from its joint, as they stand upright. */
export const goesWith = ({ bones, root }: Posed, bone: string, off: V) =>
	bones
		.carried(bone, bones.rest(bone).add(new Vector3(...off)))
		.applyMatrix4(root);
/** A way as somebody's breast is turned: to their left, up, ahead. */
const breastWay = ({ bones, root }: Posed, way: V) =>
	new Vector3(...way)
		.applyQuaternion(bones.turn("spine_3"))
		.applyQuaternion(new Quaternion().setFromRotationMatrix(root));
export const onOther =
	(bone: string, off: V): Place =>
	({ other }) =>
		goesWith(other, bone, off);

/** So far from one of the other's joints, by the ways of the stage. */
export const near =
	(bone: string, off: V): Place =>
	({ other: { bones, root } }) =>
		bones
			.at(bone)
			.applyMatrix4(root)
			.add(new Vector3(...off));
/**
 * The right arm of whoever goes down is drawn up towards the shoulder of the hand that has its sleeve; `up`: how much of
 * that is straight up, so that it does not lie over their face.
 */
export const drawnUp =
	(up = 0): Place =>
	({ own, other }) => {
		const [from, to] = [
			own.bones.at("right_arm").applyMatrix4(own.root),
			other.bones.at("left_arm").applyMatrix4(other.root),
		];
		const way = to.sub(from);
		const far = way.length();
		way
			.normalize()
			.lerp(new Vector3(0, 1, 0), up)
			.normalize();
		return from.addScaledVector(way, Math.min(0.6, far - 0.24));
	};
/** The hips are where they have to be for a place of one's own to lie on that place of the other's. */
export const borneBy =
	(place: Place, bone: string, off: V): Place =>
	(now) =>
		place(now)
			.sub(goesWith(now.own, bone, off))
			.add(goesWith(now.own, "hips", [0, 0, 0]));
/** A foot in the air: from the joint of its hip, as the hips are turned; outwards, up and ahead in legs' lengths. */
export const hung =
	(side: "left" | "right", [out, up, ahead]: V): Place =>
	({ own: { bones, root } }) => {
		const [hip, knee, foot] = ["leg", "knee", "foot"].map((it) =>
			bones.rest(`${side}_${it}`),
		) as [Vector3, Vector3, Vector3];
		return new Vector3(side === "left" ? out : -out, up, ahead)
			.multiplyScalar(hip.distanceTo(knee) + knee.distanceTo(foot))
			.applyQuaternion(bones.turn("hips"))
			.add(bones.at(`${side}_leg`))
			.applyMatrix4(root);
	};

/** Cloth is between the fingers and the palm. */
const GRIPS = 2.9;
/** The right hand on the other's left lapel, as high as their breast: `off` as from there. */
export const lapel = ([x, y, z]: V = [0, 0, 0]): Hand => ({
	at: onOther("spine_3", [0.075 + x, 0.09 + y, 0.155 + z]),
	into: ({ other }) => breastWay(other, [-1, -0.15, -0.1]),
	along: ({ other }) => breastWay(other, [-0.1, 0.35, -1]),
	aside: 28,
	low: 1.4,
	curl: GRIPS,
});
/** So far from the middle of an arm a palm is that holds its sleeve. */
const SLEEVE = 0.05;
/**
 * Where a hand is that holds the sleeve of the other's right arm, or the left. `down`: metres below the elbow; `off`: to
 * which side of that arm it is, as one's own breast sees it. Without that it is on the outside.
 */
function sleeved(
	{ own, other }: Now,
	of: "left" | "right",
	down: number,
	off?: V,
) {
	const mine = of === "right" ? "left" : "right";
	const at = (one: Posed, bone: string) =>
		one.bones.at(bone).applyMatrix4(one.root);
	const [elbow, hand, shoulder] = [
		at(other, `${of}_elbow`),
		at(other, `${of}_hand`),
		at(own, `${mine}_arm`),
	];
	const limb = hand.clone().sub(elbow).normalize();
	const on = elbow.clone().addScaledVector(limb, down);
	const out = off
		? breastWay(own, off)
		: shoulder
				.sub(on)
				.normalize()
				.addScaledVector(
					breastWay(other, [of === "right" ? -1 : 1, -0.2, 0]),
					0.9,
				);
	out.addScaledVector(limb, -out.dot(limb)).normalize();
	return { on, out, limb };
}
export const sleeve = (of: "left" | "right", down = 0.02, off?: V): Hand => ({
	at: (now) => {
		const { on, out } = sleeved(now, of, down, off);
		return on.addScaledVector(out, SLEEVE);
	},
	into: (now) => sleeved(now, of, down, off).out.negate(),
	along: (now) => {
		const { out, limb } = sleeved(now, of, down, off);
		// (From below, and towards the elbow: the same way whatever becomes of the two.)
		return new Vector3()
			.crossVectors(limb, out)
			.multiplyScalar(of === "right" ? -1 : 1)
			.addScaledVector(limb, -0.8);
	},
	aside: 30,
	low: 1.2,
	curl: GRIPS,
});

export type Writer = Pick<ReturnType<typeof writing>, "plain" | "step">;
/** What both do from the moment they have hold of each other. `long`: seconds. `lands`: when the back of the thrown one is on the mat, or his feet are (`onFeet`). */
export type Throw = {
	name: string;
	/** How the other is brought off his balance, and the throw itself, in one line each; and when the one ends. */
	breaks: string;
	says: string;
	sets: number;
	long: number;
	/** When whoever throws puts a foot down. */
	steps: readonly number[];
	/** When whoever throws has begun to turn in, and when nothing holds the other up any more. */
	enters: number;
	lifts: number;
	/** When he who throws is down on his own back. */
	sits?: number;
	lands: number;
	/** From when until when the thrown one is off his balance for good, and goes where the other lets him; and is in the air. */
	lost: readonly [from: number, to: number];
	flies?: readonly [from: number, to: number];
	onFeet?: true;
	/** Trunk and legs of white go by where blue is; without this blue's go by white. */
	blueLeads?: true;
	write(white: Writer, blue: Writer): void;
};

export function paired(whiteBuilt: Built, blueBuilt: Built, thrown: Throw) {
	const [w, b] = [writing("left"), writing("left")];
	thrown.write(w, b);
	const tracks = { white: w.tracks(), blue: b.tracks() };
	const { blueLeads } = thrown;
	function put([whiteShift, blueShift]: readonly [Shift, Shift]) {
		const white = bodied(whiteBuilt, tracks.white, 1, {
			shift: whiteShift,
			...(blueLeads && {
				other: (second: number) => blue.trunk(second),
				otherShift: blueShift,
			}),
		});
		const blue = bodied(blueBuilt, tracks.blue, -1, {
			shift: blueShift,
			...(!blueLeads && { other: white.trunk, otherShift: whiteShift }),
		});
		return (second: number) => {
			const one = white.begun(second, blue.faceAt(second));
			const other = blue.begun(second, white.faceAt(second));
			// Right hands hold a breast, left hands an arm: that has to be where it is by then.
			other.arm("right", one);
			one.arm("right", other);
			one.arm("left", other);
			other.arm("left", one);
			return { white: one, blue: other };
		};
	}
	const { long, lost, flies, lands } = thrown;
	const shifts = balanced(
		(both) => {
			const at = put(both);
			return (second) => {
				const { white, blue } = at(second);
				return [white, blue];
			};
		},
		{
			long,
			holds: [0, lands],
			lost,
			...(flies && { flies }),
		},
	);
	return { tracks, shifts, put, at: put(shifts) };
}
