/**
 * A bow in somebody's hand: they strain at it for nothing, bend it to its string, or shoot with it. It is held out to
 * their side, so that an arrow goes across the stage; the other hand draws the string to their jaw, and lets it go.
 */
import { type Matrix4, Quaternion, Vector3 } from "three";
import {
	type Archery,
	bowAt,
	BOWS,
	DRAWS,
	LOOSED,
	strained,
	STRINGS,
} from "../../../src/play";
import type { Grip, PropDrawn } from "../../../src/player";
import { arm, laid } from "./arms";
import type { Built } from "./built";
import { setApart } from "./footwork";
import type { Side } from "./people";
import { sideOf } from "./poses";
import { turnedBy } from "./single";
import type { FootNow } from "./steps";
import { about, all, type Bones, clamp, eased, mix, span, X, Z } from "./turns";
import type { Placed, Using } from "./using";

type Draws = NonNullable<PropDrawn["draws"]>;
/** Degrees from straight before them to where they shoot, and to where they hold a bow as they lay an arrow on it. */
const ASIDE = 78;
const FIRST = 38;
/** From when to when they lower it after a shot. */
const LOWERS = [4.6, 6.2] as const;

/** How far they are with it. */
export function archer({
	how,
	since,
}: {
	how: Archery;
	since: number;
}): Pick<Using, "much" | "back" | "goes" | "looks" | "bends"> {
	const none = { when: 0, knees: 0, back: 0 };
	if (how === "shoot") {
		const much = span(since, 0, 1.05) * (1 - span(since, ...LOWERS));
		return {
			much,
			goes: eased(since, ...DRAWS),
			back: eased(since, LOOSED, LOOSED + 0.22),
			looks: eased(since, 0.9, 1.9) * (1 - eased(since, ...LOWERS)),
			bends: none,
		};
	}
	const long = BOWS[how];
	const much = span(since, 0, 1.2) * (1 - span(since, long - 1.25, long));
	const goes =
		how === "bend"
			? strained(since)
			: eased(since, STRINGS[0] - 0.2, STRINGS[1]) *
				(1 - eased(since, STRINGS[1] + 0.2, STRINGS[1] + 0.8));
	const deep = how === "bend" ? 0.34 : 0.14;
	return {
		much,
		goes,
		back: 0,
		looks: much,
		bends: {
			...none,
			knees: 0.22 * much + deep * goes,
			back: 0.2 * much + 0.6 * deep * goes,
		},
	};
}

/** Which way an arrow goes that is shot so many degrees aside, level. */
const ways = (g: number, degrees: number) => {
	const by = (degrees * Math.PI) / 180;
	return new Vector3(g * Math.sin(by), 0, Math.cos(by));
};
/** What they look at who shoot. */
export const targetOf = (side: Side, eyes: number) =>
	ways(sideOf(side), ASIDE)
		.multiplyScalar(5)
		.setY(0.98 * eyes);

/** Where a bow is that somebody has in that hand. */
export function bowed(
	bones: Bones,
	how: Archery,
	carried: Placed,
	{
		built,
		grip,
		side,
		use,
		draws,
	}: { built: Built; grip: Grip; side: Side; use: Using; draws: Draws },
	{
		round,
		toward,
	}: Record<"round" | "toward", (a: Placed, b: Placed, t: number) => Placed>,
): Placed {
	const g = sideOf(side);
	const long = built.arm;
	const palm = new Vector3(...grip.palm);
	if (how !== "shoot") {
		const at = bones
			.at(`${side}_arm`)
			.add(new Vector3(-g * 0.34 * long, -0.72 * long, 0.5 * long));
		// (Aslant before them, or it would hide their face, its lower end by their foot; what is long goes more aside.)
		const half = 1.6 * new Vector3(...draws.limb(0).palm).sub(palm).length();
		const leans =
			(Math.acos(clamp((at.y - 0.1) / half, 0.35, 0.8)) * 180) / Math.PI;
		return toward(
			carried,
			{
				turn: all(about(Z, g * leans), about(X, 10 - 16 * use.goes)).multiply(
					turnedBy(grip, new Vector3(-g, 0, 0), new Vector3(0, 0, 1)),
				),
				palm: at,
			},
			use.much,
		);
	}
	const turned = (degrees: number, up: number) => {
		const way = ways(g, degrees).setY(up).normalize();
		const looks = new Vector3(0, 0, 1);
		looks.addScaledVector(way, -looks.dot(way)).normalize();
		return { way, turn: turnedBy(grip, looks, way) };
	};
	const shoulders = bones.at("left_arm").lerp(bones.at("right_arm"), 0.5);
	const near = turned(FIRST, -0.24);
	const first: Placed = {
		turn: near.turn,
		palm: shoulders.add(
			new Vector3(g * 0.42 * long, -0.36 * long, 0.66 * long),
		),
	};
	const full = turned(ASIDE, 0);
	// (The string comes to the corner of their mouth, and the hand under their jaw.)
	const jaw = bones
		.carried("head", built.lips)
		.addScaledVector(full.way, -0.03)
		.add(new Vector3(0, -0.02, 0.012));
	const drawn: Placed = {
		turn: full.turn,
		palm: palm
			.sub(new Vector3(...draws.string(1)))
			.applyQuaternion(full.turn)
			.add(jaw),
	};
	return round(carried, toward(first, drawn, use.goes), use.much);
}

/** Metres from the string to the middle of the palm behind it, and that a hand goes back as it lets go. */
const BEHIND = 0.07;
const SLIPS = 0.075;
/** The hand that has no bow: on its string, or on its upper half to bend that. */
export function atBow(
	bones: Bones,
	built: Built,
	side: Side,
	{
		how,
		since,
		much: slack = 0,
	}: { how: Archery; since: number; much?: number },
	use: Using,
	grip: Grip,
	draws: Draws,
	place: Matrix4,
) {
	const turn = new Quaternion().setFromRotationMatrix(place);
	const own = (it: readonly [number, number, number]) =>
		new Vector3(...it).applyQuaternion(turn);
	const now = bowAt(how, since);
	if (how !== "shoot") {
		const limb = draws.limb(Math.max(0, slack - now.gives));
		const along = own(grip.into).negate();
		const { turns } = arm(
			bones,
			built,
			side,
			{
				palm: new Vector3(...limb.palm).applyMatrix4(place),
				into: own(limb.into),
				about: limb.about ?? 0,
				along,
			},
			{ aside: 58, curl: 1.15, along, firm: 1, low: 0.6 },
		);
		const lets = eased(since, BOWS[how] - 1.5, BOWS[how] - 0.05);
		laid(bones, turns, eased(since, 0.1, 1.4) * (1 - lets));
		return;
	}
	const way = own(grip.along!);
	const palm = new Vector3(...draws.string(since < LOOSED ? now.pulled : 1))
		.applyMatrix4(place)
		.addScaledVector(way, -BEHIND - SLIPS * use.back);
	const into = own(grip.into).negate();
	const { turns } = arm(
		bones,
		built,
		side,
		{ palm, into, along: way },
		{
			aside: mix(60, 90, use.goes),
			curl: mix(1.55, 0.3, use.back),
			along: way,
			firm: 1,
			low: mix(0.7, 0.35, use.goes),
		},
	);
	const lets = eased(since, LOWERS[0] - 0.4, LOWERS[1]);
	laid(bones, turns, eased(since, 0.2, 1.4) * (1 - lets));
}

/** Feet apart for it, the one on the side of the bow turned that way. */
export function archerFeet(
	feet: Record<Side, FootNow>,
	built: Built,
	{ how, since, side }: { how: Archery; since: number; side: Side },
	ground: (x: number, z: number) => number,
) {
	const left = BOWS[how] - since;
	const goes = (a: number, b: number) =>
		Math.min(eased(since, a, b), eased(left, a, b));
	const other: Side = side === "left" ? "right" : "left";
	const wide = how === "shoot" ? 0.13 : 0.08;
	const steps = {
		[side]: { out: wide, ahead: 0, round: how === "shoot" ? 34 : 8 },
		[other]: { out: wide * 0.6, ahead: how === "shoot" ? 0 : -0.1, round: 6 },
	} as Record<Side, { out: number; ahead: number; round: number }>;
	const parts = {
		[side]: goes(0.05, 0.45),
		[other]: goes(0.4, 0.8),
	} as Record<Side, number>;
	return setApart(feet, built, steps, parts, ground);
}
