/** How people stand and move, as turns of their bones. */
import { Matrix4, Quaternion, Vector3 } from "three";
import type { Person } from "./asked";
import type { Piece } from "./piece";
import {
	bent,
	hems,
	moved,
	type Rig,
	type Side,
	sides,
	type Stance,
} from "./rig";

interface Arm {
	/** Degrees from hanging straight down, outward and forward. */
	out: number;
	fore: number;
	/** How far the elbow is bent, and which way it points: 0 back; hanging, minus is outward, and the hand
	 * comes in before the thigh. With a place to go to, plus is outward. */
	bend: number;
	turn: number;
	/** How far the back of the hand comes round to the front. */
	twist: number;
	wrist: number;
	/** Nearer 1, a fist. */
	grip: number;
	/** Where the wrist goes instead: metres beyond the side, the front or the back of the body and what it wears,
	 * and above the hips; at the side also how far forward. */
	to?: {
		by: "side" | "front" | "back";
		off: number;
		up: number;
		fore?: number;
	};
	/** The same as a place, once the body is known. */
	goal?: [number, number, number];
	/** How much of its usual way back it swings in a walk: less where a bag or a cloak hangs behind it. */
	back?: number;
	/** How much of it is there yet: 1, or less on the way to where its angles have it. */
	there?: number;
}
interface Leg {
	/** Metres outward from under the hip and forward, and the heel off the floor. */
	out: number;
	fore: number;
	up: number;
	/** Degrees outward, and the toes down. */
	turn: number;
	tip: number;
	/** How far the toes bend back up, so that they lie flat while the heel rises. */
	toes: number;
}
export interface Pose {
	/** Metres the hips go: to the left, up, forward. */
	hips: [number, number, number];
	/** Degrees: leaning to the left, turning to the left, bending forward. */
	pelvis: [number, number, number];
	chest: [number, number, number];
	head: [number, number, number];
	arms: Record<Side, Arm>;
	legs: Record<Side, Leg>;
	/** The right hand leans on a stick. */
	stick?: boolean;
}
const arm = (own: Partial<Arm> = {}): Arm => ({
	out: 3,
	fore: -2,
	bend: 12,
	turn: -10,
	twist: 62,
	wrist: -5,
	grip: 0.42,
	...own,
});
const leg = (own: Partial<Leg> = {}): Leg => ({
	out: 0.008,
	fore: 0,
	up: 0,
	turn: 11,
	tip: 0,
	toes: 0,
	...own,
});
const pose = (own: Partial<Pose> = {}): Pose => ({
	hips: [0, 0, 0],
	pelvis: [0, 0, 2],
	chest: [0, 0, -1],
	head: [0, 0, 0],
	arms: { left: arm(), right: arm({ bend: 15, out: 5 }) },
	legs: { left: leg(), right: leg() },
	...own,
});
interface Choice {
	label: string;
	/** How many of ten stand so. */
	often: number;
	/** Only of who has pockets, or is so old. */
	pockets?: boolean;
	from?: number;
	make: () => Pose;
}
/** A hand as deep in a trouser or coat pocket as it goes: the cloth hides it. */
const pocketed = arm({
	to: { by: "side", off: -0.072, up: 0.004, fore: 0.05 },
	turn: 46,
	twist: 0,
	wrist: 34,
	grip: 0.2,
});
export const poses: Record<string, Choice> = {
	plain: { label: "まっすぐ", often: 0.8, make: () => pose() },
	left: {
		label: "左足に重心",
		often: 2,
		make: () =>
			pose({
				hips: [0.028, 0, 0],
				pelvis: [3.5, 4, 2],
				chest: [-5, -4, -1],
				head: [2, 3, 0],
				arms: {
					left: arm({ out: 6 }),
					right: arm({ out: 6, fore: 1, bend: 17 }),
				},
				legs: {
					left: leg({ out: -0.012 }),
					right: leg({ out: 0.036, fore: 0.05, turn: 17 }),
				},
			}),
	},
	right: {
		label: "右足に重心",
		often: 2,
		make: () =>
			pose({
				hips: [-0.028, 0, 0],
				pelvis: [-3.5, -4, 2],
				chest: [5, 4, -1],
				head: [-2, -3, 0],
				arms: {
					left: arm({ out: 6, fore: 1, bend: 17 }),
					right: arm({ out: 6 }),
				},
				legs: {
					left: leg({ out: 0.036, fore: 0.05, turn: 17 }),
					right: leg({ out: -0.012 }),
				},
			}),
	},
	open: {
		label: "足を開く",
		often: 0.9,
		make: () =>
			pose({
				chest: [0, 0, -3],
				arms: {
					left: arm({ out: 8, fore: 1, bend: 14, twist: 18, grip: 0.4 }),
					right: arm({ out: 8, fore: 1, bend: 14, twist: 18, grip: 0.4 }),
				},
				legs: {
					left: leg({ out: 0.06, turn: 15 }),
					right: leg({ out: 0.06, turn: 15 }),
				},
			}),
	},
	hip: {
		label: "片手を腰に",
		often: 0.8,
		make: () =>
			pose({
				hips: [-0.024, 0, 0],
				pelvis: [-3, -3, 2],
				chest: [4, 3, -1],
				head: [-2, -2, 0],
				arms: {
					left: arm({ out: 6, fore: 3 }),
					right: arm({
						to: { by: "side", off: 0.028, up: 0.09, fore: -0.02 },
						turn: 62,
						twist: 20,
						wrist: 46,
						grip: 0.4,
					}),
				},
				legs: {
					left: leg({ out: 0.045, fore: 0.03, turn: 15 }),
					right: leg({ out: -0.008 }),
				},
			}),
	},
	front: {
		label: "前で手を組む",
		often: 0.5,
		make: () =>
			pose({
				arms: {
					left: arm({
						to: { by: "front", off: 0.035, up: 0.045 },
						turn: 38,
						twist: 62,
						wrist: 14,
						grip: 0.34,
					}),
					right: arm({
						to: { by: "front", off: 0.062, up: 0.077 },
						turn: 38,
						twist: 62,
						wrist: 14,
						grip: 0.34,
					}),
				},
				legs: { left: leg({ out: -0.01 }), right: leg({ out: -0.01 }) },
			}),
	},
	behind: {
		label: "後ろで手を組む",
		// Seen from before, whoever stands so may seem to have no arms.
		often: 0.12,
		make: () =>
			pose({
				chest: [0, 0, -4],
				arms: {
					left: arm({
						to: { by: "back", off: 0.03, up: 0.03 },
						turn: 60,
						twist: -70,
						wrist: 6,
						grip: 0.4,
					}),
					right: arm({
						to: { by: "back", off: 0.056, up: -0.005 },
						turn: 60,
						twist: -70,
						wrist: 6,
						grip: 0.4,
					}),
				},
				legs: {
					left: leg({ out: 0.02, turn: 12 }),
					right: leg({ out: 0.02, turn: 12 }),
				},
			}),
	},
	pocket: {
		label: "片手をポケットに",
		often: 1.5,
		pockets: true,
		make: () =>
			pose({
				hips: [0.026, 0, 0],
				pelvis: [3, 3, 2],
				chest: [-4.5, -4, -1],
				head: [2, 4, 0],
				arms: { left: arm(), right: { ...pocketed } },
				legs: {
					left: leg({ out: -0.01 }),
					right: leg({ out: 0.045, fore: 0.05, turn: 17 }),
				},
			}),
	},
	pockets: {
		label: "両手をポケットに",
		often: 1.1,
		pockets: true,
		make: () =>
			pose({
				arms: { left: { ...pocketed }, right: { ...pocketed } },
				legs: {
					left: leg({ out: 0.03, turn: 14 }),
					right: leg({ out: 0.02, fore: 0.02, turn: 11 }),
				},
			}),
	},
	cane: {
		label: "杖をつく",
		often: 3,
		from: 68,
		make: () =>
			pose({
				stick: true,
				hips: [-0.012, 0, 0],
				pelvis: [-1.5, 0, 3],
				chest: [1, 0, 3],
				arms: {
					left: arm({ out: 5 }),
					right: arm({
						to: { by: "side", off: 0.05, up: -0.03, fore: 0.15 },
						turn: 30,
						twist: 8,
						wrist: 2,
						grip: 0.85,
					}),
				},
			}),
	},
};
/** A stance as one person takes it: nobody stands just as the next one does. `within` throws a number. */
export function taken(
	pose: Pose,
	within: (low: number, high: number) => number,
	{ sex, body }: Pick<Person, "sex" | "body">,
): Pose {
	const out = structuredClone(pose);
	const strong = Math.min(1, Math.max(0, (body.muscle ?? 0) / 1.5));
	const heavy = Math.min(1, Math.max(0, (body.weight ?? 0) / 2));
	/** The slender stand with their feet close together, men and the heavy with them apart. */
	const apart_ = 0.03 * Math.max(0, sex) + 0.02 * heavy - 0.028;
	const [tilt, turn, nod] = [within(-5, 5), within(-6, 6), within(-2, 2)];
	const settle = within(-1.5, 1.5);
	const at = (of: [number, number, number], by: [number, number, number]) =>
		of.forEach((n, i) => (of[i] = n + by[i]!));
	at(out.head, [tilt, turn, nod]);
	at(out.chest, [-settle, -turn * 0.4, 0]);
	at(out.pelvis, [settle, 0, 0]);
	at(out.hips, [settle * 0.006, 0, 0]);
	for (const { side } of sides) {
		const [arm, leg] = [out.arms[side], out.legs[side]];
		const [aside, ahead, bent] = [within(-1, 2), within(-4, 7), within(-5, 12)];
		const [round, curl] = [within(-6, 10), within(-0.06, 0.12)];
		const [apart, step, out_] = [
			within(-0.006, 0.014),
			within(-0.012, 0.02),
			within(-3, 6),
		];
		leg.out = Math.max(leg.out + apart + apart_, -0.016);
		leg.fore += step;
		leg.turn += out_;
		if (arm.to) continue;
		// Strong arms hang further off the body and before it, and those of the heavy off it as well.
		arm.out += aside + 3 * strong + 2.5 * heavy;
		arm.fore += ahead + 5 * strong;
		arm.bend += bent;
		arm.turn += round;
		arm.grip += curl;
	}
	return out;
}
/** Whether somebody of that age, with pockets or without, stands so of their own accord. */
export const suits = (name: string, age: number, pockets: boolean) => {
	const { from = 0, pockets: needed } = poses[name]!;
	return age >= from && (pockets || !needed);
};

const deg = Math.PI / 180;
const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);
const about = (axis: Vector3, angle: number) =>
	new Quaternion().setFromAxisAngle(axis, angle * deg);
const all = (...turns: Quaternion[]) =>
	turns.reduce((a, b) => a.multiply(b), new Quaternion());

/** What a person's bones do for a pose. `age` bends them. */
export function stood(
	rig: Rig,
	joints: Float32Array,
	pose: Pose,
	age = 30,
	seeing?: { sight: [Vector3, Vector3] },
): Stance {
	const place = (name: string) =>
		new Vector3().fromArray(joints, rig.names.indexOf(name) * 3);
	const turns = new Map<string, Quaternion>();
	const old = Math.min(1, Math.max(0, (age - 58) / 15));
	const lean = ([left, round, fore]: [number, number, number], part = 1) =>
		all(about(Y, round * part), about(Z, -left * part), about(X, fore * part));
	// The base stands with its seat out and the small of its back hollow: the pelvis is set upright.
	turns.set("hips", all(lean(pose.pelvis), about(X, -7)));
	// The base leans back from the ankles up and holds its head out: here it stands upright.
	for (const [name, part, upright, bow] of [
		["spine_1", 0.25, 7, 1.5],
		["spine_2", 0.35, 5, 2.5],
		["spine_3", 0.4, 1, 3.5],
	] as const)
		turns.set(name, all(lean(pose.chest, part), about(X, upright + bow * old)));
	turns.set("neck", all(lean(pose.head, 0.4), about(X, 8 * old - 16)));
	turns.set("head", all(lean(pose.head, 0.6), about(X, 9 - 12 * old)));

	// Both eyes on one spot, two and a half metres ahead.
	if (seeing)
		for (const [i, { side }] of sides.entries()) {
			const eye = place(`${side}_eye`);
			const to = new Vector3(0, eye.y - 0.02, eye.z + 2.5).sub(eye).normalize();
			turns.set(
				`${side}_eye`,
				new Quaternion().setFromUnitVectors(seeing.sight[i]!, to),
			);
		}

	// The legs reach down to where the feet stand.
	const hips = place("hips");
	const sunk = new Vector3(...pose.hips);
	sunk.z -= 0.032;
	const reach = (side: Side) => {
		const [a, b, c] = ["leg", "knee", "foot"].map((n) =>
			place(`${side}_${n}`),
		) as [Vector3, Vector3, Vector3];
		return { a, b, c, thigh: b.distanceTo(a), shin: c.distanceTo(b) };
	};
	const round = turns.get("hips")!;
	const hipAt = (side: Side) =>
		reach(side).a.sub(hips).applyQuaternion(round).add(hips).add(sunk);
	const goal = (side: Side, g: number) => {
		const own = pose.legs[side];
		const { a, c } = reach(side);
		return new Vector3(a.x + g * own.out, c.y + own.up, c.z + own.fore);
	};
	// Nobody floats: the hips come down until the further foot is reached with a knee not quite straight.
	let drop = 0;
	for (const { side, g } of sides) {
		const { thigh, shin } = reach(side);
		const to = goal(side, g);
		const from = hipAt(side);
		const long = (thigh + shin) * (0.9975 - 0.02 * old);
		const flat = Math.hypot(to.x - from.x, to.z - from.z);
		drop = Math.max(
			drop,
			from.y - to.y - Math.sqrt(Math.max(0, long ** 2 - flat ** 2)),
		);
	}
	sunk.y -= drop;
	for (const { side, g } of sides) {
		const own = pose.legs[side];
		const { a, b, c, thigh, shin } = reach(side);
		const from = hipAt(side);
		const to = goal(side, g);
		const line = to.clone().sub(from);
		const far = Math.min(line.length(), (thigh + shin) * 0.9995);
		const way = line.normalize();
		const ahead = new Vector3(
			g * Math.sin((own.turn + 6) * deg),
			0,
			Math.cos((own.turn + 6) * deg),
		);
		const side_ = new Vector3().crossVectors(ahead, way).normalize();
		const front = new Vector3().crossVectors(way, side_).normalize();
		const cos = (thigh ** 2 + far ** 2 - shin ** 2) / (2 * thigh * far);
		const angle = Math.acos(Math.min(1, Math.max(-1, cos)));
		const knee = from
			.clone()
			.addScaledVector(way, Math.cos(angle) * thigh)
			.addScaledVector(front, Math.sin(angle) * thigh);
		const frame = (down: Vector3, fore: Vector3) => {
			const y = down.clone().negate().normalize();
			const x = new Vector3().crossVectors(y, fore).normalize();
			return new Quaternion().setFromRotationMatrix(
				new Matrix4().makeBasis(x, y, new Vector3().crossVectors(x, y)),
			);
		};
		const rest = new Vector3(g * Math.sin(6 * deg), 0, Math.cos(6 * deg));
		const upper = frame(knee.clone().sub(from), ahead).multiply(
			frame(b.clone().sub(a), rest).invert(),
		);
		const lower = frame(to.clone().sub(knee), ahead).multiply(
			frame(c.clone().sub(b), rest).invert(),
		);
		const foot = all(about(Y, g * own.turn), about(X, own.tip));
		turns.set(`${side}_leg`, round.clone().invert().multiply(upper));
		turns.set(`${side}_knee`, upper.clone().invert().multiply(lower));
		turns.set(`${side}_foot`, lower.clone().invert().multiply(foot));
		if (own.toes) turns.set(`${side}_toe_base`, about(X, -own.toes));
	}
	// A hem hangs over both legs: before the one that is ahead, behind the one that is not.
	for (const { hem, way } of hems) {
		const gone = sides.map(({ side }) => {
			const { a, b, c, thigh, shin } = reach(side);
			const upper = turns.get(`${side}_leg`)!;
			const lower = upper.clone().multiply(turns.get(`${side}_knee`)!);
			const [down, on] = [b.clone().sub(a), c.sub(b)];
			const knee = down.clone().applyQuaternion(upper).sub(down).z;
			const foot = knee + on.clone().applyQuaternion(lower).sub(on).z;
			return { knee: knee / thigh, foot: foot / thigh, long: thigh / shin };
		});
		const most = (of: "knee" | "foot") =>
			way * Math.max(...gone.map((it) => way * it[of]));
		const upper = Math.asin(most("knee")) / deg;
		const low =
			Math.asin(
				Math.min(
					1,
					Math.max(-1, (most("foot") - most("knee")) * gone[0]!.long),
				),
			) / deg;
		// Cloth is heavy: it does not fly up behind a heel as far as the shin goes.
		const swung = Math.max(-16, Math.min(16, low));
		turns.set(`hem_${hem}`, about(X, -upper));
		turns.set(`hem_${hem}_low`, about(X, upper - swung));
	}
	/** Where the bone before this one is by now. */
	const world = (name: string) => {
		const bones = moved(rig, joints, { turns, hips: sunk });
		const up = rig.parents[rig.names.indexOf(name)]!;
		return {
			turn: new Quaternion().setFromRotationMatrix(bones[up]!),
			at: (child: string) =>
				bones[up]!.clone().multiply(
					new Matrix4().makeTranslation(place(child)),
				),
		};
	};
	for (const { side, g } of sides) {
		const own = pose.arms[side];
		const [a, b, c] = ["arm", "elbow", "hand"].map((n) =>
			place(`${side}_${n}`),
		) as [Vector3, Vector3, Vector3];
		const down = b.clone().sub(a).normalize();
		// From where the shape holds it to hanging straight down, and then to where it is wanted.
		const hang = new Quaternion().setFromUnitVectors(
			down,
			new Vector3(0, -1, 0),
		);
		const chest = world(`${side}_shoulder`);
		const aim = all(
			about(Z, g * own.out),
			about(X, -own.fore),
			about(Y, g * own.turn),
			hang,
		);
		const along = c.clone().sub(b).normalize();
		const upper = b.distanceTo(a);
		const fore = c.distanceTo(b);
		// The hinge of the elbow lies across the arm; bending brings the hand forward.
		const back = hang.clone().invert();
		const hinge = X.clone().applyQuaternion(back);
		const straight = new Quaternion().setFromUnitVectors(along, down);
		let much = own.bend;
		const freed = aim.clone();
		if (own.goal) {
			// The hand goes to a place, the elbow out of its way.
			const from = new Vector3().setFromMatrixPosition(chest.at(`${side}_arm`));
			const line = new Vector3(...own.goal).sub(from);
			const far = Math.min(line.length(), (upper + fore) * 0.995);
			line.normalize();
			const cos = (upper ** 2 + far ** 2 - fore ** 2) / (2 * upper * far);
			const pole = new Vector3(
				g * Math.sin(own.turn * deg),
				-0.25,
				-Math.cos(own.turn * deg),
			);
			pole.addScaledVector(line, -pole.dot(line)).normalize();
			const elbow = line
				.clone()
				.multiplyScalar(cos)
				.addScaledVector(pole, Math.sqrt(Math.max(0, 1 - cos ** 2)));
			const over = Math.acos(
				Math.min(
					1,
					Math.max(
						-1,
						(upper ** 2 + fore ** 2 - far ** 2) / (2 * upper * fore),
					),
				),
			);
			much = 180 - over / deg;
			// The upper arm's own frame: down along it, with the hinge square to where it bends.
			const ahead = pole.clone().negate();
			const y = elbow.clone().negate();
			const x = new Vector3().crossVectors(y, ahead).normalize();
			aim
				.setFromRotationMatrix(
					new Matrix4().makeBasis(x, y, new Vector3().crossVectors(x, y)),
				)
				.multiply(hang);
			const { there = 1 } = own;
			aim.slerp(freed, 1 - there);
			much = own.bend + (much - own.bend) * there;
		}
		// The collarbone gives a little, so that the shoulder does not cave in.
		const give = about(Z, -g * 4);
		turns.set(`${side}_shoulder`, give);
		const armLocal = all(
			give.clone().invert(),
			chest.turn.clone().invert(),
			aim,
		);
		turns.set(`${side}_arm`, armLocal);
		const uSpin =
			2 *
			Math.atan2(
				new Vector3(armLocal.x, armLocal.y, armLocal.z).dot(down),
				armLocal.w,
			);
		const uRound = Math.atan2(Math.sin(uSpin), Math.cos(uSpin));
		turns.set(
			`${side}_arm_twist`,
			new Quaternion().setFromAxisAngle(down, -0.5 * uRound),
		);
		const bend = all(
			new Quaternion().setFromAxisAngle(hinge, -much * deg),
			straight,
		);
		turns.set(`${side}_elbow`, bend);
		const spin = (part: number) =>
			new Quaternion().setFromAxisAngle(along, g * own.twist * part * deg);
		turns.set(`${side}_forearm_twist`, spin(0.5));
		turns.set(`${side}_forearm_wrist`, spin(1));
		const knuckles = place(`${side}_hand_middle_1`).sub(c).normalize();
		const palm = new Vector3()
			.crossVectors(
				place(`${side}_hand_index_1`).sub(place(`${side}_hand_pinky_1`)),
				knuckles,
			)
			.normalize()
			.multiplyScalar(-g);
		const across = new Vector3().crossVectors(knuckles, palm).normalize();
		turns.set(
			`${side}_hand`,
			all(spin(1), new Quaternion().setFromAxisAngle(across, own.wrist * deg)),
		);
		for (const [f, finger] of (
			["index", "middle", "ring", "pinky"] as const
		).entries())
			for (const [k, much] of [26, 46, 26].entries())
				turns.set(
					`${side}_hand_${finger}_${k + 1}`,
					new Quaternion().setFromAxisAngle(
						across,
						(much * own.grip * 1.9 + (k ? 6 : 2) + f * 1.6 * (1 - own.grip)) *
							deg,
					),
				);
		const thumb = place(`${side}_hand_thumb_3`)
			.sub(place(`${side}_hand_thumb_2`))
			.normalize();
		const inward = new Vector3().crossVectors(thumb, palm).normalize();
		// A hand at rest has its thumb beside the finger, not held away from it.
		const beside = new Quaternion().setFromUnitVectors(
			thumb,
			thumb.clone().lerp(knuckles, 0.7).normalize(),
		);
		for (const [k, much] of [10, 16, 18].entries())
			turns.set(
				`${side}_hand_thumb_${k + 1}`,
				all(
					new Quaternion().setFromAxisAngle(
						inward,
						much * own.grip * 1.6 * deg,
					),
					k ? new Quaternion() : beside,
				),
			);
	}

	return { turns, hips: sunk };
}

/** Upright with the arms let down: how clothes are seen most of the time. */
export const hanging = (rig: Rig, joints: Float32Array) => {
	const own = arm({ out: 9 });
	return stood(rig, joints, pose({ arms: { left: own, right: own } }));
};

/** The arms no nearer to the body and its clothes than they fit: the pose with them moved outward. */
export function clear(
	rig: Rig,
	joints: Float32Array,
	pose: Pose,
	worn: (Pick<Piece, "at" | "of" | "hold"> & Partial<Pick<Piece, "index">>)[],
	{ age, body }: Pick<Person, "age" | "body">,
	/** How far cloth gives where an arm lies against it: 1 is soft, a stiff coat gives nothing. */
	gives = 1,
): Pose {
	/** Of the heavy the arms press deeper into what is soft. */
	const soft = Math.min(1, Math.max(0, (body.weight ?? 0) / 2.6));
	const below = (name: string) => {
		const top = rig.names.indexOf(name);
		return new Set(
			rig.names.flatMap((_, j) => {
				for (let k = j; k >= 0; k = rig.parents[k]!) if (k === top) return [j];
				return [];
			}),
		);
	};
	const arms = sides.map(({ side }) => below(`${side}_elbow`));
	const hands = sides.map(({ side }) => below(`${side}_hand`));
	const limbs = new Set(
		rig.names.flatMap((name, j) => (/arm|elbow|hand/.test(name) ? [j] : [])),
	);
	const held = (
		piece: Pick<Piece, "of" | "hold">,
		v: number,
		own: Set<number>,
	) => {
		let w = 0;
		for (let k = 0; k < 4; k++)
			if (own.has(piece.of[v * 4 + k]!)) w += piece.hold[v * 4 + k]!;
		return w / 255;
	};
	/** By height and by how far forward: a hand may hang before the thigh. */
	const cell = 0.03;
	const spotOf = (y: number, z: number) =>
		Math.floor(y / cell) * 64 + Math.floor(z / cell);
	const out = structuredClone(pose);
	const hips = rig.names.indexOf("hips") * 3;
	const own = worn.map((piece) =>
		Uint8Array.from({ length: piece.at.length / 3 }, (_, v) =>
			held(piece, v, limbs) > 0.02 ? 1 : 0,
		),
	);
	const as = (pose: Pose) => {
		const bones = moved(rig, joints, stood(rig, joints, pose, age));
		return {
			bones,
			worn: worn.map((piece) => bent(piece.at, piece, bones)),
		};
	};
	let down: ReturnType<typeof as> | undefined;
	let first: ReturnType<typeof as> | undefined;
	/** A place beside or before the body, however wide it and its clothes are. */
	const reached = (
		{ by, off, up, fore = 0 }: NonNullable<Arm["to"]>,
		g: number,
	): [number, number, number] => {
		// With the arms let down, whatever they will do.
		down ??= as({ ...pose, arms: { left: arm(), right: arm() } });
		const y =
			new Vector3().fromArray(joints, hips).applyMatrix4(down.bones[hips / 3]!)
				.y + up;
		let [side, front, back] = [0, 0, 0];
		for (const [n, at] of down.worn.entries())
			for (let v = 0; v < at.length / 3; v++) {
				if (Math.abs(at[v * 3 + 1]! - y) > 0.035 || own[n]![v]) continue;
				side = Math.max(side, at[v * 3]! * g);
				if (Math.abs(at[v * 3]!) > 0.08) continue;
				front = Math.max(front, at[v * 3 + 2]!);
				back = Math.min(back, at[v * 3 + 2]!);
			}
		// Before the body the wrists stand a hand's breadth from the middle.
		return by === "side"
			? [g * (side + off), y, fore]
			: [g * 0.062, y, by === "front" ? front + off : back - off];
	};
	for (const [i, { side, g }] of sides.entries()) {
		const mine = out.arms[side];
		if (mine.to) {
			mine.goal = [...reached(mine.to, g)];
			continue;
		}
		const wide = new Map<number, number>();
		const highest = joints[rig.names.indexOf(`${side}_arm`) * 3 + 1]! - 0.1;
		first ??= as(pose);
		for (const [n, { index = [] }] of worn.entries()) {
			const [at, limb] = [first.worn[n]!, own[n]!];
			const put = (x: number, y: number, z: number) => {
				if (x < 0 || y > highest || z < -0.06) return;
				const spot = spotOf(y, z);
				wide.set(spot, Math.max(wide.get(spot) ?? 0, x));
			};
			for (let v = 0; v < limb.length; v += 2)
				if (!limb[v]) put(at[v * 3]! * g, at[v * 3 + 1]!, at[v * 3 + 2]!);
			// A skirt has few corners, far apart: what lies between them counts as well.
			for (let i = 0; i < index.length; i++) {
				const [a, b] = [index[i]!, index[i % 3 === 2 ? i - 2 : i + 1]!];
				if (a > b || limb[a] || limb[b] || at[a * 3]! * g < 0) continue;
				const long = Math.hypot(
					...[0, 1, 2].map((k) => at[a * 3 + k]! - at[b * 3 + k]!),
				);
				const steps = Math.floor(long / cell);
				for (let n = 1; n <= steps; n++) {
					const [x, y, z] = [0, 1, 2].map(
						(k) =>
							at[a * 3 + k]! +
							((at[b * 3 + k]! - at[a * 3 + k]!) * n) / (steps + 1),
					);
					put(x! * g, y!, z!);
				}
			}
		}
		// The farther out the elbow, the more the forearm comes back in: it hangs straight down.
		const { bend, turn } = mine;
		const [ahead, aside] = [
			bend * Math.cos(turn * deg),
			-bend * Math.sin(turn * deg),
		];
		let back = 1.15;
		const opened = (angle: number) => {
			mine.out = angle;
			const inward = aside + Math.max(0, angle - 2) * back;
			mine.bend = Math.hypot(ahead, inward);
			mine.turn = -Math.atan2(inward, ahead) / deg;
		};
		// Cloth gives: an arm may press into it as deep as this, but the hand lies on it.
		const deep =
			gives *
			(-0.024 -
				0.03 * soft -
				0.008 * Math.min(1, Math.max(0, body.muscle ?? 0)));
		const firm = Math.max(deep, -0.018);
		/** Every third corner of what goes with the forearm, and whether it is the hand's own. */
		const lower = worn.flatMap((piece) => {
			const picked: number[] = [];
			for (let v = 0; v < piece.at.length / 3; v += 3)
				if (held(piece, v, arms[i]!) > 0.6) picked.push(v);
			if (!picked.length) return [];
			const of = Uint8Array.from(
				picked.flatMap((v) => [0, 1, 2, 3].map((k) => piece.of[v * 4 + k]!)),
			);
			const hold = Uint8Array.from(
				picked.flatMap((v) => [0, 1, 2, 3].map((k) => piece.hold[v * 4 + k]!)),
			);
			const at = Float32Array.from(
				picked.flatMap((v) => [0, 1, 2].map((k) => piece.at[v * 3 + k]!)),
			);
			// The skin comes without triangles: a cuff gives as the rest of a sleeve does.
			const hand = picked.map(
				(_, v) => !piece.index && held({ of, hold }, v, hands[i]!) > 0.5,
			);
			return [{ of, hold, at, hand }];
		});
		/** Whether the arm, or no more than its hand, lies no deeper in what is worn than it may. */
		const free = (angle: number, all = true) => {
			opened(angle);
			const now = moved(rig, joints, stood(rig, joints, out, age));
			for (const piece of lower) {
				const at = bent(piece.at, piece, now);
				for (let v = 0; v < at.length / 3; v++) {
					const body = wide.get(spotOf(at[v * 3 + 1]!, at[v * 3 + 2]!));
					if (body === undefined) continue;
					const least = piece.hand[v] ? firm : all ? deep : -1;
					if (at[v * 3]! * g - body <= least) return false;
				}
			}
			return true;
		};
		const least = mine.out;
		let most = Math.max(mine.out + 4, 12);
		if (free(least)) continue;
		// Over a wide skirt the hands cannot come back in so far.
		while (back > 0.1 && !free(most)) back -= 0.35;
		// Nor do those of whoever wears a very wide one hang as near as other people's.
		const all = free(most);
		while (most < 24 && !free(most, all)) most += 3;
		let [low, high] = [least, most];
		for (let round = 0; round < 5; round++) {
			const middle = (low + high) / 2;
			if (free(middle, all)) high = middle;
			else low = middle;
		}
		opened(high);
	}
	return out;
}
