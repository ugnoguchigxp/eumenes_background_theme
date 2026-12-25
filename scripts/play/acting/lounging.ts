/** What whoever sits does of themselves: they lean forward over their knees, or back, fold their arms, or lay one leg over the other. */
import { Vector3 } from "three";
import type { MannersNow, Sitting } from "../../../src/play/manners";
import type { PersonNow } from "../../../src/play";
import type { Built } from "./built";
import type { Side } from "./people";
import { sideOf } from "./poses";
import type { Seated } from "./sitting";
import { about, type Bones, clamp, eased, mix, X, Z } from "./turns";

type Rests = MannersNow["rests"];
const muchOf = (rests: Rests, how: Sitting) =>
	rests?.find((it) => it.how === how)?.much ?? 0;
/** How far they have their arms folded. */
export const foldedBy = (rests: Rests, free: number) =>
	free * muchOf(rests, "folded");

/** Degrees that their hips and their back bend forward, and back. */
const FORE = [5, 17] as const;
const BACK = [-3, -7] as const;
/** Where the ankle of the leg that is over the other is, from the joint of its hip: across, down and ahead, of the length of a leg. */
const ACROSS = [0.31, -0.2, 0.62] as const;
/** How far cloth and flesh are over the line of a thigh at the most, of the same, for the other to lie on it. */
const THICK = 0.172;
/** Degrees that the foot of it hangs, and that they lean over to the other side for it. */
const HANGS = 24;
const LEANS = 3;

/**
 * Bends whoever sits so, before their legs are set under them, and says where their feet and their hands are for it.
 * `free`: how far they have nothing else to do.
 */
export function lounged(
	bones: Bones,
	built: Built,
	seat: Seated,
	{ kind, how }: NonNullable<PersonNow["sits"]>,
	rests: Rests,
	free: number,
) {
	const there = free * eased(how, 0.85, 1);
	const [fore, back] = (["forward", "back"] as const).map(
		(it) => there * muchOf(rests, it),
	) as [number, number];
	const hips = FORE[0] * fore + BACK[0] * back;
	bones.add("hips", about(X, hips));
	for (const name of ["spine_1", "spine_2", "spine_3"])
		bones.add(name, about(X, (FORE[1] * fore + BACK[1] * back) / 3));
	seat.bent = { ...seat.bent, pitch: seat.bent.pitch + hips };
	// (Hands that go far out come through what hangs over their knees.)
	seat.out = built.apron ? 0 : fore;
	const side: Side = built.seed % 2 ? "left" : "right";
	const over = there * muchOf(rests, "crossed");
	// (Not with cloth wound round both legs or thick thighs, nor where no foot is on the ground.)
	const can = kind === "chair" && !seat.hangs && !built.wound && !built.apron;
	if (over && can && seat.over[side] < THICK * built.leg)
		crossing(bones, built, seat, side, over);
}
function crossing(
	bones: Bones,
	built: Built,
	seat: Seated,
	side: Side,
	much: number,
) {
	const g = sideOf(side);
	const foot = seat.feet[side];
	const [x, y, z] = ACROSS;
	const to = bones
		.at(`${side}_leg`)
		.add(new Vector3(-g * x, y, z).multiplyScalar(built.leg));
	/** Up and over the other knee, and not through it. */
	const top = new Vector3(
		foot.ankle.x + g * 0.02,
		to.y + 0.16 * built.leg,
		to.z + 0.06 * built.leg,
	);
	const t = clamp(much);
	const ankle = foot.ankle
		.clone()
		.lerp(top, t)
		.lerp(top.clone().lerp(to, t), t);
	seat.feet = {
		...seat.feet,
		[side]: {
			...foot,
			ankle,
			turn: about(X, HANGS * t).multiply(foot.turn),
			down: false,
		},
	};
	bones.add("hips", about(Z, g * LEANS * t));
	bones.add("spine_1", about(Z, -g * LEANS * t));
	seat.crossed = { side, much: t };
	seat.bent = { ...seat.bent, open: mix(seat.bent.open, 0, t) };
}
