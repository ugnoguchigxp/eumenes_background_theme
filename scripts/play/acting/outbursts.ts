/** Gestures of whoever cannot help it: they hold their belly for laughing, wipe their tears, let go of a breath, stretch, and nod off. */
import { Vector3 } from "three";
import { arm, laid, onTheWay } from "./arms";
import { by, type Goes, onHead } from "./at-head";
import type { Built } from "./built";
import { laughs } from "./feeling";
import { type Side, sides } from "./people";
import { put, sideOf, type Way, ways } from "./poses";
import { onTrunk } from "./trunk";
import { about, all, Bones, eased, mix, X, Y, Z } from "./turns";

const wave = (t: number, often: number) => Math.sin(2 * Math.PI * often * t);
/** Up from 0 and down again between two times. */
const bump = (t: number, from: number, to: number) =>
	eased(t, from, (from + to) / 2) * (1 - eased(t, (from + to) / 2, to));

type Place = Record<"up" | "round" | "off", number> & { bone: string };
type Lies = { along: Way; aside: number; low: number };
/** A palm on their own trunk, wherever the bone has gone that it lies over: so many metres over the hips, and degrees round to its side. */
function selfAt(
	bones: Bones,
	built: Built,
	side: Side,
	{ bone, up, round, off }: Place,
	along: Way,
) {
	const g = sideOf(side);
	const stands = new Bones(built, built.idle.at(0));
	const high = stands.at("hips").y + up;
	const { at, out } = onTrunk(built.trunk, high, g * round, off);
	const turn = bones.turn(bone).multiply(stands.turn(bone).invert());
	return {
		palm: at.sub(stands.at(bone)).applyQuaternion(turn).add(bones.at(bone)),
		into: out.negate().applyQuaternion(turn),
		along: ways(g, along).applyQuaternion(turn),
	};
}
/** Brings it there; or, if `to` is said, so far on the way from there to another. */
function onSelf(
	bones: Bones,
	built: Built,
	side: Side,
	place: Place,
	lies: Lies,
	{ much, lap }: Goes,
	to?: { place: Place; lies: Lies; part: number },
) {
	const touch = selfAt(bones, built, side, place, lies.along);
	let { aside, low } = lies;
	if (to?.part) {
		const { part } = to;
		const next = selfAt(bones, built, side, to.place, to.lies.along);
		touch.palm
			.lerp(next.palm, part)
			// (Clear of what they wear on the way.)
			.addScaledVector(touch.into, -0.24 * part * (1 - part));
		touch.into.lerp(next.into, part).normalize();
		touch.along.lerp(next.along, part).normalize();
		aside = mix(aside, to.lies.aside, part);
		low = mix(low, to.lies.low, part);
	}
	const how = { aside, low, curl: 0.25, firm: 1, along: touch.along };
	if (!lap) return laid(bones, arm(bones, built, side, touch, how).turns, much);
	const way = onTheWay(lap[side], touch, how, much);
	laid(bones, arm(bones, built, side, ...way).turns, 1);
}

/** How hard they laugh so many seconds after they began: again and again, for as long as they hold their belly. */
const shakes = (since: number) =>
	Math.max(0.35 * laughs(since % 4.6), laughs(since % 6.9));
/** Doubles them up; their shoulders go with it. */
export function doubled(bones: Bones, much: number, since: number) {
	const hard = much * shakes(since);
	bones.add("spine_2", about(X, 7 * hard + 2.6 * hard * wave(since, 4.3)));
	for (const { side, g } of sides)
		bones.add(
			`${side}_shoulder`,
			about(Z, g * (4 * much + 4 * hard * wave(since, 4.3))),
		);
}
export const laughing = (much: number, since: number) => {
	const hard = much * shakes(since);
	return all(
		about(Y, 7 * much * wave(since, 0.31)),
		about(X, mix(-9, 9, hard) * much + 3 * hard * wave(since, 4.3)),
	);
};
/** The belly in both hands, one over the other. */
export function held(
	bones: Bones,
	built: Built,
	free: readonly Side[],
	goes: Goes,
) {
	for (const side of free)
		onSelf(
			bones,
			built,
			side,
			{
				bone: "spine_1",
				up: side === "left" ? 0.13 : 0.07,
				round: side === "left" ? 16 : 22,
				off: 0.022,
			},
			{ along: [-1, 0.1, 0.1], aside: 62, low: 0.5 },
			goes,
		);
}

/** How far a sob goes through them so many seconds after they began: two short ones, and a long breath. */
const sobs = (since: number) => {
	const t = since % 2.1;
	return bump(t, 0.1, 0.5) + 0.8 * bump(t, 0.5, 0.95);
};
export function sobbed(bones: Bones, much: number, since: number) {
	const now = much * sobs(since);
	bones.add("spine_2", about(X, -3 * now));
	for (const { side, g } of sides)
		bones.add(`${side}_shoulder`, about(Z, g * (3 * much + 8 * now)));
}
export const weeping = (much: number, since: number) =>
	about(X, much * (15 - 4 * sobs(since)));
/** Both eyes wiped with the backs of the hands, or one after the other with the one that is free. */
export function wiped(
	bones: Bones,
	built: Built,
	free: readonly Side[],
	goes: Goes,
	since: number,
) {
	const { eyes, lift, lips } = built;
	for (const side of free) {
		const rubs = wave(since, 1.05 + (side === "left" ? 0.12 : 0));
		onHead(
			bones,
			built,
			side,
			by(new Vector3(0, eyes - lift, lips.z), side, [
				0.052 + 0.012 * rubs,
				-0.022 + 0.004 * rubs,
				0.012,
			]),
			{
				into: [-0.25, 0.1, -1],
				along: [-0.55, 1, 0.1],
				aside: 88,
				curl: 1.9,
				low: 1,
			},
			goes,
		);
	}
}

/** Seconds in which whoever is relieved breathes in, and out. */
const [IN, OUT] = [
	[0.35, 1.15],
	[1.25, 2.3],
] as const;
const breath = (since: number) => eased(since, ...IN) - eased(since, ...OUT);
/** How far their eyes are shut for it. */
export const sighs = (since: number) =>
	0.85 * eased(since, 0.7, 1.2) * (1 - eased(since, OUT[1], OUT[1] + 0.35));
export function breathed(bones: Bones, much: number, since: number) {
	const [full, gone] = [breath(since), eased(since, ...OUT)];
	bones.add("spine_2", about(X, much * (7 * gone - 6 * full)));
	for (const { side, g } of sides)
		bones.add(`${side}_shoulder`, about(Z, g * much * (9 * full - 5 * gone)));
}
export const eases = (much: number, since: number) =>
	about(X, much * (13 * eased(since, ...OUT) - 9 * breath(since)));
const breastOf = ({ eyes }: Built, round = -4, off = 0.032) => ({
	place: { bone: "spine_3", up: 0.33 * (eyes / 1.5), round, off },
	lies: { along: [-1, 0.35, 0.05] as const, aside: 102, low: 0.85 },
});
/** A hand flat on the breast, or so many metres off it. */
export function onBreast(
	bones: Bones,
	built: Built,
	side: Side,
	goes: Goes,
	off = 0,
) {
	const { place, lies } = breastOf(built, -4, 0.032 + off);
	onSelf(bones, built, side, place, lies, goes);
}

/** Seconds in which they have been through all their pockets, and begin anew. */
const ROUND = 5.4;
/** When in that they feel for it on the one side, on the other, and in the breast. */
const FEELS = [
	[0, 1.7],
	[1.7, 3.4],
	[3.4, 5.4],
] as const;
/** How far they are at each of these, 0 to 1. */
const feelsAt = (since: number) =>
	FEELS.map(([from, to]) => {
		const t = since % ROUND;
		// (The first begins again where the last ends.)
		return (
			eased(t, from, from + 0.45) *
			(to < ROUND ? 1 - eased(t, to, to + 0.45) : 1 - eased(t, to - 0.45, to))
		);
	}) as [number, number, number];
/** Both hands feel their pockets, the one after the other, and one of them the breast. */
export function searched(
	bones: Bones,
	built: Built,
	hand: Side,
	free: readonly Side[],
	goes: Goes,
	since: number,
) {
	const [first, second, third] = feelsAt(since);
	for (const side of free) {
		const own = side === hand;
		const feels = own ? first : second;
		// (It is lifted, and pats what is there twice in a second.)
		const lifted = (much: number) =>
			0.012 + 0.02 * much * (0.5 - 0.5 * Math.cos(2 * Math.PI * 2.1 * since));
		const breast = breastOf(built, 6, 0.014 + lifted(third));
		onSelf(
			bones,
			built,
			side,
			{ bone: "hips", up: -0.02, round: 58, off: 0.012 + lifted(feels) },
			{ along: [-0.25, -1, 0.25], aside: 52, low: 0.6 },
			goes,
			{ ...breast, part: own ? third : 0 },
		);
	}
}
/** They look where they feel for it. */
export function searches(much: number, since: number, hand: Side) {
	const g = sideOf(hand);
	const [first, second, third] = feelsAt(since);
	return all(
		about(Y, much * g * (17 * (first - second) + 5 * third)),
		about(X, much * (7 + 9 * Math.max(first, second, third))),
	);
}

/** Both arms high over the head, where they pull for a while. */
export function stretched(
	bones: Bones,
	built: Built,
	much: number,
	since: number,
) {
	const x = Math.abs(bones.at("left_arm").x) / built.arm;
	const pulls = eased(since, 1.6, 2.3) * (1 - eased(since, 2.7, 3.2));
	const shakes = 0.004 * pulls * wave(since, 6.1);
	// (Up before them, and not the shorter way: that is now one and now the other for an arm that is turned right over.)
	const up = eased(much, 0.1, 1);
	for (const { side, g } of sides) {
		bones.add(`${side}_shoulder`, about(Z, g * 34 * much));
		laid(
			bones,
			put(bones, built, side, {
				at: [
					mix(0, -x + 0.24, up) + shakes,
					mix(-0.2, 0.94, up) + 0.08 * pulls,
					mix(0.62, 0.02, up) - 0.05 * pulls,
				],
				into: [mix(-0.4, -0.15, up), mix(-0.2, 0.88, up), mix(0.6, 0.45, up)],
				along: [
					mix(-0.7, -0.82, up),
					mix(0.4, 0.22, up),
					mix(0.1, -0.52, up) + 0.04 * g,
				],
				aside: mix(70, 96, up),
				curl: 0.75,
				low: mix(0.9, 0.45, up),
			}),
			eased(much, 0, 0.5),
		);
	}
}
/** Degrees that they lean over to one side and then to the other while they pull. */
export const leansOver = (much: number, since: number) =>
	much * 7 * eased(since, 1.1, 1.9) * (1 - 2 * eased(since, 2, 2.9));

/** Seconds from one time that whoever nods off wakes with a start to the next, and for which they are awake at the end. */
const NODS = 3.6;
const AWAKE = 0.6;
/** How far their head has sunk, and how far a start goes through them. */
export function nodsOff({ since, long }: { since: number; long: number }) {
	const left = long - since - AWAKE;
	const woke = left < 0 ? -left : NODS - (left % NODS);
	const begins = eased(since, 0, 0.9);
	const sinks = left < 0 ? 0 : eased(woke, 0.8, 3.2);
	return {
		sunk: begins * Math.max(1 - eased(woke, 0, 0.32), sinks),
		start: begins * bump(woke, 0.02, 0.6),
	};
}
export function dozed(bones: Bones, now: { since: number; long: number }) {
	const { sunk, start } = nodsOff(now);
	bones.add("spine_2", about(X, 9 * sunk - 5 * start));
	for (const { side, g } of sides)
		bones.add(`${side}_shoulder`, about(Z, g * (6 * start - 4 * sunk)));
}
export const dozing = (now: { since: number; long: number }) => {
	const { sunk, start } = nodsOff(now);
	return all(about(Z, 7 * sunk), about(X, 27 * sunk - 7 * start));
};
