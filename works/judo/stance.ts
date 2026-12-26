/** How they stand with hold of each other, and how one lies who has been thrown. */
import type { Foot, Hand, Moves, V } from "../../film/fighting/body";
import { drawnUp, hung, lapel, sleeve, type Writer } from "./pair";

/** Both by the right: that foot is a little ahead, that hand has the lapel. */
export const stands = (ahead: number, left = 0): Moves => ({
	hips: [ahead, left, 0.05],
	turn: [9, 5, 0],
	chest: [2, 9, 0],
	head: [0, 4, 0, 0.8],
	right: { at: [ahead + 0.17, left - 0.13], yaw: -10 },
	left: { at: [ahead - 0.03, left + 0.15], yaw: 24 },
	rightHand: lapel(),
	leftHand: sleeve("right"),
	face: { angry: 0.45 },
	bobs: 0.6,
	lies: 0,
});
/** The free arm beats the mat, palm down, half away from the body. */
export const beats: Hand = {
	at: [0.8, -0.5, -0.16],
	into: [0.1, 0, -1],
	along: [0.8, -0.6, 0],
	aside: 130,
	low: -0.7,
	curl: 0.3,
};
/** And before that it is held ready before them. */
export const ready: Hand = {
	at: [0.3, 0.1, 0.72],
	into: [-0.2, -1, 0],
	along: [0, 0.3, 1],
	aside: 85,
	low: 0.1,
	curl: 0.5,
};
/** The right arm, held by its sleeve. */
export const held: Hand = {
	...ready,
	at: drawnUp(),
	aside: 60,
	low: 0,
	curl: 1,
	limp: 0.7,
};
/** The hand that has let go of the lapel: before the body, and later down by it. */
export const free: Hand = {
	...ready,
	at: [0.12, -0.32, 0.62],
	aside: 60,
	low: 0.8,
	curl: 1.4,
};
const down: Hand = { ...free, at: [0.16, -0.8, 0.3] };
/** Bent so (`stoops`) he keeps the sleeve while the other lies there, lets go of it, and stands over him. */
export function leaves(
	white: Writer,
	second: number,
	stoops: Moves,
	hips: V,
	round = 0,
) {
	white.plain(second - 0.24, stoops, "stop");
	white.plain(second, { leftHand: sleeve("right", 0.2), ...stoops });
	white.plain(second + 0.34, { leftHand: free });
	white.plain(
		second + 0.8,
		{
			hips,
			turn: [round, 12, 0],
			chest: [0, 12, 0],
			head: [0, 8, 0, 0.8],
			leftHand: down,
			rightHand: down,
		},
		"stop",
	);
}

/** Writes for somebody what happens so much later than it says, and so far ahead of there. */
export function later(who: Writer, by: number, ahead = 0): Writer {
	const foot = (it: Foot): Foot =>
		typeof it.at === "function"
			? it
			: { ...it, at: [it.at[0] + ahead, it.at[1]] };
	const moved = ({ hips, left, right, ...rest }: Moves): Moves => ({
		...rest,
		...(hips && {
			hips:
				typeof hips === "function" ? hips : [hips[0] + ahead, hips[1], hips[2]],
		}),
		...(left && { left: foot(left) }),
		...(right && { right: foot(right) }),
	});
	return {
		plain: (at, moves, ease, late) =>
			who.plain(at + by, moved(moves), ease, late),
		step: (side, [from, to], there, up) =>
			who.step(side, [from + by, to + by], foot(there), up),
	};
}
/** Whoever is pulled or pushed: the head stays behind, and comes after. */
export const JERKED = { chest: 0.03, head: 0.08 } as const;

/** They have come to grips, a moment ago; so far from each other they stand. */
export const APART = 0.37;
export const at = stands(-APART);
export function gripped(white: Writer, blue: Writer) {
	white.plain(0, at, "stop");
	blue.plain(0, at, "stop");
}
/** He lies there and gets his breath again. `lets`: when nobody holds his right arm any more. */
export function lies(
	blue: Writer,
	second: number,
	out: number,
	lets: number,
	drawn = held,
) {
	blue.plain(lets, { rightHand: drawn });
	blue.plain(
		lets + 0.4,
		{
			rightHand: {
				...beats,
				at: [0.5, -0.62, 0.02],
				into: [-0.4, 0, -1],
				curl: 1,
			},
		},
		"stop",
	);
	blue.plain(
		second,
		{
			right: {
				at: hung("right", [out, -0.93, 0.03]),
				loose: 0.9,
				knee: [0.5, 0, 1],
			},
			left: {
				at: hung("left", [0.24, -0.64, 0.02]),
				loose: 0.7,
				knee: [0.6, 0, 1],
			},
			chest: [0, 6, 0],
			head: [0, 10, 0, 0],
			face: { hurt: 0.5, shut: 0.2, gasps: 0.4 },
		},
		"stop",
	);
}
