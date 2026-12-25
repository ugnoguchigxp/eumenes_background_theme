/**
 * What somebody's body does as they cast a spell: a hand goes up behind what gathers there, draws back a little, and
 * thrusts it away from them; or it has that lie on its palm, until it goes out.
 */
import { Vector3 } from "three";
import type { PersonNow } from "../../../src/play";
import { SINKS } from "../../../src/play/casting";
import { gathersAt } from "../../../src/player/spells";
import { arm, laid } from "./arms";
import type { Built } from "./built";
import type { Side } from "./people";
import { about, type Bones, eased, X, Y } from "./turns";

type Cast = NonNullable<PersonNow["cast"]>;
/** How far each part of them is with it: 0 as they stand. */
export type Casting = {
	/** The arm on its way to where it gathers, and down again. */
	raised: number;
	/** The hand drawn back before it lets go, and thrust after what has left it. */
	back: number;
	thrust: number;
	/** How much they look at what it is cast at. */
	looks: number;
	held: boolean;
};

/** Seconds that the arm takes to go up; and seconds before and after it lets go in which it draws back and thrusts. */
const RISES = 0.6;
const DRAWS = [-0.5, -0.12] as const;
const THRUSTS = [-0.1, 0.12] as const;

export function castNow({ since: t, long, leaves, on }: Cast): Casting {
	const held = on === undefined;
	// (What lies on their palm goes out as that sinks.)
	const sinks = held ? leaves - 0.05 : long - SINKS;
	const raised = eased(t, 0, RISES) * (1 - eased(t, sinks, long));
	const thrust = held
		? 0
		: eased(t, leaves + THRUSTS[0], leaves + THRUSTS[1]) * raised;
	const back = held
		? 0
		: eased(t, leaves + DRAWS[0], leaves + DRAWS[1]) * (1 - thrust) * raised;
	return { raised, back, thrust, looks: raised * (held ? 0.45 : 1), held };
}

/** Metres from the palm to the middle of what gathers before it; and how far the hand draws back and thrusts, of an arm's length. */
const BEFORE = 0.16;
const DRAWN = 0.1;
const THRUST = 0.24;

/** Turns their breast to it, before their arms are. */
export function braced(
	bones: Bones,
	{ raised, back, thrust, held }: Casting,
	side: Side,
) {
	const g = side === "left" ? 1 : -1;
	// (That shoulder goes back with the hand, and forward with it.)
	const round = g * (14 * back - 16 * thrust - 4 * raised);
	const bend = held ? -5 * raised : 7 * thrust - 4 * back;
	bones.add("spine_2", about(Y, round).multiply(about(X, bend)));
	bones.add("spine_1", about(X, bend / 2));
}

/** Has their hand where it has to be for what gathers. */
export function castWith(
	bones: Bones,
	built: Built,
	{ raised, back, thrust, held }: Casting,
	side: Side,
) {
	if (raised <= 0) return;
	const g = side === "left" ? 1 : -1;
	const { up, ahead } = gathersAt(held ? {} : { on: "" }, built.eyes);
	const middle = new Vector3(0, up - built.lift, ahead);
	const into = held ? Y : new Vector3(-g * 0.12, 0.05, 1).normalize();
	const palm = middle.addScaledVector(into, -BEFORE);
	palm.x += g * 0.02;
	palm.z += built.arm * (THRUST * thrust - DRAWN * back);
	const touch = {
		palm,
		into,
		along: held
			? new Vector3(g * 0.35, 0, 1).normalize()
			: new Vector3(g * 0.18, 1, 0).normalize(),
	};
	const manner = {
		aside: held ? 28 : 46,
		curl: 0.3,
		along: touch.along,
		firm: 0.85,
	};
	laid(bones, arm(bones, built, side, touch, manner).turns, raised);
}
