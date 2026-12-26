/** Whoever sits at a wheel: they draw it before them, keep their hands on it, and go with the road once they drive. */
import { Matrix4, Vector3 } from "three";
import type { PersonNow } from "../../../src/play";
import { drawnNear } from "../../../src/play/driving";
import type { Around, Hold } from "../../../src/player";
import { arm, between, closed, handAt, laid } from "./arms";
import type { Lap } from "./at-head";
import type { Built } from "./built";
import { REACHING, touched } from "./lifting";
import { about, type Bones, both, clamp, eased, X, Z } from "./turns";

type Sits = NonNullable<PersonNow["sits"]>;
type Road = NonNullable<NonNullable<Sits["wheel"]>["road"]>;

/** Degrees that a sharp bend has them lean over, and that they sit back as they get going. */
const LEANS = 7;
/** Seconds from one look at whoever is with them to the next, and how long each is: else they look at the road. */
const EVERY = 4.6;
const GLANCES = 1.5;

/** What the road does to their back. */
export function shaken(bones: Bones, { leans, bumps }: Road) {
	bones.hips.y += bumps;
	for (const [name, share] of [
		["spine_1", 0.4],
		["spine_2", 0.35],
		["spine_3", 0.25],
	] as const)
		bones.add(
			name,
			about(Z, -LEANS * share * leans).multiply(about(X, 160 * share * bumps)),
		);
}

/** How much of the time they have their eyes on the road, whatever else they look at. `since`: a second that goes on. */
export function onRoad({ goes, wheel }: Road, second: number) {
	const t = second % EVERY;
	const glance = eased(t, 0, 0.35) * (1 - eased(t, GLANCES - 0.35, GLANCES));
	return 0.96 * goes * (1 - glance * (1 - eased(Math.abs(wheel), 0.15, 0.4)));
}

/** Their hands on the wheel, or on the way there: first the one that draws it near, then the other. */
export function steering(
	{ on, back, wheel }: Sits,
	around: Around,
	groundAt: (x: number, z: number) => number,
) {
	const { steers, lies } = around.prop(on);
	if (!steers || !wheel) return undefined;
	const { near, road } = wheel;
	// (They sit with their back to where one stands before it.)
	const place = new Matrix4()
		.makeRotationY(Math.PI)
		.setPosition(0, groundAt(0, -back) + lies, -back);
	const grips = steers.grips(drawnNear(near), road?.wheel ?? 0);
	const much = {
		right: eased(near, 0, 0.24),
		left: eased(near, 0.55, 0.92),
	};
	return {
		place,
		/** How far they are bent to it, and where it is then. */
		bends: eased(near, 0.3, 0.95),
		at: steers.grips(1, 0) as Hold,
		/** Lays them there, and says from where each goes that has hold of it. */
		lay(bones: Bones, built: Built): Partial<Lap> {
			const from: Partial<Record<keyof Lap, Lap[keyof Lap]>> = {};
			both((side) => {
				const part = much[side];
				if (!part) return;
				const to = touched(
					grips[side],
					place,
					0.05 * (1 - eased(part, 0.6, 1)),
				);
				const manner = { ...REACHING, aside: 24, firm: 1, low: 0.3 };
				const way = between(handAt(bones, built, side), to, part);
				const { turns } = arm(bones, built, side, way, manner);
				laid(bones, turns, clamp(part / 0.55));
				if (part < 1) return;
				const { palm, into, along = manner.along, about } = to;
				const curl = manner.curl * (about ? closed(about) : 1);
				from[side] = { palm, into, along, how: { ...manner, curl } };
			});
			return from;
		},
	};
}
/** Straight before them, where the road is. */
export const roadAhead = (eyes: number) => new Vector3(0, 0.62 * eyes, 9);
