/**
 * Handing a thing to somebody whom they face, and taking it from them: how far each part of them is with it, and where
 * the two meet. A thing that is the wrong way round for somebody is held here too, with the hands the other way about.
 */
import { Matrix4, Vector3 } from "three";
import type { V } from "../../../src/algorithms/vector";
import type { PersonNow } from "../../../src/play";
import type { Around, Grip, PropDrawn } from "../../../src/player";
import { arm } from "./arms";
import type { Built } from "./built";
import { stood } from "./legs";
import { crouched, HOLDING, leastBent, touched } from "./lifting";
import { sides, type Side } from "./people";
import type { FootNow } from "./steps";
import { Bones, clamp, mix, span, Y } from "./turns";

type Hands = NonNullable<PersonNow["hands"]>;
type Grips = PropDrawn["grips"];

/** Half a turn about the way up: what makes of a thing the right way round one that is the wrong way round. */
export const ROUND = new Matrix4().makeRotationY(Math.PI);
const turnedRound = ({
	palm: [x, y, z],
	into: [a, b, c],
	...grip
}: Grip): Grip => ({
	...grip,
	palm: [-x, y, -z],
	into: [-a, b, -c],
});
const turned = new WeakMap<Grips, Grips>();
/**
 * The grips of a thing that is the wrong way round, as if it were not: each hand has the grip of the other. The same
 * thing gets the same answer, so that what is worked out for it is worked out once.
 */
export function mirrored(grips: Grips): Grips {
	const made = turned.get(grips) ?? {
		...grips,
		left: turnedRound(grips.right),
		right: turnedRound(grips.left),
	};
	turned.set(grips, made);
	return made;
}

export type Handing = {
	gives: boolean;
	/** How far they lean to where the two meet, and how much their hands go for the thing. */
	lean: number;
	reach: number;
	/** Metres that their hands are still off it, or off it again. */
	off: number;
	/** Of whoever gives, how far the thing has gone to where the two meet; of the other, how far it has come from there. */
	way: number;
	/** How far the hands of whoever takes it have come from under the other's to the grips. */
	slid: number;
	/** How much of its weight they lean back against, how far their hands are taken, and how much they look at it. */
	full: number;
	busy: number;
	looks: number;
	/** How far what they look at has gone from the thing as they hold it to the thing as others see it. */
	away: number;
};

/** It changes hands at half of the time, while it stands still where the two meet. */
export function handed({ act, how }: Hands): Handing {
	// (The breast goes ahead of the hands, or the arms would not reach on the way.)
	const lean = span(how, 0, 0.4) * (1 - span(how, 0.68, 1));
	const looks = 0.85 * span(how, 0, 0.25) * (1 - span(how, 0.75, 1));
	return act === "give"
		? {
				gives: true,
				lean,
				looks,
				way: span(how, 0.04, 0.47),
				slid: 0,
				reach: 1 - span(how, 0.62, 1),
				off: 0.11 * span(how, 0.5, 0.7),
				// (What goes out to the other is no longer leant back against.)
				full: 1 - span(how, 0, 0.3),
				busy: 1 - span(how, 0.72, 1),
				away: span(how, 0.6, 1),
			}
		: {
				gives: false,
				lean,
				looks,
				way: span(how, 0.55, 0.92),
				slid: span(how, 0.58, 0.82),
				reach: span(how, 0.02, 0.47),
				off: 0.11 * (1 - span(how, 0.2, 0.48)),
				full: span(how, 0.52, 0.86),
				busy: span(how, 0, 0.3),
				away: 1 - span(how, 0, 0.35),
			};
}

/** How high the middle of what is handed over is, for each metre that the eyes of the two are high. */
const HIGH = 0.69;
/**
 * Where on the stage the middle of the thing is when it changes hands: between the two, nearer to the lower as the
 * heights of their eyes are to each other, so that either of them finds the very same place.
 */
export function meeting(
	{ eyes }: Pick<Built, "eyes">,
	{ at: [x, z], hands }: PersonNow,
	around: Around,
) {
	const other = around.seen(hands!.with);
	const theirs = other.y - around.groundAt(other.x, other.z);
	// (However they differ, neither has it in their belly.)
	const part = clamp(eyes / (eyes + theirs), 0.37, 0.63);
	const [mx, mz] = [mix(x, other.x, part), mix(z, other.z, part)];
	// (Mostly as high as suits the lower of the two.)
	const both = (2 * eyes * theirs) / (eyes + theirs);
	return new Vector3(mx, around.groundAt(mx, mz) + HIGH * both, mz);
}

/** Metres that the hands of whoever takes a thing are from those of whoever still has it. */
const BESIDE = 0.07;
/** Metres from the middle of a thing to a palm under it, at the least: two hands have room there side by side. */
const APART = 0.045;
/**
 * Where the hands of whoever takes a thing get hold of it at first: a little down from the grips, or towards its middle
 * under it, and a little to their own side, which is +z of the thing as it is held.
 */
function under({ palm, into, ...grip }: Grip): Grip {
	const way = new Vector3(...into);
	// Straight down, as far as the skin goes that way.
	const down = Y.clone().negate().addScaledVector(way, way.y);
	const flat = 1 - Math.min(1, down.length() / 0.6);
	down.x -= Math.sign(palm[0]) * flat;
	down.normalize();
	const to = new Vector3(...palm)
		.addScaledVector(down, BESIDE)
		// (Along a round thing a straight way leaves it: a little in again.)
		.addScaledVector(way, 0.01 * (1 - flat));
	// (Of something small they take hold nearer to themselves instead.)
	const near = Math.min(APART, Math.abs(palm[0]));
	const lost = flat * Math.max(0, near - to.x * Math.sign(palm[0]));
	to.x += Math.sign(palm[0]) * lost;
	to.z += 0.03 + lost;
	return { ...grip, palm: to.toArray() as unknown as V, into };
}
const between = (a: Grip, b: Grip, t: number): Grip => {
	const of = (from: V, to: V) =>
		new Vector3(...from).lerp(new Vector3(...to), t);
	return {
		...b,
		palm: of(a.palm, b.palm).toArray() as unknown as V,
		into: of(a.into, b.into).normalize().toArray() as unknown as V,
	};
};
/** Where the hands of whoever takes it are on it, `slid` of the way from where they took hold to the grips. */
export function taking(grips: Grips, slid: number): Grips {
	if (slid >= 1) return grips;
	return {
		...grips,
		left: between(under(grips.left), grips.left, slid),
		right: between(under(grips.right), grips.right, slid),
	};
}

/** How the arms go while they reach to each other: the elbows nearer than when they carry. */
export const offering = (aside: number, lean: number) => ({
	...HOLDING,
	aside: mix(aside, 30, lean),
});

/** How much they have to bend for both hands to get to the thing where it changes hands, without their arms straight. */
export function leant(
	built: Built,
	grips: Grips,
	middle: Vector3,
	feet: Record<Side, FootNow>,
) {
	const place = new Matrix4().setPosition(middle);
	const stretched = (much: number) => {
		const bones = new Bones(built, built.idle.at(0));
		const bent = crouched(bones, built, { knees: KNEES, back: 1 }, much, 0);
		stood(bones, built, feet, bent);
		return Math.max(
			...sides.map(
				({ side }) =>
					arm(bones, built, side, touched(grips[side], place), HOLDING).far,
			),
		);
	};
	return leastBent(stretched, ENOUGH);
}
/** How much the knees give for what the back does: one bows to hand something over, and does not squat. */
export const KNEES = 0.35;
/** How straight an arm may be that reaches to hand something over. */
const ENOUGH = 0.95;
