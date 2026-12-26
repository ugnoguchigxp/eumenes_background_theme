/**
 * Hands at the head: in the hair, at a cheek, before the mouth, beside it or round it, and under the chin of whoever sits
 * bent over. The head has to be as it stays before a hand is put to it (`atHead` in ./gestures.ts says of which).
 */
import { Vector3 } from "three";
import { arm, laid, onTheWay, type How, type Touch } from "./arms";
import type { Built } from "./built";
import { away, borneBy, pondered } from "./manners";
import { type Side, sides } from "./people";
import { type Put, sideOf, ways } from "./poses";
import { about, type Bones, clamp, eased, mix, X, Y, Z } from "./turns";

/** Where the hands of whoever sits lie before. */
export type Lap = Readonly<
	Record<Side, Touch & { along: Vector3; how: How & { low: number } }>
>;
/** What is at hand for all of these: how far they are in it, and from where their hands come if they sit. */
export type Goes = { much: number; lap: Lap | undefined };
/** Brings a palm so far to a place of the shape's own head, from which it also looks and points. */
export function onHead(
	bones: Bones,
	built: Built,
	side: Side,
	place: Vector3,
	{ into, along, ...more }: Omit<Put, "at">,
	{ much, lap }: Goes,
) {
	if (much <= 0) return;
	const g = sideOf(side);
	const turn = bones.turn("head");
	const to = ways(g, along).applyQuaternion(turn);
	const touch = {
		palm: bones.carried("head", place),
		into: ways(g, into).applyQuaternion(turn),
		along: to,
	};
	// (An elbow that is to be just where the hand is not would turn right round the arm: so it goes out before them.)
	const how = { aside: 40, curl: 0.4, firm: 1, low: 0.25, along: to, ...more };
	if (!lap) {
		laid(bones, arm(bones, built, side, touch, how).turns, much);
		return;
	}
	// (Up from a lap the bones themselves would turn whichever way is shorter, and that is now one and now the other.)
	const way = onTheWay(lap[side], touch, how, much);
	laid(bones, arm(bones, built, side, ...way).turns, 1);
}
/** Metres outwards, up and ahead of an ear, or of the middle of the lips. */
export const by = (from: Vector3, side: Side, [out, up, ahead]: Put["at"]) =>
	from.clone().add(new Vector3(sideOf(side) * out, up, ahead));

/** The head in both hands. */
export function despaired(
	bones: Bones,
	built: Built,
	goes: Goes,
	since: number,
) {
	// (They press it, and rock a little.)
	const press = 0.004 * Math.sin(2 * Math.PI * 0.8 * since);
	for (const { side } of sides)
		onHead(
			bones,
			built,
			side,
			by(built.ears[side], side, [0.006 + press, 0.075, 0.03]),
			{
				into: [-1, -0.45, -0.15],
				along: [-0.5, 1, -0.35],
				aside: 118,
				curl: 0.55,
				low: 0.7,
			},
			goes,
		);
}

/** The mouth behind both hands, one over the other. */
export function hidden(bones: Bones, built: Built, goes: Goes) {
	for (const { side, g } of sides)
		onHead(
			bones,
			built,
			side,
			by(built.lips, side, [0.034, -0.012, g > 0 ? 0.03 : 0.042]),
			{
				into: [-0.3, 0, -1],
				along: [-0.55, 1, 0.05],
				aside: 140,
				curl: 0.35,
				low: 1.2,
			},
			goes,
		);
}

/** Seconds from which on a hand goes back through the hair, and by which it has. */
const COMBS = [1.25, 2.4] as const;
/** Degrees that the shoulder of that hand goes up with it. */
const RAISES = 19;
/** A hand from the brow back through the hair, where it stays; the other at the hip, if that is free (`both`). */
export function posed(
	bones: Bones,
	built: Built,
	side: Side,
	goes: Goes,
	since: number,
	both: boolean,
) {
	// (Whoever sits leaves it in their lap.)
	if (both && !goes.lap) {
		const { much } = goes;
		const own = [...bones.turns].filter(([name]) => name.startsWith(side));
		borneBy(bones, built, { arms: [{ how: "hips", much }], weight: 0 });
		for (const [name, turn] of own) bones.turns.set(name, turn.clone());
	}
	const combs = eased(since, ...COMBS);
	const { eyes, lift, ears } = built;
	// (An arm goes up so far with its shoulder, and no sleeve is wrung.)
	bones.add(`${side}_shoulder`, about(Z, sideOf(side) * RAISES * goes.much));
	const [brow, crown] = [
		new Vector3(sideOf(side) * 0.07, eyes - lift + 0.085, 0.115),
		by(ears[side], side, [-0.004, 0.09, -0.015]),
	];
	const place = brow.lerp(crown, combs);
	place.x += sideOf(side) * 0.03 * Math.sin(Math.PI * combs);
	place.y += 0.02 * Math.sin(Math.PI * combs);
	onHead(
		bones,
		built,
		side,
		place,
		{
			into: [
				mix(-0.35, -1, combs),
				mix(-0.3, -0.35, combs),
				mix(-1, -0.1, combs),
			],
			along: [mix(-0.6, -0.3, combs), 1, mix(-0.3, -0.75, combs)],
			// (Before the face an elbow that stood off to the side would be pushed up over the shoulder by it.)
			aside: mix(132, 108, combs),
			curl: 0.45,
			low: mix(1.3, 1, combs),
		},
		goes,
	);
}

/** A cheek on a hand. */
export function cheeked(bones: Bones, built: Built, side: Side, goes: Goes) {
	const { lips, ears } = built;
	const place = new Vector3(
		ears[side].x - sideOf(side) * 0.026,
		lips.y - 0.004,
		mix(ears[side].z, lips.z, 0.42),
	);
	onHead(
		bones,
		built,
		side,
		place,
		{
			into: [-1, 0.25, -0.35],
			along: [0.12, 1, -0.2],
			aside: 150,
			curl: 0.3,
			low: 1.3,
		},
		goes,
	);
	// (Up and down before their breast, and not through it.)
	const { much, lap } = goes;
	if (!lap) away(bones, side, 30 * much * (1 - much), -56 * much * (1 - much));
}

/** A hand beside the mouth that keeps from others what is said; or, `loud`, that carries it far. */
export function cupped(
	bones: Bones,
	built: Built,
	side: Side,
	goes: Goes,
	loud: boolean,
) {
	onHead(
		bones,
		built,
		side,
		by(built.lips, side, loud ? [0.064, -0.034, 0.03] : [0.062, -0.04, 0.026]),
		loud
			? {
					into: [-0.82, 0, 0.55],
					along: [-0.08, 0.92, 0.42],
					aside: 112,
					curl: 0.45,
					low: 0.95,
				}
			: {
					into: [-0.75, 0, 0.6],
					along: [-0.1, 1, 0.45],
					aside: 115,
					curl: 0.25,
					low: 1,
				},
		goes,
	);
}

/** Degrees that whoever broods is bent over: so far that an elbow comes down on its thigh, and that is further for the tall. */
const brooding = ({ eyes }: Built) => clamp(46 + 50 * (eyes - 1.27), 42, 76);
/** Bent over their lap, the chin on the back of a hand. */
export function brooded(
	bones: Bones,
	built: Built,
	side: Side,
	goes: Goes,
	both: boolean,
) {
	// (With no lap to lean on it is a chin on a hand.)
	if (!goes.lap) return pondered(bones, built, side, goes.much, !both);
	const chin = by(built.lips, side, [0.004, -0.092, -0.022]);
	onHead(
		bones,
		built,
		side,
		chin,
		{
			into: [-0.1, -0.75, -0.65],
			along: [-0.75, 0.15, -0.35],
			aside: 8,
			curl: 1.1,
			low: 1.6,
		},
		goes,
	);
}
/** Bends whoever sits over their lap. */
export function bowedOver(bones: Bones, built: Built, much: number) {
	const half = 0.5 * brooding(built) * much;
	bones.add("hips", about(X, half));
	for (const name of ["spine_1", "spine_2", "spine_3"])
		bones.add(name, about(X, half / 3));
	return half;
}
/** Turns whoever is bashful from side to side, a little. */
export const squirms = (bones: Bones, much: number, since: number) => {
	const to = 5 + 6 * Math.sin(2 * Math.PI * 0.55 * since);
	for (const name of ["spine_1", "spine_2", "spine_3"])
		bones.add(name, about(Y, (much * to) / 3));
};
