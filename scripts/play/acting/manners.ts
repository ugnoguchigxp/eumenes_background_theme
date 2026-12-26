/** What somebody's body does of itself: how they bear their arms and on which foot they stand, and what they tell with words. */
import { Quaternion, Vector3 } from "three";
import { randomOf } from "../../../src/algorithms/random";
import {
	type Bearing,
	type MannersNow,
	type Telling,
} from "../../../src/play/manners";
import { arm, laid } from "./arms";
import type { Built } from "./built";
import { bent, moved, type Side, sides } from "./people";
import { palmAt, type Put, put, sideOf } from "./poses";
import { gesture, type Talk } from "./talking";
import { deepIn, onTrunk } from "./trunk";
import { about, all, Bones, both, clamp, eased, mix, X, Y, Z } from "./turns";

type Turns = ReadonlyMap<string, Quaternion>;
type Arms = Exclude<Bearing, "hanging">;
/** Somebody of whom that is not known yet. */
type Unborne = Omit<Built, "borne">;
/** A hand on the trunk: how high, as a part of the way from the hips to the neck, and where round it, in degrees to the left. */
type On = Omit<Put, "at"> & { high: number; round: number; off: number };
const places: Readonly<Record<Arms, Readonly<Record<Side, On>>>> = {
	clasped: {
		left: {
			high: 0.02,
			round: 3,
			off: 0.025,
			into: [0, -0.05, -1],
			along: [-0.75, -0.65, 0.1],
			aside: 86,
			curl: 0.45,
			low: 0.5,
		},
		right: {
			high: 0.05,
			round: -3,
			off: 0.055,
			into: [0, -0.05, -1],
			along: [-0.75, -0.65, 0.1],
			aside: 86,
			curl: 0.4,
			low: 0.5,
		},
	},
	hips: both((_, g) => ({
		high: 0.01,
		round: g * 80,
		off: 0.004,
		into: [-1, 0, -0.3],
		along: [-0.35, -0.6, 1],
		aside: 46,
		curl: 0.45,
		low: 0.12,
	})),
	// (The left hand goes in under the other arm, and the right one lies on the left arm.)
	folded: {
		left: {
			high: 0.36,
			round: -18,
			off: 0.035,
			into: [0.55, 0, -0.85],
			along: [-0.85, 0.1, -0.55],
			aside: 108,
			curl: 0.5,
			low: 0.45,
		},
		right: {
			high: 0.44,
			round: 16,
			off: 0.105,
			into: [0.8, -0.1, -0.6],
			along: [-0.6, 0.25, -0.8],
			aside: 108,
			curl: 0.8,
			low: 0.45,
		},
	},
	behind: {
		left: {
			high: -0.13,
			round: 176,
			off: 0.035,
			into: [0, 0.1, -1],
			along: [-0.7, -0.7, -0.1],
			aside: 40,
			curl: 0.5,
			low: 0.1,
		},
		right: {
			high: -0.09,
			round: 184,
			off: 0.065,
			into: [0, 0.1, -1],
			along: [-0.7, -0.7, -0.1],
			aside: 40,
			curl: 0.5,
			low: 0.1,
		},
	},
};

/** Where on somebody each hand lies, as their trunk has it. */
export type Borne = Readonly<Record<Arms, Spots>>;
type Spots = Readonly<Record<Side, { bone: string; at: Vector3 }>>;
/** `off`: how much further from the trunk each hand is than it is said to be, and `up`, how much higher. */
function spotsOf(
	built: Unborne,
	stands: Bones,
	how: Arms,
	off: Readonly<Record<Side | "up", number>>,
): Spots {
	const [hips, neck] = [stands.at("hips").y, stands.at("neck").y];
	return both((side) => {
		const { high, round, off: own } = places[how][side];
		const y = mix(hips, neck, high + off.up);
		const { at } = onTrunk(built.trunk, y, round, own + off[side]);
		const bone =
			["spine_3", "spine_2", "spine_1"].find((it) => stands.at(it).y < y) ??
			"hips";
		return {
			bone,
			at: at
				.sub(stands.at(bone))
				.applyQuaternion(stands.turn(bone).invert())
				.add(stands.rest(bone)),
		};
	});
}
/** The turns of both arms that are borne so; `far`: how far each is stretched for it. */
const bearing = (
	bones: Bones,
	built: Pick<Built, "hands">,
	how: Arms,
	spots: Spots,
) =>
	sides.map(({ side }) => {
		const { bone, at } = spots[side];
		const palm = bones.carried(bone, at);
		return palmAt(bones, built, side, palm, places[how][side]);
	});

/** Metres that a hand may go into what they wear: cloth gives. And how far an arm may stretch for it. */
const GIVES = 0.01;
const FAR = 0.985;
const TRIES = 8;
type Held = { at: Float32Array; of: Uint8Array; hold: Uint8Array };
/**
 * Lays somebody's hands where they bear them, each as far off as it takes for no hand and no forearm to go into them, and
 * says in which ways that comes out well. `hands`: some corners of these.
 */
export function bearingsOf(
	built: Unborne,
	hands: Readonly<Record<Side, Held>>,
): { borne: Borne; bears: Bearing[] } {
	const { rig, joints, trunk } = built;
	const stands = new Bones(built, built.idle.at(0));
	const bears: Bearing[] = ["hanging"];
	const laying = (how: Arms) => {
		const off = { left: 0, right: 0, up: 0 };
		for (let i = 0; ; i++) {
			const spots = spotsOf(built, stands, how, off);
			const bones = new Bones(built, stands.stance());
			const arms = bearing(bones, built, how, spots);
			for (const { turns } of arms) laid(bones, turns, 1);
			const now = moved(rig, joints, bones.stance());
			const deep = both((side) => {
				const at = bent(hands[side].at, hands[side], now);
				let most = -Infinity;
				for (let k = 0; k < at.length; k += 3)
					most = Math.max(most, deepIn(trunk, new Vector3().fromArray(at, k)));
				const elbow = bones.at(`${side}_elbow`);
				const hand = bones.at(`${side}_hand`);
				for (let k = 1; k <= 10; k++)
					most = Math.max(
						most,
						deepIn(trunk, elbow.clone().lerp(hand, k / 10)),
					);
				return most;
			});
			const worst = Math.max(deep.left, deep.right);
			const reached = arms.every(({ far }) => far < FAR);
			if ((worst <= GIVES && reached) || i === TRIES) {
				if (worst <= GIVES && reached) bears.push(how);
				return spots;
			}
			if (!reached) off.up += 0.05;
			// (One lies on the other, but for those that are on either side.)
			const more = both((side) => Math.max(0, deep[side] - 0.8 * GIVES));
			off.left += more.left;
			off.right +=
				how === "hips" ? more.right : Math.max(more.left, more.right);
		}
	};
	return {
		borne: {
			clasped: laying("clasped"),
			hips: laying("hips"),
			folded: laying("folded"),
			behind: laying("behind"),
		},
		bears,
	};
}

/** Metres that the hips go over the foot that bears them, and degrees that they and the back turn with it. */
const OVER = 0.05;
const TIPS = 5;
/** Has them stand on one foot more than on the other. */
export function weighed(bones: Bones, weight: number) {
	if (!weight) return;
	bones.hips.x += OVER * weight;
	bones.hips.y -= 0.008 * Math.abs(weight);
	bones.add("hips", all(about(Z, TIPS * weight), about(Y, 3 * weight)));
	bones.add("spine_1", about(Z, -0.7 * TIPS * weight));
	bones.add("spine_2", about(Z, -0.7 * TIPS * weight));
	bones.add("spine_3", about(Y, -3 * weight));
}
/** Seconds from one small move of the head to the next, and that one takes at the least and at the most. */
const STIRS = 2.6;
const TAKES = [1.25, 1.75] as const;
/**
 * Nobody who stands is quite still: their head comes to be held a little otherwise every few seconds, and their weight
 * goes to and fro. `much`, 0 to 1: how far they have nothing else to do.
 */
export function stirring(seed: number, second: number, much: number) {
	const t = second / STIRS + ((seed * 0.618) % 1);
	const i = Math.floor(t);
	const held = (i: number) => {
		const random = randomOf(seed, i, 7);
		const [late, long] = [0.5 * random(), mix(...TAKES, random())];
		const [turn, tip, down, sway] = [6, 3.5, 2.6, 0.22].map(
			(most) => most * (2 * random() - 1),
		) as [number, number, number, number];
		return { late, long, turn, tip, down, sway };
	};
	const [was, now] = [held(i - 1), held(i)];
	const since = (t - i) * STIRS;
	const part = eased(since, now.late, now.late + now.long);
	const at = (of: "turn" | "tip" | "down" | "sway") =>
		much * mix(was[of], now[of], part);
	return {
		nod: all(about(Y, at("turn")), about(Z, at("tip")), about(X, at("down"))),
		sway: at("sway"),
		/** Whether they are at it, and do not hold it. */
		moves: part > 0 && part < 1,
	};
}
/** Degrees that arms go aside and back half way to where they are borne so. */
const ROUND: Readonly<Record<Arms, readonly [number, number]>> = {
	clasped: [7, 0],
	hips: [5, 0],
	folded: [16, -6],
	behind: [31, 14],
};
/** Takes an arm so many degrees aside and back, as it is bent. */
export function away(bones: Bones, side: Side, aside: number, back: number) {
	const turn = about(Z, sideOf(side) * aside).multiply(about(X, back));
	bones.face(`${side}_arm`, turn.multiply(bones.turn(`${side}_arm`)));
}
/** Has them bear their arms as they do at that time. */
export function borneBy(
	bones: Bones,
	built: Built,
	{ arms, weight }: Pick<MannersNow, "arms" | "weight">,
	bow = 0,
) {
	const hang = 1 - arms.reduce((all, { much }) => all + much, 0);
	let sum = hang;
	const laying = arms.map(({ how, much }) => {
		sum += much;
		const arms = how as Arms;
		return {
			all: bearing(bones, built, arms, built.borne[arms]),
			part: much / sum,
		};
	});
	for (const { all, part } of laying)
		for (const { turns } of all) laid(bones, turns, part);
	// On their way there the arms go round whoever they belong to, and not through them.
	const round = [0, 0];
	for (const { how, much } of arms)
		for (const [i, most] of ROUND[how as Arms].entries())
			round[i]! += most * 4 * much * (1 - much);
	// (And hanging arms clear the body as it bends or leans to one side.)
	for (const { side, g } of sides) {
		const aside = round[0]! + hang * (7 * Math.max(0, g * weight) + 0.25 * bow);
		if (aside) away(bones, side, aside, round[1]!);
	}
}

export type Tells = {
	/** What their head does, and degrees that the breast bends forward. */
	nod: Quaternion;
	fore: number;
	much: number;
	how: Telling;
	since: number;
};
/** Seconds in which hands come up to tell something, and in which they go down again. */
const UP = 0.65;
const DOWN = 0.8;
/** How much longer it takes to where hands have further to go: to a chin, or from folded arms out to either side. */
const SLOW: Partial<Record<Telling, number>> = {
	think: 1.7,
	offer: 1.4,
	open: 1.25,
};
/** What somebody tells with at a time, with as much of their hands as is free. */
export function telling(tells: MannersNow["tells"]): Tells | undefined {
	if (!tells) return undefined;
	const { how, since, long, much: strength } = tells;
	const slow = SLOW[how] ?? 1;
	const much =
		eased(since, 0, Math.min(UP * slow, 0.45 * long)) *
		(1 - eased(since, long - Math.min(DOWN * slow, 0.5 * long), long));
	const wave = (often: number) => Math.sin(2 * Math.PI * often * since);
	const part = much * strength;
	const nods: Partial<Record<Telling, Quaternion>> = {
		head: about(Z, 5 * part).multiply(about(X, 3 * part * wave(0.9))),
		ask: about(Z, 8 * part).multiply(about(X, -3 * part)),
		deny: about(Y, 11 * part * wave(1.15) * (1 - eased(since, 1.2, 2.2))),
		thank: about(X, 17 * part * (1 - eased(since, 0.9, 1.7))),
		think: about(X, 7 * part).multiply(about(Z, 5 * part)),
		strong: about(X, 4 * part * wave(1.4)),
		open: about(Z, -4 * part),
	};
	return {
		nod: nods[how] ?? new Quaternion(),
		fore:
			how === "thank"
				? 11 * part * (1 - eased(since, 0.9, 1.7))
				: how === "strong"
					? 4 * part
					: 0,
		much: much * Math.min(1, strength),
		how,
		since,
	};
}

type Beats = Pick<Talk, "beat" | "hand">;
/** Whoever speaks with their hands has their elbows by their sides, and lets them hang. */
const NEAR = { aside: 16, low: 0.8 } as const;
/** What each hand does that tells so, by the hand that they speak with; none of what only the head does. */
const hands: Partial<
	Record<Telling, (talk: Beats, since: number) => readonly Put[]>
> = {
	both: ({ beat: [up, out] }) =>
		[
			[0.12, -0.46, 0.66],
			[0.2, -0.38, 0.69],
		].map(([x, y, z], i) => ({
			at: [x! + 0.05 * out, y! + (i ? -0.04 : 0.05) * up, z! + 0.02 * out],
			into: [-0.35, 1, 0.1],
			along: [0.32, 0.12, 1],
			curl: 0.3,
			firm: 0.8,
			...NEAR,
		})),
	open: ({ beat: [up] }) =>
		[0, 1].map((i) => ({
			at: [0.4, -0.6 + 0.03 * up, 0.42 + 0.03 * i],
			into: [-0.2, 1, 0.35],
			along: [0.6, 0.05, 0.8],
			curl: 0.2,
			firm: 0.8,
			...NEAR,
		})),
	ask: ({ beat: [up] }) => [
		{
			at: [0.24, -0.42 + 0.03 * up, 0.66],
			into: [-0.1, 1, 0.1],
			along: [0.42, 0.12, 1],
			curl: 0.25,
			firm: 0.8,
			...NEAR,
		},
	],
	deny: (_, since) => [
		{
			at: [0.02 + 0.16 * Math.sin(2 * Math.PI * 1.15 * since), -0.2, 0.64],
			into: [-0.15, -0.2, 1],
			along: [-0.12, 0.88, 0.46],
			curl: 0.2,
			firm: 1,
			...NEAR,
		},
	],
	strong: ({ beat: [up, out] }) =>
		[0, 1].map((i) => ({
			at: [0.12 + 0.04 * out, -0.36 + (i ? 0.09 : 0.12) * up, 0.7],
			into: [-1, 0.25, 0.1],
			along: [0.05, 0.3, 1],
			curl: 0.9,
			firm: 0.9,
			...NEAR,
		})),
};
const other = (side: Side): Side => (side === "left" ? "right" : "left");

/**
 * Has their hands tell it, by as much as `much` says. `talk` has the beats of what they say, `at` is where what they look
 * at is in their own frame, and `alone` says that only the one hand is free.
 */
export function told(
	bones: Bones,
	built: Built,
	{ how, since }: Tells,
	{
		talk,
		much,
		at,
		alone,
	}: {
		talk: Talk;
		much: number;
		at: Vector3 | undefined;
		alone: boolean;
	},
) {
	if (much <= 0) return;
	const { hand } = talk;
	if (how === "one") return laid(bones, gesture(bones, built, talk), much);
	if (how === "offer") {
		laid(bones, offered(bones, built, hand, at), much);
		return;
	}
	if (how === "think") return pondered(bones, built, hand, much, alone);
	for (const [i, pose] of (hands[how]?.(talk, since) ?? []).entries())
		if (!i || !alone)
			laid(bones, put(bones, built, i ? other(hand) : hand, pose), much);
}
/** A chin on a hand, and the elbow of that on the other, unless this has something in it (`alone`). */
export function pondered(
	bones: Bones,
	built: Built,
	hand: Side,
	much: number,
	alone: boolean,
) {
	if (!alone) {
		const arms = bearing(bones, built, "folded", built.borne.folded);
		laid(bones, arms[+(hand === "left")]!.turns, much);
	}
	laid(bones, chinned(bones, built, hand), much);
	// (Up and down before their breast, and not through it.)
	for (const { side } of sides)
		if (side === hand || !alone)
			away(bones, side, 36 * much * (1 - much), -42 * much * (1 - much));
}
/** An open hand towards what they look at. */
function offered(
	bones: Bones,
	built: Built,
	side: Side,
	at = new Vector3(0, built.eyes - 0.4, 3),
): Turns {
	const g = sideOf(side);
	const from = bones.at(`${side}_arm`);
	const way = at.clone().sub(from);
	const dist = way.length();
	const round = clamp(g * Math.atan2(way.x, way.z), -0.35, 1.5);
	const up = clamp(Math.atan2(way.y, Math.hypot(way.x, way.z)), -0.45, 0.25);
	const to = new Vector3(
		g * Math.sin(round) * Math.cos(up),
		Math.sin(up),
		Math.cos(round) * Math.cos(up),
	).normalize();
	const reach = clamp((dist - 0.34) / built.arm, 0.66, 0.84);
	const palm = from.clone().addScaledVector(to, reach * built.arm);
	palm.y -= 0.06 * built.arm;
	const sideAxis = new Vector3().crossVectors(Y, to).normalize();
	const upPerp = new Vector3().crossVectors(to, sideAxis).normalize();
	const into = upPerp
		.clone()
		.multiplyScalar(0.94)
		.addScaledVector(sideAxis, -g * 0.34)
		.normalize();
	return arm(
		bones,
		built,
		side,
		{ palm, into, along: to },
		{ curl: 0.2, firm: 0.9, aside: 22, low: 0.6, along: to },
	).turns;
}
/** A hand at their chin. */
function chinned(bones: Bones, built: Built, side: Side): Turns {
	const chin = built.lips.clone().add(new Vector3(0, -0.095, 0));
	const at = bones.carried("head", chin);
	at.x += sideOf(side) * 0.012;
	return palmAt(bones, built, side, at, {
		into: [-0.45, 0.35, -0.82],
		along: [-0.32, 0.88, 0.35],
		aside: 112,
		curl: 0.75,
		low: 0.95,
	}).turns;
}
