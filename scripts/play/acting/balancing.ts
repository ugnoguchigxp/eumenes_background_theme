/** Standing on one leg: the other foot is at its knee, and the arms out to both sides keep them up. */
import { laid } from "./arms";
import type { Built } from "./built";
import { drawnUp } from "./footwork";
import type { Side } from "./people";
import { put, sideOf } from "./poses";
import type { FootNow } from "./steps";
import { about, type Bones, eased, X, Z } from "./turns";

/** How far they sway to their left, -1 to 1, so many seconds after they began: never quite the same. */
const sways = (since: number) =>
	0.6 * Math.sin(2.1 * since) + 0.4 * Math.sin(3.7 * since + 1);
/** Of how far they are in it: the weight goes over first, and then the foot comes up. */
const over = (much: number) => eased(much, 0, 0.62);
const up = (much: number) => eased(much, 0.4, 1);

/** `side`: the foot that comes up. */
export const oneFooted = (
	feet: Record<Side, FootNow>,
	built: Built,
	side: Side,
	much: number,
) =>
	drawnUp(
		feet,
		built,
		side,
		{ out: -0.07, up: 0.44, ahead: 0.1, hangs: 34 },
		up(much),
	);
/** Their weight goes over the other foot. */
export function balanced(
	bones: Bones,
	built: Built,
	side: Side,
	much: number,
	since: number,
) {
	const g = sideOf(side);
	const { x } = built.feet[side].stands;
	const sway = up(much) * sways(since);
	bones.hips.x -= g * Math.abs(x) * 0.92 * over(much);
	bones.add("hips", about(Z, g * 3 * up(much) + 1.6 * sway));
	bones.add("spine_1", about(Z, -g * 3 * up(much) - 3.4 * sway));
	bones.add("spine_2", about(X, 2 * much));
}
/** An arm out to its side, that goes up and down as they sway: bent, for somebody may stand next to them. */
export function outstretched(
	bones: Bones,
	built: Built,
	side: Side,
	much: number,
	since: number,
) {
	const goes = 0.13 * sideOf(side) * up(much) * sways(since - 0.12);
	laid(
		bones,
		put(bones, built, side, {
			at: [0.46, -0.04 - goes, 0.42],
			into: [0, -1, 0.1],
			along: [0.42, 0.34 - goes, 0.8],
			aside: 62,
			curl: 0.2,
			low: 1,
		}),
		much,
	);
}
