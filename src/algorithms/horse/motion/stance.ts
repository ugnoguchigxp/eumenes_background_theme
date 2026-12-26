/** How a horse holds itself, in what one would say of it, and the turns of its bones that come of that. Its hooves are where they are said to be. */
import { add, clamp, mix, sub, type V } from "../../vector";
import type { Measures } from "../build";
import { type Bone, bones, type Skeleton, spotOf } from "../skeleton";
import {
	after,
	NONE,
	pitched,
	rolled,
	round,
	type Turn,
	turned,
	undone,
	yawed,
} from "./turn";

/** `root`: how far all of it is from where it is built; `turns`: how each bone is turned against the one that it hangs on. */
export type Pose = { root: V; turns: Partial<Record<Bone, Turn>> };
export const feet = ["LF", "RF", "LH", "RH"] as const;
export type FootName = (typeof feet)[number];
/** Where its toe is from where that stands, in metres; and how far the hoof is turned with its toe down. */
export type Foot = { at: V; pitch: number };
export type Ear = {
	/** Laid back at 1, pricked at -0.4. */
	back: number;
	/** Turned to the side, or to behind at 1. */
	aside: number;
};
export type Stance = {
	/** Metres that its trunk is from where it is, and how it is turned: its fore hand down, to the left, over to its right. */
	root: V;
	pitch: number;
	yaw: number;
	roll: number;
	/** Bent to its left along all of its back. */
	bend: number;
	feet: Record<FootName, Foot>;
	/** The neck lowered, and curled (its poll goes on and down, its root stays); how the head is turned with its nose in; and both to the left. */
	low: number;
	curl: number;
	nose: number;
	left: number;
	/** The head leant over to its right. */
	tilt: number;
	ears: { L: Ear; R: Ear };
	/** How far its eyes are shut, and its mouth open: 0 to 1. */
	lids: number;
	jaw: number;
	/** The tail lifted, and swung to its left: at its root, and at its tip. */
	tail: { lift: number; swing: number; tip: number };
};
export const square = (): Stance => ({
	root: [0, 0, 0],
	pitch: 0,
	yaw: 0,
	roll: 0,
	bend: 0,
	feet: {
		LF: { at: [0, 0, 0], pitch: 0 },
		RF: { at: [0, 0, 0], pitch: 0 },
		LH: { at: [0, 0, 0], pitch: 0 },
		RH: { at: [0, 0, 0], pitch: 0 },
	},
	low: 0,
	curl: 0,
	nose: 0,
	left: 0,
	tilt: 0,
	ears: { L: { back: 0, aside: 0 }, R: { back: 0, aside: 0 } },
	lids: 0,
	jaw: 0,
	tail: { lift: 0, swing: 0, tip: 0 },
});

/** What moves of a horse, as it is built. */
export type Built = { skeleton: Skeleton; measures: Measures };

const LOW = [0.62, 0.86, 1, 1.06] as const;
const CURL = [-0.55, -0.15, 0.4, 0.95] as const;
const LEFT = [0.2, 0.42, 0.66, 0.85, 1] as const;
const neck = ["neck1", "neck2", "neck3", "neck4"] as const;
type Held = Pick<Stance, "low" | "curl" | "nose" | "left" | "tilt">;
/** How each bone of the neck is turned against the chest, and the head after them. */
function neckOf({ low, curl, nose, left, tilt }: Held): Turn[] {
	return [
		...neck.map((_, k) =>
			after(yawed(left * LEFT[k]!), pitched(low * LOW[k]! + curl * CURL[k]!)),
		),
		after(after(yawed(left), pitched(nose)), rolled(tilt)),
	];
}
/** The end of its upper lip, as it is built. */
export function muzzleOf({ head }: Skeleton): V {
	const [s, v] = [1.02 * head.long, -0.02 * head.long];
	return [
		0,
		head.at[1] + head.along[0] * s + head.out[0] * v,
		head.at[2] + head.along[1] * s + head.out[1] * v,
	];
}
/** Where its muzzle is for such a neck, its chest being as it is built. */
export function muzzleAt({ skeleton }: Built, held: Held): V {
	const turns = neckOf(held);
	const spots = [...neck.map((it) => skeleton.spots[it]), skeleton.spots.head];
	let at = spots[0]!;
	for (let k = 1; k < 5; k++)
		at = add(at, turned(turns[k - 1]!, sub(spots[k]!, spots[k - 1]!)));
	return add(at, turned(turns[4]!, sub(muzzleOf(skeleton), spots[4]!)));
}
/**
 * How it holds its neck to have its muzzle at a place, its chest being as it is built, and its nose as it is said. What
 * is out of its reach it comes as near to as it can.
 */
export function reached(built: Built, to: V, nose: number, tilt = 0): Held {
	const own = {
		low: 0.4,
		curl: 0,
		left: Math.atan2(to[0], to[2] - built.skeleton.spots.neck2[2]),
	};
	const names = ["low", "curl", "left"] as const;
	const most = {
		low: [-0.75, 2.3],
		curl: [-0.8, 1],
		left: [-1.9, 1.9],
	} as const;
	const far = (it: typeof own) =>
		sub(muzzleAt(built, { ...it, nose, tilt }), to);
	let now = far(own);
	for (let turn = 0; turn < 14; turn++) {
		// The way down of how far it is off, by a little of each: damped, so that it stands still where it cannot reach.
		const E = 1e-3;
		const by = names.map((name) =>
			sub(far({ ...own, [name]: own[name] + E }), now).map((d) => d / E),
		);
		const a = names.map((_, i) =>
			names.map(
				(_, j) =>
					by[i]!.reduce((s, d, k) => s + d * by[j]![k]!, 0) +
					(i === j ? 0.004 : 0),
			),
		);
		const b = names.map(
			(_, i) => -by[i]!.reduce((s, d, k) => s + d * now[k]!, 0),
		);
		for (let i = 0; i < 3; i++)
			for (let j = i + 1; j < 3; j++) {
				const f = a[j]![i]! / a[i]![i]!;
				for (let k = i; k < 3; k++) a[j]![k]! -= f * a[i]![k]!;
				b[j]! -= f * b[i]!;
			}
		for (let i = 2; i >= 0; i--) {
			for (let k = i + 1; k < 3; k++) b[i]! -= a[i]![k]! * b[k]!;
			b[i]! /= a[i]![i]!;
		}
		names.forEach((name, i) => {
			own[name] = clamp(own[name] + clamp(b[i]!, -0.5, 0.5), ...most[name]);
		});
		now = far(own);
	}
	return { ...own, nose, tilt };
}

/** The angle of a way in the middle plane, that a turn with the nose down adds to: up is 0, ahead a quarter of a round. */
const angle = (y: number, z: number) => Math.atan2(z, y);
const near = (a: number) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
type Flat = readonly [y: number, z: number];
const by = ([y, z]: Flat, a: number): Flat => [
	y * Math.cos(a) - z * Math.sin(a),
	y * Math.sin(a) + z * Math.cos(a),
];
const less = (a: V, b: V): Flat => [a[1] - b[1], a[2] - b[2]];
const size = ([y, z]: Flat) => Math.hypot(y, z);

/**
 * The turns of a leg in the plane that it swings in: of its upper bone, which goes where the foot does, and of the two
 * below that, so that they end at a place. `out`: whether the joint between those two goes ahead, as a knee, or back.
 */
function bentLeg(
	[top, joint, middle, end]: readonly [V, V, V, V],
	to: Flat,
	first: number,
	out: 1 | -1,
) {
	const [upper, a, b] = [
		less(joint, top),
		less(middle, joint),
		less(end, middle),
	];
	const [la, lb] = [size(a), size(b)];
	/** From the joint to the end, if the upper bone is turned so far. */
	const left = (turn: number): Flat => {
		const [y, z] = by(upper, turn);
		return [to[0] - y, to[1] - z];
	};
	const most = (la + lb) * 0.9995;
	let upperTurn = first;
	if (size(left(first)) > most) {
		// (What the two do not reach the upper one opens for: as little as will do, or as much as helps.)
		let least = size(left(first));
		for (let k = 1; k < 90 && least > most; k++)
			for (const way of [1, -1]) {
				const far = size(left(first + way * k * 0.015));
				if (far >= least) continue;
				least = far;
				upperTurn = first + way * k * 0.015;
			}
	}
	const rest = left(upperTurn);
	const d = clamp(size(rest), Math.abs(la - lb) * 1.02, most);
	const straight = angle(...rest);
	const off = Math.acos(
		clamp((la * la + d * d - lb * lb) / (2 * la * d), -1, 1),
	);
	const one = straight - out * off;
	const [y, z] = [la * Math.cos(one), la * Math.sin(one)];
	return {
		upper: upperTurn,
		a: near(one - angle(...a)),
		b: near(angle(rest[0] - y, rest[1] - z) - angle(...b)),
	};
}

const legs = {
	fore: {
		girdle: "scapula",
		upper: "humerus",
		joint: "forearm",
		middle: "cannon",
		end: "pastern",
		hoof: "hoof",
		on: "chest",
	},
	hind: {
		girdle: undefined,
		upper: "femur",
		joint: "tibia",
		middle: "shank",
		end: "ankle",
		hoof: "heel",
		on: "pelvis",
	},
} as const;
/** The front edge of a hoof on the ground, from its joint, as it is built. */
export function toeOf(skeleton: Skeleton, high: number, fore: boolean): V {
	const joint = skeleton.spots[fore ? "hoof" : "heel"];
	return [0, -joint[1], 0.079 * high];
}

export function poseOf(built: Built, now: Stance): Pose {
	const { skeleton, measures } = built;
	const H = measures.high;
	const turns: Partial<Record<Bone, Turn>> = {};
	/** Where each bone is and how it is turned, from where the horse is built. */
	const placed = new Map<Bone, { at: V; turn: Turn }>();
	const parents = new Map(bones.map(({ name, of }) => [name, of]));
	const set = (bone: Bone, whole: Turn) => {
		const of = parents.get(bone);
		if (!of) return;
		const from = placed.get(of)!;
		turns[bone] = after(undone(from.turn), whole);
		placed.set(bone, {
			at: add(
				from.at,
				turned(from.turn, sub(spotOf(skeleton, bone), spotOf(skeleton, of))),
			),
			turn: whole,
		});
	};
	const trunk = after(
		after(yawed(now.yaw), pitched(now.pitch)),
		rolled(now.roll),
	);
	turns.pelvis = trunk;
	// (It is turned about the middle between its feet, and not about its croup.)
	const pelvis = skeleton.spots.pelvis;
	const centre: V = [0, pelvis[1], 0];
	const at = add(add(centre, now.root), turned(trunk, sub(pelvis, centre)));
	placed.set("pelvis", { at, turn: trunk });
	(["loin", "ribs", "chest"] as const).forEach((bone, k) =>
		set(bone, after(trunk, yawed((now.bend * (k + 1)) / 3))),
	);

	for (const foot of feet) {
		const side = foot[0] as "L" | "R";
		const isFore = foot[1] === "F";
		const leg = legs[isFore ? "fore" : "hind"];
		const { at: moved, pitch } = now.feet[foot];
		const body = placed.get(leg.on)!;
		const name = (
			it:
				| "scapula"
				| "humerus"
				| "forearm"
				| "cannon"
				| "pastern"
				| "hoof"
				| "femur"
				| "tibia"
				| "shank"
				| "ankle"
				| "heel",
		) => `${it}${side}` as const;
		const spot = (it: Parameters<typeof name>[0]) => spotOf(skeleton, name(it));
		// Where the joint of the hoof has to be, and the one above it.
		const hoof = spot(leg.hoof);
		const toe = toeOf(skeleton, H, isFore);
		const flat = after(yawed(now.yaw), pitched(pitch));
		const sole = add(add(add(hoof, toe), moved), turned(flat, toe), -1);
		const slope = after(yawed(now.yaw), pitched(pitch * 0.82));
		const fetlock = add(sole, turned(slope, sub(spot(leg.end), hoof)));
		// Seen from the trunk; and the leg swung out from its upper end until that lies in its plane.
		const top = spot(leg.upper);
		const root = add(
			body.at,
			turned(body.turn, sub(top, spotOf(skeleton, leg.on))),
		);
		const to = turned(undone(body.turn), sub(fetlock, root));
		const plain = sub(spot(leg.end), top);
		const out = Math.atan2(to[0], -to[1]) - Math.atan2(plain[0], -plain[1]);
		const swung = turned(rolled(-out), to);
		// The upper bone goes with the foot: on with it, and up as it is lifted.
		const ahead = (swung[2] - plain[2]) / H;
		const up = Math.max(0, swung[1] - plain[1]) / H;
		const first = isFore ? -0.95 * ahead - 1.05 * up : -1.05 * ahead - 1.7 * up;
		const own = (it: Parameters<typeof name>[0]): V => {
			const [, y, z] = sub(spot(it), top);
			return [0, y, z];
		};
		const bent = bentLeg(
			[[0, 0, 0], own(leg.joint), own(leg.middle), own(leg.end)],
			[swung[1], swung[2]],
			first,
			isFore ? 1 : -1,
		);
		const leaning = after(body.turn, rolled(out));
		if (leg.girdle) set(name(leg.girdle), body.turn);
		set(name(leg.upper), after(leaning, pitched(bent.upper)));
		set(name(leg.joint), after(leaning, pitched(bent.a)));
		set(name(leg.middle), after(leaning, pitched(bent.b)));
		set(name(leg.end), slope);
		set(name(leg.hoof), flat);
	}

	const chest = placed.get("chest")!.turn;
	neckOf(now).forEach((turn, k) =>
		set(k < 4 ? neck[k]! : "head", after(chest, turn)),
	);
	const head = placed.get("head")!.turn;
	// What hangs from the neck hangs down, however that is held.
	neck.forEach((_, k) => {
		const low = now.low * LOW[k]! + now.curl * CURL[k]!;
		set(
			`mane${(k + 1) as 1 | 2 | 3 | 4}`,
			after(placed.get(neck[k]!)!.turn, pitched(-0.55 * low)),
		);
	});
	set("forelock", after(head, pitched(clamp(-0.3 * now.nose, -0.3, 0.12))));
	set("jaw", after(head, pitched(0.3 * now.jaw)));
	for (const side of ["L", "R"] as const) {
		const s = side === "L" ? 1 : -1;
		const { back, aside } = now.ears[side];
		const { along, out } = skeleton.head;
		const up: V = [
			0.18 * s,
			out[0] * 0.9 - along[0] * 0.38,
			out[1] * 0.9 - along[1] * 0.38,
		];
		const long = Math.hypot(...up);
		const axis: V = [up[0] / long, up[1] / long, up[2] / long];
		set(
			`ear${side}`,
			after(
				after(
					head,
					after(rolled(-0.3 * s * Math.max(0, aside)), pitched(-0.95 * back)),
				),
				round(axis, s * (1.7 * aside + 1.1 * Math.max(0, back))),
			),
		);
		// The upper lid goes down over the eye, round the line through its corners.
		set(
			`lid${side}`,
			after(
				head,
				round(
					[0, along[0] * s, along[1] * s],
					s * s * mix(0, 1.12, now.lids) * lidWay,
				),
			),
		);
	}
	const { lift, swing, tip } = now.tail;
	let turn = placed.get("pelvis")!.turn;
	([1, 2, 3, 4, 5, 6] as const).forEach((n) => {
		const t = (n - 1) / 5;
		turn = after(
			turn,
			after(
				rolled(mix(swing, tip, t) * 0.36),
				pitched(lift * (n < 3 ? 0.5 : -0.12)),
			),
		);
		set(`tail${n}`, turn);
	});
	return { root: sub(at, pelvis), turns };
}
/** Which way round the lid shuts. */
const lidWay = 1;
export { NONE };

/** Where a place on a bone is in a pose, as `drawHorse` has it. */
export function placeIn(
	skeleton: Skeleton,
	{ root, turns }: Pose,
	bone: Bone,
	place: V,
): V {
	const parents = new Map(bones.map(({ name, of }) => [name, of]));
	let it = sub(place, spotOf(skeleton, bone));
	for (let at: Bone | undefined = bone; at; at = parents.get(at)) {
		it = turned(turns[at] ?? NONE, it);
		const of = parents.get(at);
		it = add(
			it,
			sub(spotOf(skeleton, at), of ? spotOf(skeleton, of) : [0, 0, 0]),
		);
	}
	return add(it, root);
}
