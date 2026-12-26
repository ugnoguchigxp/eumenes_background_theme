/**
 * Whoever fights with their bare hands: feet apart and fists up, a blow, a kick, both arms before the face, and out of
 * the way. When a blow lands is said in ../../../src/play/blows.ts: there and here it is the same moment.
 */
import { Vector3 } from "three";
import { BLOWS, MEETS, type Struck } from "../../../src/play/blows";
import type { Gesture } from "../../../src/play/gestures";
import { laid } from "./arms";
import type { Built } from "./built";
import { drawnUp, setApart } from "./footwork";
import type { Side } from "./people";
import { palmAt, type Put, put, sideOf } from "./poses";
import type { FootNow } from "./steps";
import { about, all, type Bones, clamp, eased, mix, X, Y, Z } from "./turns";

export type Fight = Extract<
	Gesture,
	"square-up" | "punch" | "kick" | "block" | "dodge"
>;
const fights: ReadonlySet<string> = new Set<Fight>([
	"square-up",
	"punch",
	"kick",
	"block",
	"dodge",
]);
export const isFight = (how: string): how is Fight => fights.has(how);
/** Who does it so many seconds after they began: `side` is the hand that strikes, and the foot that kicks; it stands behind. */
export type Fighting = {
	how: Fight;
	much: number;
	since: number;
	long: number;
	side: Side;
	/** Nobody, if it is for nobody. */
	other?: Opponent;
};
/** Where the eyes of whom it is for are, in their own frame, how far before that they are so high in it, and whether they keep it off. */
export type Opponent = {
	at: Vector3;
	front(high: number): number;
	blow: Struck;
};

/** How far fingers are bent that make a fist. */
const FIST = 3.4;
const wave = (t: number, often: number) => Math.sin(2 * Math.PI * often * t);
const across = (side: Side): Side => (side === "left" ? "right" : "left");
/** From 0 to 1 between two times, and back as long before the end. */
const there = ({ since, long }: Fighting, a: number, b: number) =>
	Math.min(eased(since, a, b), eased(long - since, a, b));

/** Seconds in which each foot goes to where it stands for it. */
const FEET: Readonly<
	Record<Fight, readonly [fore: [number, number], back: [number, number]]>
> = {
	"square-up": [
		[0, 0.36],
		[0.32, 0.72],
	],
	punch: [
		[0.08, 0.4],
		[0, 0],
	],
	kick: [
		[0, 0],
		[0, 0],
	],
	block: [
		[0, 0],
		[0.02, 0.32],
	],
	dodge: [
		[0, 0],
		[0, 0],
	],
};
/** How far a blow is drawn back, and how far it has gone out: all of it when it lands. */
function strikes({ how, since }: Fighting) {
	const { lands } = BLOWS[how === "kick" ? "kick" : "punch"];
	const goes = how === "kick" ? 0.2 : 0.17;
	const out =
		clamp((since - lands + goes) / goes) ** 1.6 *
		(1 - eased(since, lands + 0.14, lands + 0.5));
	const back =
		eased(since, 0.08, lands - goes) * (1 - eased(since, lands - goes, lands));
	return { out, back };
}
/** How far somebody has got out of the way, or has both arms up: all of it as the blow would land. */
const away = ({ since, long }: Fighting) =>
	eased(since, 0, MEETS) * (1 - eased(since, long - 0.75, long));
/** What a blow does that both arms take. */
const jolt = ({ since }: Fighting) =>
	eased(since, MEETS, MEETS + 0.07) * (1 - eased(since, MEETS + 0.07, 0.95));

type Ground = (x: number, z: number) => number;
export function fightingFeet(
	feet: Record<Side, FootNow>,
	built: Built,
	it: Fighting,
	ground: Ground,
): Record<Side, FootNow> {
	const { how, side } = it;
	if (how === "kick") return kicked(feet, built, it);
	if (how === "dodge") return feet;
	const [fore, back] = FEET[how];
	const goes = (span: readonly [number, number]) =>
		span[1] ? there(it, ...span) : 0;
	const steps = {
		"square-up": [0.21, -0.2],
		punch: [0.2, 0],
		block: [0, -0.2],
	}[how] as [number, number];
	return setApart(
		feet,
		built,
		{
			[across(side)]: { out: 0.03, ahead: steps[0] },
			[side]: { out: 0.06, ahead: steps[1], round: 24 },
		} as Record<Side, { out: number; ahead: number; round?: number }>,
		{ [across(side)]: goes(fore), [side]: goes(back) } as Record<Side, number>,
		ground,
	);
}
/** Of a leg's length: how high they kick, and how high whose legs cloth is wound round. */
const HIGH = 0.72;
const WOUND = 0.36;
/** The knee comes up, the foot goes out from there, and back, and down. */
function kicked(
	feet: Record<Side, FootNow>,
	built: Built,
	it: Fighting,
): Record<Side, FootNow> {
	const { since, side, long, other } = it;
	const { lands } = BLOWS.kick;
	const { out } = strikes(it);
	const up =
		eased(since, 0.08, lands - 0.16) *
		(1 - eased(since, lands + 0.42, long - 0.15));
	const high = built.wound ? WOUND : HIGH;
	/** The sole stops before them. */
	const far = other
		? Math.min(
				1.02,
				(other.at.z - other.front(high * built.leg) - 0.03) / built.leg,
			)
		: 1.02;
	return drawnUp(
		feet,
		built,
		side,
		{
			out: 0,
			up: mix(0.52 * (high / HIGH), high, out),
			ahead: mix(0.16, Math.max(0.5, far) - 0.1, out),
			hangs: mix(32, -48, out),
		},
		up,
	);
}

/** Bends and turns them for it, before their legs are set under them. */
export function squared(bones: Bones, built: Built, it: Fighting) {
	const { how, much, since, side } = it;
	const g = sideOf(side);
	const { leg } = built;
	const spine = (turn: (part: number) => ReturnType<typeof about>) => {
		for (const name of ["spine_1", "spine_2", "spine_3"])
			bones.add(name, turn(1 / 3));
	};
	if (how === "dodge") {
		// (Under it and to the side of the hand that is behind.)
		const goes = away(it);
		bones.hips.x += g * 0.1 * leg * goes;
		bones.hips.y -= 0.15 * leg * goes;
		bones.add("hips", about(X, 9 * goes));
		spine((part) =>
			all(
				about(Z, -g * 27 * goes * part),
				about(X, 15 * goes * part),
				about(Y, g * 14 * goes * part),
			),
		);
		return { deep: 0.2 * goes, open: 10 * goes, pitch: 9 * goes };
	}
	const { out, back } = strikes(it);
	if (how === "kick") {
		const { x } = built.feet[side].stands;
		const over = eased(much, 0, 0.7);
		bones.hips.x -= g * Math.abs(x) * 0.85 * over;
		bones.hips.z += 0.06 * leg * out;
		bones.add("hips", all(about(Y, -g * 10 * out), about(X, -9 * out)));
		spine((part) => about(X, (8 * over - 15 * out) * part));
		return { deep: 0, open: 0, pitch: -9 * out };
	}
	/** Degrees that the hand which strikes is behind the other. */
	const round =
		how === "punch"
			? 24 * much + 16 * back - 58 * out
			: how === "block"
				? 10 * away(it)
				: 30 * much;
	const low = how === "block" ? away(it) : much;
	// (On their toes: they never quite stand still.)
	const bobs = how === "square-up" ? 0.006 * much * wave(since, 1.7) : 0;
	const shift = how === "punch" ? 0.09 * out + 0.03 * much : 0;
	bones.hips.z += leg * (shift - (how === "block" ? 0.07 * low : 0));
	bones.hips.y -= leg * (0.05 * low + 0.02 * out) + bobs;
	bones.add("hips", all(about(Y, g * 0.45 * round), about(X, 4 * low)));
	const fore =
		how === "block"
			? 15 * away(it) - 11 * jolt(it)
			: 9 * much + (how === "punch" ? 6 * out : 0);
	spine((part) =>
		all(about(Y, g * 0.55 * round * part), about(X, fore * part)),
	);
	return { deep: 0, open: 8 * low, pitch: 4 * low };
}
/** How their head goes with it: down behind their fists, and never off whom they fight. */
export function ducked(it: Fighting) {
	const { how, much, side } = it;
	const g = sideOf(side);
	if (how === "dodge") return about(Z, -g * 12 * away(it));
	if (how === "block") return about(X, 13 * away(it) - 9 * jolt(it));
	return about(X, 7 * much - (how === "kick" ? 5 * strikes(it).out : 0));
}

/** A fist before the chin: that of the arm which is ahead is a little further out. */
const guard = (ahead: boolean): Put =>
	ahead
		? {
				at: [-0.12, 0.08, 0.66],
				into: [-0.85, 0, -0.45],
				along: [-0.3, 1, 0.45],
				aside: 24,
				curl: FIST,
				low: 1.1,
			}
		: {
				at: [-0.18, 0.05, 0.47],
				into: [-0.85, 0, -0.45],
				along: [-0.35, 1, 0.3],
				aside: 30,
				curl: FIST,
				low: 1.2,
			};
/** Has their arms do it. */
export function fought(
	bones: Bones,
	built: Built,
	it: Fighting,
	free: readonly Side[],
) {
	const { how, side, since } = it;
	const much = how === "block" || how === "dodge" ? away(it) : it.much;
	for (const own of free) {
		if (how === "block") {
			// (Both forearms upright before the face, one before the other.)
			const near = own === side;
			const at = near ? 0.5 : 0.62;
			const turns = put(bones, built, own, {
				at: [-0.24, 0.44, at - 0.07 * jolt(it)],
				into: [-0.25, 0, -1],
				along: [-0.12, 1, 0.12],
				aside: 38,
				curl: FIST,
				low: 1.5,
			});
			laid(bones, turns, much);
			continue;
		}
		const holds = guard(own !== side);
		const bobs = how === "square-up" ? 0.012 * wave(since + 0.1, 1.7) : 0;
		const [x, y, z] = holds.at;
		laid(
			bones,
			put(bones, built, own, { ...holds, at: [x, y + bobs, z] }),
			much,
		);
		if (how !== "punch" || own !== side) continue;
		const { out, back } = strikes(it);
		const shoulder = bones.at(`${own}_arm`);
		if (back > 0)
			laid(
				bones,
				put(bones, built, own, {
					at: [0.24, -0.16, 0.16],
					into: [-1, 0.1, -0.2],
					along: [-0.05, 0.35, 1],
					aside: 14,
					curl: FIST,
					low: 0.4,
				}),
				0.9 * back,
			);
		if (out <= 0) continue;
		// (At their chin, as far as that is not much higher or lower than one's own shoulder.)
		const chin = it.other ? it.other.at.y - 0.14 - shoulder.y : 0;
		const high =
			shoulder.y +
			(it.other
				? clamp(chin, -0.3 * built.arm, 0.3 * built.arm)
				: 0.1 * built.arm);
		const most = shoulder.z + 0.97 * built.reach;
		const far = it.other
			? Math.min(most, it.other.at.z - it.other.front(high) - 0.05)
			: most;
		const palm = new Vector3(
			mix(shoulder.x, 0, 0.75),
			high,
			Math.max(shoulder.z + 0.3 * built.arm, far),
		);
		const { turns } = palmAt(bones, built, own, palm, {
			into: [-0.15, -1, 0],
			along: [-0.12, 0.02, 1],
			aside: 62,
			curl: FIST,
			low: 0.4,
		});
		laid(bones, turns, out);
	}
}
