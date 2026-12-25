/** Whole stances, and the way from one to another: hands and feet go where they are put, and nothing goes into the ground. */
import { type Matrix4, Quaternion, Vector3 } from "three";
import type { Around } from "../../../src/player";
import type { Built } from "./built";
import { bent, hems, moved, type Side, sides, type Stance } from "./people";
import { about, Bones, clamp, eased, inverse, mix, X } from "./turns";

/** How high the ground is over a place, in somebody's own frame. */
export type Ground = (x: number, z: number) => number;
export const groundOn =
	(root: Matrix4, around: Around): Ground =>
	(a, b) => {
		const at = new Vector3(a, 0, b).applyMatrix4(root);
		return around.groundAt(at.x, at.z) - root.elements[13]!;
	};
/** Metres that flesh gives where it lies on something. */
const GIVES = 0.008;

/** A stance as it is from another frame. */
export function seenFrom(
	built: Built,
	{ stance, root }: { stance: Stance; root: Matrix4 },
	frame: Matrix4,
): Bones {
	const by = frame.clone().invert().multiply(root);
	const bones = new Bones(built, stance);
	const hips = bones.at("hips").applyMatrix4(by);
	const turn = new Quaternion().setFromRotationMatrix(by);
	bones.turns.set("hips", turn.multiply(bones.turn("hips")));
	bones.hips.copy(hips.sub(bones.rest("hips")));
	return bones;
}

export type Limb = "leg" | "arm";
const joints = (side: Side, limb: Limb) =>
	limb === "leg"
		? ([`${side}_leg`, `${side}_knee`, `${side}_foot`] as const)
		: ([`${side}_arm`, `${side}_elbow`, `${side}_hand`] as const);
/** Which way a limb bends that is quite straight, as an axis in the person's own frame. */
function hinge(bones: Bones, side: Side, limb: Limb) {
	const [a, b] = joints(side, limb);
	const way = X.clone();
	if (limb === "arm") {
		const down = bones.rest(b).sub(bones.rest(a)).normalize();
		const hang = new Quaternion().setFromUnitVectors(
			down,
			new Vector3(0, -1, 0),
		);
		way.applyQuaternion(hang.invert()).negate();
	}
	return way.applyQuaternion(bones.turn(a));
}
/** Puts the end of a limb somewhere, turned so, and has what is between go as near to how it is as that leaves it. */
export function put(
	bones: Bones,
	side: Side,
	limb: Limb,
	to: Vector3,
	turn: Quaternion,
) {
	const [upper, lower, end] = joints(side, limb);
	const [a, b, c] = [upper, lower, end].map((it) => bones.at(it)) as [
		Vector3,
		Vector3,
		Vector3,
	];
	const [first, second] = [b.clone().sub(a), c.clone().sub(b)];
	const [long, short] = [first.length(), second.length()];
	const far = clamp(
		to.distanceTo(a),
		Math.abs(long - short) + 0.02,
		(long + short) * 0.999,
	);
	const inner = (x: number) =>
		Math.acos(
			clamp((long ** 2 + short ** 2 - x ** 2) / (2 * long * short), -1, 1),
		);
	const axis = new Vector3()
		.crossVectors(first, second)
		.addScaledVector(hinge(bones, side, limb), 0.03 * long * short);
	axis.addScaledVector(first, -axis.dot(first) / long ** 2).normalize();
	const more = inner(c.distanceTo(a)) - inner(far);
	bones.face(
		lower,
		new Quaternion().setFromAxisAngle(axis, more).multiply(bones.turn(lower)),
	);
	const now = bones.at(end).sub(a).normalize();
	const goes = to.clone().sub(a).normalize();
	bones.face(
		upper,
		new Quaternion().setFromUnitVectors(now, goes).multiply(bones.turn(upper)),
	);
	bones.face(end, turn);
	if (limb === "arm") twisted(bones, side);
}
/** The upper arm and forearm share their joints' axial twist. */
function twisted(bones: Bones, side: Side) {
	const down = bones
		.rest(`${side}_elbow`)
		.sub(bones.rest(`${side}_arm`))
		.normalize();
	const upper = bones.own(`${side}_arm`);
	const uSpin =
		2 * Math.atan2(new Vector3(upper.x, upper.y, upper.z).dot(down), upper.w);
	const uRound = Math.atan2(Math.sin(uSpin), Math.cos(uSpin));
	bones.turns.set(
		`${side}_arm_twist`,
		new Quaternion().setFromAxisAngle(down, -0.5 * uRound),
	);
	const along = bones
		.rest(`${side}_hand`)
		.sub(bones.rest(`${side}_elbow`))
		.normalize();
	const { x, y, z, w } = bones.own(`${side}_hand`);
	const spin = 2 * Math.atan2(new Vector3(x, y, z).dot(along), w);
	const round = Math.atan2(Math.sin(spin), Math.cos(spin));
	bones.turns.set(
		`${side}_forearm_twist`,
		new Quaternion().setFromAxisAngle(along, round / 2),
	);
	bones.turns.set(
		`${side}_forearm_wrist`,
		new Quaternion().setFromAxisAngle(along, round),
	);
}

/** Degrees that a hem goes forward with the legs under it, from how it hangs: above the knee, and below that. */
function under(bones: Bones, way: number): [number, number] {
	const hips = inverse(bones.turn("hips"));
	const fore = (a: string, b: string) => {
		const at = (of: (name: string) => Vector3) => of(b).sub(of(a));
		const now = at((it) => bones.at(it)).applyQuaternion(hips);
		const was = at((it) => bones.rest(it));
		const angle = Math.atan2(now.z, -now.y) - Math.atan2(was.z, -was.y);
		return (Math.atan2(Math.sin(angle), Math.cos(angle)) * 180) / Math.PI;
	};
	const furthest = (a: string, b: string) =>
		way *
		Math.max(
			...sides.map(({ side }) => way * fore(`${side}_${a}`, `${side}_${b}`)),
		);
	return [furthest("leg", "knee"), furthest("knee", "foot")];
}
/** Lays the hems along the legs. */
export function covered(bones: Bones) {
	for (const { hem, way } of hems) {
		const [thigh, shin] = under(bones, way);
		bones.turns.set(`hem_${hem}`, about(X, -thigh));
		bones.turns.set(`hem_${hem}_low`, about(X, thigh - shin));
	}
}

/** How the ends of their limbs go from one stance to the next: along the straight line, so many metres over it; or as the joints between turn. */
export type Goes = {
	legs?: Partial<Record<Side, number>> | number;
	arms?: Partial<Record<Side, number>> | number;
};
/** So much of the way from one stance to another. */
export function between(
	built: Built,
	from: Bones,
	to: Bones,
	much: number,
	{ legs, arms }: Goes = {},
): Bones {
	if (much <= 0) return from;
	if (much >= 1) return to;
	const bones = new Bones(built, {
		turns: new Map(
			[...new Set([...from.turns.keys(), ...to.turns.keys()])].map((name) => [
				name,
				from.own(name).clone().slerp(to.own(name), much),
			]),
		),
		hips: from.hips.clone().lerp(to.hips, much),
	});
	for (const [limb, how] of [
		["leg", legs],
		["arm", arms],
	] as const)
		for (const { side } of sides) {
			const over = typeof how === "object" ? how[side] : how;
			if (over === undefined) continue;
			const [, , end] = joints(side, limb);
			const at = from.at(end).lerp(to.at(end), much);
			at.y += over * Math.sin(Math.PI * much);
			put(bones, side, limb, at, from.turn(end).slerp(to.turn(end), much));
		}
	// (The hems go with the legs that are under them, as far off these as they are in either.)
	const [was, will] = [from, to].map((it) => {
		const laid = new Bones(built, it.stance());
		covered(laid);
		return (name: string) => inverse(laid.own(name)).multiply(it.own(name));
	}) as [(name: string) => Quaternion, (name: string) => Quaternion];
	covered(bones);
	for (const { hem } of hems)
		for (const name of [`hem_${hem}`, `hem_${hem}_low`])
			bones.turns.set(
				name,
				bones
					.own(name)
					.clone()
					.multiply(was(name).slerp(will(name), much)),
			);
	return bones;
}

/** A stance at a time; `goes` says how one gets there from the one before. */
export type Key = { at: number; readonly pose: Bones; goes?: Goes };
/** (It is worked out only if somebody comes near it.) */
export function key(at: number, make: () => Bones, goes?: Goes): Key {
	let made: Bones | undefined;
	return {
		at,
		get pose() {
			return (made ??= make());
		},
		...(goes && { goes }),
	};
}
/** So much of the way to a neighbour is spent at a key on turning from the one way into the other. */
const SOFT = 0.5;
/** Where they are at a time who go from key to key: in one go, and so past those in the middle a little off, but at rest at both ends. */
export function along(built: Built, keys: readonly Key[], second: number) {
	const [first, last] = [keys[0]!, keys.at(-1)!];
	if (second <= first.at) return first.pose;
	if (second >= last.at) return last.pose;
	const half = (k: number) =>
		SOFT *
		Math.min(keys[k]!.at - keys[k - 1]!.at, keys[k + 1]!.at - keys[k]!.at);
	const straight = (t: number) => {
		const k = keys.findIndex(({ at }, i) => i > 0 && t <= at);
		const [a, b] = [keys[k - 1]!, keys[k]!];
		const much = (t - a.at) / (b.at - a.at);
		return between(built, a.pose, b.pose, much, b.goes);
	};
	const inner = keys.length - 2;
	if (!inner)
		return straight(mix(first.at, last.at, eased(second, first.at, last.at)));
	/** From rest up to the speed of the way in so many seconds. */
	const starts = (t: number, long: number) => {
		const s = Math.min(1, t / long);
		return t < long ? long * s * s * (2 - s) : t;
	};
	const [begins, ends] = [
		keys[1]!.at - half(1) - first.at,
		last.at - keys[inner]!.at - half(inner),
	];
	if (second < first.at + begins)
		return straight(first.at + starts(second - first.at, begins));
	if (second > last.at - ends)
		return straight(last.at - starts(last.at - second, ends));
	const near = keys.findIndex(
		({ at }, k) => k > 0 && k <= inner && Math.abs(second - at) < half(k),
	);
	if (near < 0) return straight(second);
	const { at, pose, goes } = keys[near]!;
	const next = keys[near + 1]!.goes;
	const wide = half(near);
	const u = (second - at + wide) / (2 * wide);
	return between(
		built,
		between(built, straight(at - wide), pose, u, goes),
		between(built, pose, straight(at + wide), u, next),
		u,
		{ ...goes, ...next },
	);
}

/** How far the lowest of these corners is over the ground. */
function over(
	bones: Bones,
	{ rig, joints }: Built,
	skin: Built["skin"],
	groundAt: Ground,
) {
	const at = bent(skin.at, skin, moved(rig, joints, bones.stance()));
	let least = Infinity;
	for (let i = 0; i < at.length; i += 3)
		least = Math.min(least, at[i + 1]! - groundAt(at[i]!, at[i + 2]!));
	return least;
}
/** And of their skin, but for their hands and feet. */
export const lowest = (bones: Bones, built: Built, groundAt: Ground) =>
	over(bones, built, built.skin, groundAt);
/** And of a shoe, or of a hand. */
export function endOver(
	bones: Bones,
	built: Built,
	[side, limb]: readonly [Side, Limb],
	groundAt: Ground,
) {
	if (limb === "arm") return over(bones, built, built.fists[side], groundAt);
	const { sole } = built.feet[side];
	const under = (name: string, corners: readonly Vector3[]) => {
		const [at, turn] = [bones.at(name), bones.turn(name)];
		return corners.map((it) => {
			const { x, y, z } = it.clone().applyQuaternion(turn).add(at);
			return y - groundAt(x, z);
		});
	};
	return Math.min(
		...under(`${side}_foot`, sole.foot),
		...under(`${side}_toe_base`, sole.toes),
	);
}
const ends = (["leg", "arm"] as const).flatMap((limb) =>
	sides.map(({ side }) => [side, limb] as const),
);
/** Raises hands and feet that are deeper in the ground than that. */
export function raised(
	bones: Bones,
	built: Built,
	groundAt: Ground,
	deep: readonly number[] = ends.map(() => GIVES),
	which: readonly Limb[] = ["leg", "arm"],
) {
	for (const [i, end] of ends.entries()) {
		const [side, limb] = end;
		if (!which.includes(limb)) continue;
		const low = endOver(bones, built, end, groundAt) + deep[i]!;
		const [, , name] = joints(side, limb);
		const at = bones.at(name);
		if (low < 0) put(bones, side, limb, at.setY(at.y - low), bones.turn(name));
	}
	return bones;
}
/** Has them come up until nothing of them is deeper in the ground than that; `stay`: hands and feet that stay where they are meanwhile. */
export function risen(
	bones: Bones,
	built: Built,
	groundAt: Ground,
	deep: readonly number[] = [...ends, "skin"].map(() => GIVES),
	stay: readonly (readonly [Side, Limb])[] = ends,
) {
	const there = stay.map(([side, limb]) => {
		const [, , end] = joints(side, limb);
		return [side, limb, bones.at(end), bones.turn(end)] as const;
	});
	for (let i = 0; i < 4; i++) {
		const low = lowest(bones, built, groundAt) + deep.at(-1)!;
		if (low >= -0.001) break;
		bones.hips.y -= low;
		for (const end of there) put(bones, ...end);
	}
	return raised(bones, built, groundAt, deep);
}
/** How far they are in the ground: each of their limbs, and then all else. */
const depths = (bones: Bones, built: Built, groundAt: Ground) =>
	[
		...ends.map((end) => endOver(bones, built, end, groundAt)),
		lowest(bones, built, groundAt),
	].map((it) => Math.max(GIVES, -it));
/**
 * Where they are at a time who go from key to key, and with nothing of them in the ground, but as deep as they are in it
 * at the keys. They come up for that, their hands and feet staying where they are, if these go anywhere by themselves.
 */
export function cleared(
	built: Built,
	keys: readonly Key[],
	second: number,
	groundAt: Ground,
) {
	const bones = new Bones(built, along(built, keys, second).stance());
	const k = Math.max(
		1,
		keys.findIndex(({ at }) => second < at),
	);
	const [a, b] = [keys[k - 1]!, keys[k]!];
	const much = clamp((second - a.at) / (b.at - a.at));
	const to = depths(b.pose, built, groundAt);
	const deep = depths(a.pose, built, groundAt).map((it, i) =>
		mix(it, to[i]!, much),
	);
	const { legs, arms } = b.goes ?? {};
	return risen(
		bones,
		built,
		groundAt,
		deep,
		ends.filter(([, limb]) => (limb === "leg" ? legs : arms) !== undefined),
	);
}
