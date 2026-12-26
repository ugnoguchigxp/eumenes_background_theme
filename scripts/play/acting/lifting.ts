/** Bending down to a thing with both hands, and coming up with it or without it. */
import { Matrix4, Quaternion, Vector3 } from "three";
import type { PersonNow } from "../../../src/play";
import type { Grip, Hold } from "../../../src/player";
import { arm, type Touch } from "./arms";
import { type Built, LAYER } from "./built";
import { clearest } from "./gaze";
import { stood } from "./legs";
import { bent, moved, type Side, sides } from "./people";
import { carriedSo, handOf, middleBy, turnedBy } from "./single";
import { falling, footAt, type FootNow, printed, raisedHeel } from "./steps";
import { deepIn } from "./trunk";
import {
	about,
	Bones,
	both,
	clamp,
	eased,
	inverse,
	mix,
	span,
	within,
	X,
	Y,
} from "./turns";

type Lift = NonNullable<PersonNow["lift"]>;

/** How far a thing stands out toward whoever holds it: as a ball does, if nothing else is said of it. */
const thickOf = ({ thick, left, right }: Hold) =>
	thick ?? Math.hypot(...(left ?? right)!.palm);

/** How far from its middle a face keeps: a little further than the hands are, but of a flat thing no more than of a round one. */
export const wideOf = ({ left, right }: Hold) =>
	Math.min(0.27, 1.5 * Math.hypot(...(left ?? right)!.palm));

/** How far each part of them is with it. The parts do not go together: that is what tells a person from a hinge. */
export type Doing = {
	/** 0 to 1 while they go down, 1 to 2 while they come up. */
	when: number;
	/** How far knees and back are bent, of what it takes. */
	knees: number;
	back: number;
	/** How much the hands go for the thing, and metres that they are still off its sides. */
	reach: number;
	off: number;
	/** How far their hands are taken: 1 well before they are at the thing, and until well after they have left it. */
	busy: number;
	/** How far the thing has come from where it lies to where it is carried. */
	up: number;
	/** How much they look at it. */
	looks: number;
};

/** Of the time that it takes to get what has weight, the part that is over before they go down for what has none, and by which they are up again. */
const LIGHT = [0.3, 0.62] as const;
/** `light`: one hand gets it, and at once. */
export function doing({ act, how, grasp }: Lift, light = false): Doing {
	const own = clamp(how / grasp);
	const rest = clamp((how - grasp) / (1 - grasp));
	if (light) {
		const down = clamp((own - LIGHT[0]) / (1 - LIGHT[0]));
		const did = doing({
			act,
			how:
				how < grasp
					? down * grasp * 0.9999
					: grasp + clamp(rest / LIGHT[1]) * (1 - grasp),
			grasp,
		} as Lift);
		// (They look at it before they go down for it, and then at what they have.)
		const looks =
			how < grasp
				? eased(own, 0, 0.2)
				: 1 -
					eased(
						rest,
						act === "pickUp" ? 0.75 : 0.3,
						act === "pickUp" ? 1 : 0.7,
					);
		return { ...did, looks };
	}
	const [down, up] = [own, rest];
	if (act === "open") return opened(down, up, how < grasp);
	if (act === "reach") return shied(down, up, how < grasp);
	if (act === "pickUp")
		return how < grasp
			? {
					when: down,
					knees: eased(down, 0.16, 0.95),
					back: eased(down, 0.06, 0.9),
					reach: eased(down, 0.12, 0.8),
					busy: eased(down, 0, 0.4),
					off: 0.13 * (1 - eased(down, 0.4, 0.97)),
					up: 0,
					looks: eased(down, 0, 0.22),
				}
			: {
					when: 1 + up,
					// The weight is taken up first; the legs push, and the back comes up after them.
					knees: 1 - eased(up, 0.05, 0.72),
					back: 1 - eased(up, 0.1, 0.92),
					reach: 1,
					busy: 1,
					off: 0,
					up: eased(up, 0.04, 0.9),
					looks: 1 - eased(up, 0.6, 1),
				};
	return how < grasp
		? {
				when: down,
				knees: eased(down, 0.1, 0.97),
				back: eased(down, 0.04, 0.95),
				reach: 1,
				busy: 1,
				off: 0,
				up: 1 - eased(down, 0.06, 0.96),
				looks: eased(down, 0, 0.2),
			}
		: {
				when: 1 + up,
				// Empty hands leave it first, and the back goes before the knees: there is nothing to carry.
				knees: 1 - eased(up, 0.1, 0.93),
				back: 1 - eased(up, 0.05, 0.99),
				reach: 1 - eased(up, 0.08, 0.72),
				busy: 1 - eased(up, 0.4, 1),
				off: 0.15 * eased(up, 0.02, 0.5),
				up: 0,
				looks: 1 - eased(up, 0.35, 0.8),
			};
}

/**
 * Of the time from when the hands are on what they open, the part in which they stay on it: it is by then about half
 * open, and goes on by its own weight.
 */
export const LET = 0.23;
/** As little as a ramp can be without a jolt: the tall have a long way down and up in the time that there is. */
const FLAT = 0.1;
/** And the part from which on they come up again: the back begins while the hands are still on it. */
const RISE = 0.14;
/** Bending to what is to be opened as to what is picked up, then coming up with empty hands. */
function opened(down: number, up: number, going: boolean): Doing {
	// (Nothing is so quick in it that a hand leaps: there is less time to come up in than to go down.)
	const rise = clamp((up - RISE) / (1 - RISE));
	const off = clamp((up - LET) / (1 - LET));
	const bent = going ? span(down, 0, 1, FLAT) : 1 - span(rise, 0, 1, FLAT);
	return {
		when: going ? down : 1 + rise,
		knees: bent,
		back: bent,
		reach: going ? span(down, 0, 1, FLAT) : 1 - span(off, 0.1, 1, FLAT),
		busy: going ? eased(down, 0, 0.4) : 1 - eased(off, 0.6, 1),
		off: going
			? 0.09 * (1 - eased(down, 0.4, 0.97))
			: 0.1 * eased(off, 0, 0.45),
		up: 0,
		looks: going ? eased(down, 0, 0.22) : 1 - eased(off, 0.55, 1),
	};
}

/** Metres before a thing at which their hands are when it opens by itself. */
const BEFORE = 0.1;
/** Going for a thing as if to open it, and away from it at once as it does so without them. */
function shied(down: number, up: number, going: boolean): Doing {
	const bent = going ? span(down, 0, 1, FLAT) : 1 - eased(up, 0, 0.75);
	return {
		when: going ? down : 1 + up,
		knees: bent,
		back: bent,
		reach: going ? span(down, 0, 1, FLAT) : 1 - eased(up, 0, 0.32),
		busy: going ? eased(down, 0, 0.4) : 1 - eased(up, 0.6, 1),
		off:
			BEFORE +
			(going ? 0.09 * (1 - eased(down, 0.4, 0.97)) : 0.12 * eased(up, 0, 0.3)),
		up: 0,
		looks: going ? eased(down, 0, 0.22) : 1 - eased(up, 0.75, 1),
	};
}

export type Bent = { deep: number; pitch: number; open: number };
/** Bends them, and keeps their weight over their feet, the middle of which is `ahead` of where it is when they stand. */
export function crouched(
	bones: Bones,
	{ old, leg }: Built,
	{ knees, back }: Pick<Doing, "knees" | "back">,
	much: number,
	ahead: number,
): Bent {
	const head = () => bones.at("neck").z - bones.at("hips").z;
	const before = head();
	// A back goes only so far: what is lower than that takes the knees.
	const far =
		back *
		(within(much * mix(66, 80, old), 97, 0.7) + 26 * eased(much, 1.9, 3));
	const pitch = far * 0.58;
	bones.add("hips", about(X, pitch));
	for (const [name, part] of [
		["spine_1", 0.36],
		["spine_2", 0.36],
		["spine_3", 0.28],
	] as const)
		bones.add(name, about(X, far * 0.42 * part));
	// The shoulders go after the arms: it is a good hand's breadth more.
	const reach = 24 * back * eased(much, 0.7, 1.7);
	for (const { side, g } of sides) {
		const name = `${side}_shoulder`;
		bones.turns.set(name, about(Y, -g * reach).multiply(bones.own(name)));
	}
	bones.hips.y -= knees * within(much * leg * mix(0.52, 0.44, old), 0.69 * leg);
	// (Who has to reach far down lets more of their weight go forward.)
	const weight = mix(0.52, 0.16, eased(much, 0.8, 2.4));
	bones.hips.z += ahead - weight * (head() - before);
	return { deep: clamp(knees * much), pitch, open: 14 * knees * much };
}

/** How far one bends at the most for what is high up, and in what steps it is tried. */
const MOST = 2;
const STEP = 0.2;
/**
 * The least that somebody has to bend for their arms to be stretched no further than `enough`, where bending more does
 * not always help: after some point the shoulders go past the thing, and the hands have to go back for it. So it is
 * looked for from upright on, and failing that what comes nearest.
 */
export function leastBent(
	stretched: (much: number) => number,
	enough: number,
	most = MOST,
) {
	let best = 0;
	let nearest = stretched(0);
	for (let much = 0; much < most && nearest > enough; much += STEP) {
		const far = stretched(much + STEP);
		if (far < nearest) [best, nearest] = [much + STEP, far];
	}
	if (nearest > enough || !best) return best;
	let [low, high] = [best - STEP, best];
	for (let i = 0; i < 8; i++) {
		const half = (low + high) / 2;
		if (stretched(half) > enough) low = half;
		else high = half;
	}
	return high;
}

/** Who only leans over to a thing: so little of what bends them goes into their knees; and so far forward go their hips, if their feet cannot. */
const LEANS = { knees: 0.1, on: 0.22, most: 3.4 };

/**
 * Who gets something that has no weight: how much of a bend goes into their knees and into their back, how far that arm is
 * stretched, and degrees that they turn that shoulder down.
 */
const LIGHTLY = { knees: 0.62, back: 1, arm: 0.95, turns: 26 };

export type Lifting = {
	/** How much of a bend goes into their knees, and into their back. */
	knees: number;
	back: number;
	/** What it takes to get there, if the middle of the thing is so high. */
	much(high: number): number;
	feet(doing: Pick<Doing, "when" | "knees">): Record<Side, FootNow>;
	/** How far before where they stand their weight is, if it takes so much. */
	ahead(when: number, much: number): number;
	/** Turns the shoulder down of the hand that gets it, if it is one alone, `back` being how far they are bent. */
	rolls(bones: Bones, back: number): void;
	/** The foot that goes before. */
	front: Side;
};

/** All that is the same for the whole of one lift. The thing lies `far` before them; places are in their own frame. */
export function lifting(
	built: Built,
	far: number,
	turned: Quaternion,
	grips: Hold,
	groundAt: (x: number, z: number) => number,
	{
		further,
		raised,
		over,
		closed,
		leans = closed,
		aside = 0,
		low,
		squats,
		light,
	}: {
		/** Where the hands have gone to when they let go, if not where they took hold: as of what they open. */
		further?: Hold;
		/** It does not lie on the ground that they stand on, but higher up on something. */
		raised?: boolean;
		/** What it is on goes down to the ground: no foot gets any nearer. */
		closed?: boolean;
		/** How high its middle is where it lies on the ground, if both their arms go round it. */
		low?: number;
		/** Metres to their left that its middle is. */
		aside?: number;
		/** They squat to it, whatever it is: it is as low as their feet, and before what they stand on. */
		squats?: boolean;
		/** It has no weight, and one hand gets it: they go down no farther than that arm has to. */
		light?: Side;
		/** They stay upright on their legs. */
		leans?: boolean;
		/** Their hands are over something that stands there, and not at what lies on the ground. */
		over?: boolean;
	} = {},
): Lifting {
	const thick = thickOf(grips);
	// (The foot across from the hand that gets it goes before.)
	const front: Side = light
		? light === "left"
			? "right"
			: "left"
		: Math.abs(built.feet.left.stands.z - built.feet.right.stands.z) > 0.01
			? built.feet.left.stands.z > built.feet.right.stands.z
				? "left"
				: "right"
			: built.seed % 2
				? "left"
				: "right";
	const { stands, tip } = built.feet[front];
	// As near as the toes may come to it: under what is high up they may come further.
	const step = closed
		? 0
		: raised
			? clamp(far - thick / 2 - tip - stands.z, 0, 0.42)
			: clamp(far - thick - 0.02 - tip - stands.z, 0, 0.36);
	const print = (side: Side, on: number, out: number) => {
		const { stands } = built.feet[side];
		const g = side === "left" ? 1 : -1;
		const own = {
			x: stands.x + g * out,
			z: stands.z + on,
			out: stands.out + g * out * 160,
		};
		return printed(built.feet[side], [0, 0], 0, own, groundAt);
	};
	const falls = both((side) => {
		const stand = print(side, 0, 0);
		const first = { print: stand, lands: -0.3 };
		const goes =
			side === front && step > 0.03
				? [
						{ ...first, lifts: 0.08 },
						{ print: print(side, step, 0.03), lands: 0.5, lifts: 1.48 },
						{ print: stand, lands: 1.92, lifts: 9 },
					]
				: [{ ...first, lifts: 9 }];
		return falling(
			built.feet[side],
			goes,
			built.walk.speed * built.walk.seconds,
			groundAt,
		);
	});
	/** Who squats has their weight over the foot before, and their back the more upright for it. */
	const upright = (squat: number) => (light ? LIGHTLY.back : 1 - 0.2 * squat);
	const ahead = (when: number, much: number, squat: number) =>
		(step * (0.5 + 0.4 * squat) + (leans ? LEANS.on * clamp(much / 1.2) : 0)) *
		eased(when, 0.05, 0.6) *
		(1 - eased(when, 1.35, 1.9));
	const feet = ({ when, knees }: Pick<Doing, "when" | "knees">) =>
		both((side) => {
			const foot = built.feet[side];
			const now = footAt(falls[side], foot, when);
			if (side === front || step <= 0.03) return now;
			// The heel of the foot behind comes off the ground.
			const tip = (light ? 40 : 26) * knees * clamp(step / 0.2);
			return raisedHeel(falls[side][0]!.print, foot, tip);
		});

	let knees = leans ? LEANS.knees : light ? LIGHTLY.knees : 1;
	const enough = light ? LIGHTLY.arm : 0.925;
	const rolls = (bones: Bones, back: number) => {
		if (light) rolled(bones, light, back);
	};
	const known = new Map<number, number>();
	/** Bent so much to it: how far their arms are stretched, and how clear of it their face is. */
	const bentTo = (high: number, squat: number) => {
		const at = { knees, back: upright(squat), when: 1 };
		const middle = new Vector3(aside, high, far);
		const place = new Matrix4().compose(middle, turned, new Vector3(1, 1, 1));
		const down = feet(at);
		const posed = (much: number) => {
			const bones = new Bones(built, built.idle.at(0));
			const on = ahead(1, much, squat);
			const bent = crouched(bones, built, at, much, on);
			rolls(bones, 1);
			stood(bones, built, down, bent);
			return bones;
		};
		return {
			stretched(much: number) {
				const bones = posed(much);
				return Math.max(
					...[grips, further ?? grips].flatMap((hold) =>
						gripped(hold).map(
							({ side, grip }) =>
								arm(bones, built, side, touched(grip, place), REACHING).far,
						),
					),
				);
			},
			clear: (much: number) =>
				clearest(posed(much), built, { at: middle, wide: wideOf(grips) }),
		};
	};
	/** The least that they have to bend for both hands to get there without their arms being quite straight. */
	const solved = (high: number, squat: number) => {
		const { stretched } = bentTo(high, squat);
		let [least, most] = [0.1, 3];
		// What is high up may be got further from again by bending more, and so may what is beyond a thing.
		if (raised || (over && stretched(most) > 0.925))
			return leastBent(stretched, enough, leans ? LEANS.most : MOST);
		for (let i = 0; i < 10; i++) {
			const middle = (least + most) / 2;
			if (stretched(middle) > enough) least = middle;
			else most = middle;
		}
		return most;
	};
	/** Squat far enough to reach with both hands while keeping the face clear. */
	const squat = squats
		? 1
		: low === undefined
			? 0
			: ([0, 0.25, 0.5, 0.75].find((squat) => {
					const bend = solved(low, squat);
					const { clear, stretched } = bentTo(low, squat);
					return stretched(bend) <= 1 && clear(bend) >= 0;
				}) ?? 1);
	// (What one who is short has to reach far for, they go down to as to anything else.)
	if (light && low !== undefined)
		if (bentTo(low, squat).stretched(solved(low, squat)) > 1) knees = 1;
	const cell = 0.03;
	const at = (i: number) => {
		const old = known.get(i) ?? solved(i * cell, squat);
		known.set(i, old);
		return old;
	};
	return {
		knees,
		back: upright(squat),
		much(high) {
			const i = Math.floor(high / cell);
			return mix(at(i), at(i + 1), high / cell - i);
		},
		feet,
		ahead: (when, much) => ahead(when, much, squat),
		rolls,
		front,
	};
}
/** Lets the shoulder down whose hand gets something light. */
function rolled(bones: Bones, side: Side, back: number) {
	const g = side === "left" ? 1 : -1;
	for (const name of ["spine_1", "spine_2", "spine_3"])
		bones.add(name, about(Y, (g * -LIGHTLY.turns * back) / 3));
}
/** The hands that have a thing, each with its grip. */
export const gripped = (grips: Hold) =>
	sides.flatMap(({ side }) => {
		const grip = grips[side];
		return grip ? [{ side, grip }] : [];
	});

/** A grip where the thing is, a little off it if need be. */
export function touched(
	{ palm, into, about, along }: Grip,
	thing: Matrix4,
	off = 0,
): Touch {
	const way = new Vector3(...into).transformDirection(thing);
	return {
		palm: new Vector3(...palm).applyMatrix4(thing).addScaledVector(way, -off),
		into: way,
		...(about !== undefined && { about }),
		...(along && { along: new Vector3(...along).transformDirection(thing) }),
	};
}

/** How arms go down to a thing. */
export const REACHING = {
	aside: 48,
	curl: 1,
	along: new Vector3(0, -0.55, 0.85).normalize(),
};

/** Where the front of them is now, clothes and all. */
export const frontOf = (bones: Bones, { rig, joints, front }: Built) =>
	bent(front.at, front, moved(rig, joints, bones.stance()));
/** How far before them a ball has to be so as not to go into their belly, their breast or their knees. */
export const pushed = (
	bones: Bones,
	built: Built,
	middle: Vector3,
	thick: number,
) => pushedBy(frontOf(bones, built), middle, thick);
export function pushedBy(
	at: ReturnType<typeof frontOf>,
	middle: Vector3,
	thick: number,
) {
	const wide = thick + 0.009;
	let most = 0;
	for (let i = 0; i < at.length; i += 3) {
		const [x, y, z] = [
			at[i]! - middle.x,
			at[i + 1]! - middle.y,
			at[i + 2]! - middle.z,
		];
		// (Rounder than a ball is at its rim: or it would shoot away as something comes past that.)
		const deep = 1 - (x * x + y * y) / (1.35 * wide) ** 2;
		if (deep <= 0) continue;
		// (What is before its middle is not in the way of going forward.)
		most = Math.max(most, (z + wide * deep) * (1 - eased(z, -0.04, 0.02)));
	}
	return most;
}

/** How one thing is carried by one person: where its middle is when they stand, and where their elbows go. */
export type Carrying = {
	middle: Vector3;
	/** The same as the breast and as the hips have it. */
	chest: Vector3;
	hips: Vector3;
	level: Quaternion;
	thick: number;
	/** How it is turned while they stand upright. */
	turn: Quaternion;
	aside: number;
};
/** Who carries something leans back a little against its weight. */
export function leaning(bones: Bones, much: number) {
	bones.add("hips", about(X, -2 * much));
	bones.add("spine_1", about(X, -2.5 * much));
	bones.add("spine_2", about(X, -2.5 * much));
	bones.hips.z -= 0.012 * much;
}
export function carrying(built: Built, grips: Hold): Carrying {
	const bones = new Bones(built, built.idle.at(0));
	const one = handOf(grips);
	const thick = thickOf(grips);
	const own = (middle: Vector3, turn: Quaternion, aside: number) => ({
		middle,
		chest: ownPlace(bones, "spine_3", middle),
		hips: ownPlace(bones, "hips", middle),
		level: bones.turn("spine_3"),
		thick,
		turn,
		aside,
	});
	if (one) {
		const { hangs = false, over = false } = grips;
		const grip = grips[one]!;
		const { palm, looks, points } = carriedSo(bones, built, one, hangs, over);
		const turn = turnedBy(grip, looks, points);
		return own(middleBy(grip, turn, palm), turn, hangs ? 14 : 22);
	}
	const left = grips.left!;
	leaning(bones, 1);
	const elbow = bones
		.at("left_arm")
		.addScaledVector(
			new Vector3(0, -1, 0),
			bones.rest("left_arm").distanceTo(bones.rest("left_elbow")),
		);
	// A little below the elbows, or where the belly leaves the most room and short arms still get round it.
	let middle = new Vector3();
	let least = Infinity;
	for (let up = -0.12; up <= 0.16; up += 0.02) {
		const at = new Vector3(0, elbow.y + up, 0.12);
		at.z += pushed(bones, built, at, thick) + 0.012;
		// (A great belly may be before all of it, and does not push it then.)
		const deep = deepIn(built.trunk, at);
		if (deep > BURIED) at.z += deep + thick;
		const { far } = arm(
			bones,
			built,
			"left",
			touched(left, new Matrix4().setPosition(at)),
			HOLDING,
		);
		const cost = at.z + 1.2 * Math.abs(up + 0.05) + 2 * Math.max(0, far - 0.8);
		if (cost < least) [least, middle] = [cost, at];
	}
	const place = new Matrix4().setPosition(middle);
	let aside = 24;
	for (; aside < 80; aside += 4) {
		const { elbow } = arm(bones, built, "left", touched(left, place), {
			...HOLDING,
			aside,
		});
		const layer = Math.floor(elbow.y / LAYER);
		const wide = Math.max(
			...[-1, 0, 1, 2].map((k) => built.wide[layer + k] ?? 0),
		);
		if (elbow.x > wide + 0.05) break;
	}
	return own(middle, about(X, (-(grips.tilt ?? 0) * 180) / Math.PI), aside);
}
/** Metres that what is carried would be in somebody, from which on it is a belly that it is in, and no fold of what they wear. */
const BURIED = 0.06;
/** Where a place is in the frame of a bone. */
const ownPlace = (bones: Bones, name: string, at: Vector3) =>
	at
		.clone()
		.sub(bones.at(name))
		.applyQuaternion(inverse(bones.turn(name)));

export const HOLDING = {
	aside: 40,
	curl: 1,
	along: new Vector3(0, -0.12, 1).normalize(),
};

/**
 * Where what they carry is now: it goes with the breast and with the hips, and never into them. While it comes up
 * (`up` less than 1) it goes to where it will be when they are upright, not to where a bent breast would have it.
 */
export function carried(
	bones: Bones,
	built: Built,
	{ middle: upright, chest, hips, level, turn: held }: Carrying,
	up: number,
) {
	const at = (name: string, own: Vector3) =>
		own.clone().applyQuaternion(bones.turn(name)).add(bones.at(name));
	const own = eased(up, 0.55, 1);
	const middle = upright
		.clone()
		.lerp(at("spine_3", chest).lerp(at("hips", hips), 0.45), own);
	const turn = new Quaternion().slerp(
		bones.turn("spine_3").multiply(inverse(level)),
		0.4 * own,
	);
	return { middle, turn: turn.multiply(held) };
}

/** The thing no further from the shoulders than the hands can have it. */
export function held(
	bones: Bones,
	built: Built,
	grips: Hold,
	thick: number,
	middle: Vector3,
	turn: Quaternion,
	manner: Parameters<typeof arm>[4],
	/** How much it has to be clear of the body: not yet when it is only just off the ground between their knees. */
	clear: number,
) {
	const one = new Vector3(1, 1, 1);
	// (A hanging arm is as straight as it ever is.)
	const most = grips.hangs ? 0.98 : 0.93;
	for (let round = 0; round < 5; round++) {
		const place = new Matrix4().compose(middle, turn, one);
		for (const { side, grip } of gripped(grips)) {
			const to = touched(grip, place);
			const { far } = arm(bones, built, side, to, manner);
			if (far <= most) continue;
			const from = bones.at(`${side}_arm`);
			const back = from
				.sub(new Vector3(...grip.palm).applyMatrix4(place))
				.normalize();
			middle.addScaledVector(back, (far - most) * built.arm * 0.9);
		}
		middle.z += clear * pushed(bones, built, middle, thick);
	}
	return new Matrix4().compose(middle, turn, one);
}
