/** Feet that go somewhere else while whoever does it stays where they are: set apart, drawn up, or kicked out before them. */
import { Vector3 } from "three";
import type { Built } from "./built";
import type { Side } from "./people";
import { sideOf } from "./poses";
import type { FootNow } from "./steps";
import { about, both, eased, mix, X, Y } from "./turns";

/** How high the ground is over a place, in their own frame. */
type Ground = (x: number, z: number) => number;
type Feet = Record<Side, FootNow>;
/** So far to the side of its own hip and ahead, in parts of a leg's length, and degrees that the toes go outwards. */
type Step = { out: number; ahead: number; round?: number };

/** Metres that a foot is raised on its way. */
const RAISED = 0.05;
/** Sets feet down elsewhere on the ground: `parts` is how much of the way each has gone. */
export function setApart(
	feet: Feet,
	{ leg }: Built,
	steps: Record<Side, Step>,
	parts: Record<Side, number>,
	ground: Ground,
): Feet {
	return both((side, g) => {
		const [foot, part] = [feet[side], parts[side]];
		if (!part) return foot;
		const { out, ahead, round = 0 } = steps[side];
		const { x, y, z } = foot.ankle;
		const [toX, toZ] = [x + g * out * leg * part, z + ahead * leg * part];
		const rises = RAISED * Math.sin(Math.PI * part);
		return {
			...foot,
			ankle: new Vector3(toX, y + ground(toX, toZ) - ground(x, z) + rises, toZ),
			turn: about(Y, g * round * part).multiply(foot.turn),
			down: part === 1,
		};
	});
}

/** Where a foot is that is off the ground: how far beside its own hip, over the ground and ahead, of a leg's length; and degrees that its toes hang. */
export type Aloft = { out: number; up: number; ahead: number; hangs: number };
/** Takes one foot off the ground, so far. */
export function drawnUp(
	feet: Feet,
	built: Built,
	side: Side,
	{ out, up, ahead, hangs }: Aloft,
	much: number,
): Feet {
	if (much <= 0) return feet;
	const foot = feet[side];
	const { x, y, z } = foot.ankle;
	const hip = built.feet[side].hip;
	const to = new Vector3(
		sideOf(side) * (hip + out * built.leg),
		y + up * built.leg,
		z + ahead * built.leg,
	);
	return {
		...feet,
		[side]: {
			...foot,
			// (Up first, and then to where it goes.)
			ankle: new Vector3(
				mix(x, to.x, eased(much, 0.1, 1)),
				mix(y, to.y, much),
				mix(z, to.z, eased(much, 0.1, 1)),
			),
			turn: about(X, hangs * much).multiply(foot.turn),
			toes: foot.toes * (1 - much),
			down: false,
		},
	};
}
