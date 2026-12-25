/**
 * What somebody's body does when something startles them: they start back with their hands up before them, or their legs
 * give way, and they sit where they stood until they get up again.
 */
import { type Quaternion, Vector3 } from "three";
import type { PersonNow } from "../../../src/play";
import { arm, laid } from "./arms";
import type { Built } from "./built";
import { type Side, sides } from "./people";
import type { FootNow } from "./steps";
import {
	about,
	all,
	type Bones,
	both,
	clamp,
	eased,
	mix,
	X,
	Y,
	Z,
} from "./turns";

type Startle = NonNullable<PersonNow["startle"]>;
/** How far each part of them is with it: 0 as they stand. */
export type Started = {
	/** Hands up before them, and the breast thrown back. */
	hands: number;
	back: number;
	/** From standing to sitting on the ground. */
	down: number;
	/** The hands on the ground behind them. */
	propped: number;
	/** Bent forward to get up. */
	fore: number;
	/** How much their face says of it. */
	face: number;
	/** How far they shrink together, and how far they are knocked aside. */
	small?: number;
	knocked?: number;
};

/** Seconds that it takes to fall, and the parts of getting up in which the hands leave the ground and the legs push. */
const FALLS = 0.75;

export function startled(startle: Startle): Started {
	const { since: t, long } = startle;
	const stays = { hands: 0, back: 0, down: 0, propped: 0, fore: 0 };
	if (startle.how === "flinch") {
		const small = eased(t, 0, 0.13) * (1 - eased(t, 0.3, long));
		const face = eased(t, 0, 0.12) * (1 - eased(t, 0.35, long));
		return { ...stays, hands: 0.42 * small, small, face };
	}
	if (startle.how === "reel") {
		// (All at once, and slowly back.)
		const knocked = eased(t, 0, 0.16) * (1 - eased(t, 0.55, long));
		return {
			...stays,
			hands: 0.3 * eased(t, 0, 0.22) * (1 - eased(t, 0.5, long)),
			back: 0.9 * eased(t, 0.02, 0.24) * (1 - eased(t, 0.6, long)),
			knocked,
			face: eased(t, 0, 0.1) * (1 - eased(t, long - 0.7, long)),
		};
	}
	if (startle.how === "back") {
		const goes = eased(t, 0.02, 0.32) * (1 - eased(t, 0.75, long));
		return {
			hands: eased(t, 0.05, 0.4) * (1 - eased(t, 0.85, long)),
			back: goes,
			down: 0,
			propped: 0,
			fore: 0,
			face: eased(t, 0, 0.2) * (1 - eased(t, long - 0.6, long)),
		};
	}
	if (startle.how === "totter" || startle.how === "stagger")
		return {
			...stays,
			face: eased(t, 0, 0.2) * (1 - eased(t, long - 0.9, long)),
		};
	// (What else is to be seen of it is in ./flat.ts and ./tumbling.ts; and of the former two in ./rocking.ts.)
	if (!("rises" in startle))
		return {
			...stays,
			hands: 0.55 * eased(t, 0, 0.3) * (1 - eased(t, 0.3, 0.8)),
			face: eased(t, 0, 0.2) * (1 - eased(t, 1, 1.7)),
		};
	const { rises } = startle;
	const up = clamp((t - rises) / (long - rises));
	return {
		// (The hands go up first, and then behind them to break the fall.)
		hands: eased(t, 0, 0.3) * (1 - eased(t, 0.3, FALLS)),
		back: eased(t, 0, 0.45) * (1 - eased(up, 0, 0.3)),
		down: eased(t, 0.1, FALLS) * (1 - eased(up, 0.18, 0.92)),
		propped: eased(t, 0.3, FALLS + 0.05) * (1 - eased(up, 0.06, 0.4)),
		fore: eased(up, 0, 0.42) * (1 - eased(up, 0.45, 1)),
		face: eased(t, 0, 0.2) * (1 - eased(up, 0, 0.5)),
	};
}

/** Bends breast and shoulders of whoever is startled for a moment, and says how their head goes with that. */
export function jolted(
	bones: Bones,
	{ small = 0, knocked = 0 }: Started,
): Quaternion {
	bones.add("spine_2", about(X, 9 * small));
	bones.add("spine_1", about(Y, -11 * knocked));
	bones.add("spine_3", about(Y, -15 * knocked).multiply(about(Z, 7 * knocked)));
	for (const { side, g } of sides)
		bones.add(`${side}_shoulder`, about(Z, g * 11 * small));
	return all(
		about(Y, -38 * knocked),
		about(Z, 13 * knocked),
		about(X, 8 * small - 9 * knocked),
	);
}

/** Of the length of a leg: how far behind their feet whoever sits there sits, and how far their feet slide away from them. */
const BEHIND = 0.42;
const SLIDES = 0.16;
/** Metres from the ground to the joints of the hips of whoever sits on it. */
const SEAT = 0.115;

/** Metres that the ground may lie lower behind them, for their hands to reach it. */
const DROP = 0.3;

/** Bends them, before their legs are turned to where their feet are, and says how: as `crouched` does for a lift. */
export function fallen(
	bones: Bones,
	{ leg }: Built,
	{ back, down, fore }: Started,
	/** How high the ground is that far before them, or behind; in their own frame. */
	groundAt: (z: number) => number,
) {
	const stands = bones.hips.clone();
	const pitch = mix(-9 * back, -24 * back, down) + 24 * fore;
	const bend = mix(-10 * back, 16, down) + 12 * fore;
	bones.add("hips", about(X, pitch));
	for (const name of ["spine_1", "spine_2", "spine_3"])
		bones.add(name, about(X, bend / 3));
	const standing = bones.at("hips").y - stands.y;
	const seat = groundAt(-BEHIND * leg) + SEAT - standing;
	bones.hips.y = mix(stands.y - 0.05 * back * (1 - down), seat, down);
	// (Not straight down, nor straight up: their knees would be in their breast.)
	bones.hips.z = stands.z - 0.05 * back - BEHIND * leg * Math.sqrt(down);
	return { deep: down, pitch, open: 12 * down };
}

/** Feet slide away from under them, and come back as they get up. */
export function slid(
	feet: Record<Side, FootNow>,
	{ leg }: Built,
	{ down }: Started,
): Record<Side, FootNow> {
	if (!down) return feet;
	return both((side, g) => {
		const foot = feet[side];
		// (One a little further than the other: nobody falls evenly.)
		const far = SLIDES * leg * (g > 0 ? 1 : 0.55) * down;
		return {
			...foot,
			ankle: foot.ankle
				.clone()
				.add(
					new Vector3(g * 0.04 * down, 0.02 * Math.sin(Math.PI * down), far),
				),
			turn: about(X, -10 * down).multiply(foot.turn),
			down: false,
		};
	});
}

/** Their arms, once their legs stand: up before them, or behind them on the ground. */
export function thrown(
	bones: Bones,
	built: Built,
	{ hands, propped }: Started,
	groundAt: (z: number) => number,
	/** The hands that have nothing. */
	free: readonly Side[] = ["left", "right"],
) {
	const long = built.arm;
	for (const side of free) {
		const g = side === "left" ? 1 : -1;
		const shoulder = bones.at(`${side}_arm`);
		if (hands > 0)
			laid(
				bones,
				arm(
					bones,
					built,
					side,
					{
						palm: shoulder
							.clone()
							.add(new Vector3(g * 0.05 * long, 0.03 * long, 0.43 * long)),
						into: new Vector3(g * 0.12, -0.18, 1).normalize(),
					},
					{
						aside: 34,
						low: 1.35,
						curl: 0.25,
						along: new Vector3(g * 0.15, 1, 0.3).normalize(),
					},
				).turns,
				hands,
			);
		if (propped <= 0) continue;
		let z = bones.at("hips").z - 0.34 * long;
		// (On a bridge there is not much behind them: then their hands are where it ends.)
		for (let i = 0; i < 40 && groundAt(z) < -DROP; i++) z += 0.01;
		laid(
			bones,
			arm(
				bones,
				built,
				side,
				{
					palm: new Vector3(
						shoulder.x + g * 0.16 * long,
						groundAt(z) + 0.012,
						z,
					),
					into: new Vector3(0, -1, 0),
				},
				{
					aside: 30,
					curl: 0.25,
					along: new Vector3(g * 0.75, 0, -0.65).normalize(),
				},
			).turns,
			propped,
		);
	}
}
