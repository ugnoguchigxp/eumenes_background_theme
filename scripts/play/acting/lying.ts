/** Stances of whoever is down on the ground: as angles to it, and then so high that what is lowest of them lies on it. */
import { Quaternion, Vector3 } from "three";
import { arm, laid } from "./arms";
import type { Built } from "./built";
import { covered, endOver, type Ground, lowest, put, raised } from "./keys";
import { type Side, sides } from "./people";
import { about, type Bones, X, Y, Z } from "./turns";

/** Degrees by which a part of a leg goes forward from hanging straight down, seen from the side; and how far the knee goes out. */
export type Leg = {
	thigh: number;
	shin: number;
	out?: number;
	/** Degrees by which the toes point down from straight ahead: at 90 straight down, at 170 back, the instep on the ground. */
	toes: number;
};
export type Lain = {
	/** Metres that the joints of the hips are before them, over the ground, and to their left. Without `high` they lie on it. */
	hips: { ahead: number; high?: number; aside?: number };
	/** Degrees that the hips are bent forward: at 90 they lie on their face, at -90 on their back. And how far over to their left side they are rolled. */
	pitch: number;
	roll?: number;
	/** How far their back is bent forward over that, and their head; and how far this is turned to the left. */
	bend?: number;
	head?: number;
	looks?: number;
	legs: Leg | Record<Side, Leg>;
};

/** Metres of flesh that gives where they lie. */
const GIVES = 0.008;
/** A shin that goes back further than so many degrees is that of whoever kneels. */
const KNEELS = -45;
const one = (legs: Lain["legs"], side: Side): Leg =>
	"thigh" in legs ? legs : legs[side];
const middle = (bones: Bones) =>
	bones.at("left_leg").add(bones.at("right_leg")).multiplyScalar(0.5);

/** Has them be so; their arms go along with their back until something is done with them. */
export function lain(
	bones: Bones,
	built: Built,
	{ hips, pitch, roll = 0, bend = 0, head = 0, looks = 0, legs }: Lain,
	groundAt: Ground,
) {
	const whole = about(Z, -roll).multiply(about(X, pitch));
	bones.face("hips", whole.clone());
	for (const name of ["spine_1", "spine_2", "spine_3"])
		bones.add(name, about(X, bend / 3));
	bones.add("neck", about(Y, 0.4 * looks).multiply(about(X, 0.45 * head)));
	bones.add("head", about(Y, 0.6 * looks).multiply(about(X, 0.55 * head)));
	/** The angles of the legs are to the ground, and go along with a roll. */
	const rolled = about(Z, -roll);
	for (const { side, g } of sides) {
		const { thigh, shin, out = 0, toes } = one(legs, side);
		const down = (degrees: number, open: number) =>
			rolled
				.clone()
				.multiply(about(X, -degrees))
				.multiply(about(Z, g * open));
		bones.face(`${side}_leg`, down(thigh, out));
		bones.face(`${side}_knee`, down(shin, 0.4 * out));
		bones.face(
			`${side}_foot`,
			rolled
				.clone()
				.multiply(about(X, toes))
				.multiply(about(Y, g * 8)),
		);
		bones.turns.set(`${side}_toe_base`, new Quaternion());
	}
	const now = middle(bones);
	bones.hips.x += (hips.aside ?? 0) - now.x;
	bones.hips.z += hips.ahead - now.z;
	bones.hips.y +=
		groundAt(hips.aside ?? 0, hips.ahead) + (hips.high ?? 0.3) - now.y;
	const lays = () => {
		if (hips.high === undefined)
			bones.hips.y -= lowest(bones, built, groundAt) + GIVES;
	};
	lays();
	// (Whoever kneels has a shin on the ground, and goes up on their toes with it as far as their foot takes.)
	for (let i = 0; i < 3; i++) {
		for (const { side } of sides) {
			const low = endOver(bones, built, [side, "leg"], groundAt) + GIVES;
			if (low >= 0 || one(legs, side).shin > KNEELS) continue;
			const [knee, foot] = [`${side}_knee`, `${side}_foot`];
			const [at, turn] = [bones.at(foot).sub(bones.at(knee)), bones.turn(foot)];
			const up = (Math.min(0.5, -low / at.length()) * 180) / Math.PI;
			const axis = X.clone().applyQuaternion(rolled);
			bones.face(knee, about(axis, up).multiply(bones.turn(knee)));
			bones.face(foot, turn);
		}
		lays();
	}
	raised(bones, built, groundAt, undefined, ["leg"]);
	covered(bones);
	return bones;
}

/** Sets a foot down flat where it is to stand, or on its toes, so many degrees over them. */
export function planted(
	bones: Bones,
	side: Side,
	ankle: Vector3,
	turn: Quaternion,
) {
	put(bones, side, "leg", ankle, turn);
	covered(bones);
}

/** Metres that a palm is over the ground when it is on it. */
const PALM = 0.014;
/** Degrees that a thumb is raised to the height of the fingers. */
const THUMB = 24;
/** Lays a palm on the ground so far to the side of their middle and before them; the elbow goes so many degrees off to the side, 0 being behind them. */
export function handDown(
	bones: Bones,
	built: Built,
	side: Side,
	[x, z]: readonly [number, number],
	groundAt: Ground,
	{ aside = 35, low = -0.2, fingers = 12, over = 0 } = {},
) {
	const g = side === "left" ? 1 : -1;
	const along = new Vector3(
		-g * Math.sin((fingers * Math.PI) / 180),
		0,
		Math.cos((fingers * Math.PI) / 180),
	);
	laid(
		bones,
		arm(
			bones,
			built,
			side,
			{
				palm: new Vector3(x, groundAt(x, z) + PALM + over, z),
				into: new Vector3(0, -1, 0),
				along,
			},
			{ aside, curl: 0, along, firm: 1, low },
		).turns,
		1,
	);
	// (A thumb hangs down from a hand, but not from one that lies flat.)
	const { across } = built.hands[side];
	bones.turns.set(
		`${side}_hand_thumb_1`,
		new Quaternion().setFromAxisAngle(across, (-THUMB * Math.PI) / 180),
	);
}
/** Lets an arm hang, or puts it so: degrees that it goes forward from straight down, the elbow's bend, and how far out. */
export function hangs(
	bones: Bones,
	side: Side,
	{ fore, bend = 12, out = 6 }: { fore: number; bend?: number; out?: number },
) {
	const g = side === "left" ? 1 : -1;
	aimed(bones, side, about(Z, g * out).multiply(about(X, -fore)), bend);
}
/** Turns an arm that hangs straight down so, its elbow bent by so many degrees. */
export function aimed(
	bones: Bones,
	side: Side,
	goes: Quaternion,
	bend: number,
) {
	const [a, b, c] = ["arm", "elbow", "hand"].map((name) =>
		bones.rest(`${side}_${name}`),
	) as [Vector3, Vector3, Vector3];
	const down = new Vector3(0, -1, 0);
	const upper = new Quaternion().setFromUnitVectors(
		b.clone().sub(a).normalize(),
		down,
	);
	const lower = new Quaternion().setFromUnitVectors(
		c.clone().sub(b).normalize(),
		down,
	);
	bones.face(`${side}_arm`, goes.clone().multiply(upper));
	const fore = goes.clone().multiply(about(X, -bend));
	bones.face(`${side}_elbow`, fore.multiply(lower));
	bones.turns.set(`${side}_arm_twist`, new Quaternion());
	bones.turns.set(`${side}_hand`, new Quaternion());
	bones.turns.set(`${side}_forearm_twist`, new Quaternion());
	bones.turns.set(`${side}_forearm_wrist`, new Quaternion());
}
/** Where the joint between two parts of a person is, over the ground as it is there. */
export const shoulders = (bones: Bones) =>
	bones.at("left_arm").add(bones.at("right_arm")).multiplyScalar(0.5);
