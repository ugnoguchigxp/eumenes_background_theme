/** Where the joints of a horse are as it is built: standing square, its neck half raised. Metres; it looks along +z. */
import type { V } from "../vector";
import type { Measures } from "./build";

/** Each bone and what it hangs on; a bone that a horse has twice ends in L, on its left, or R. */
const one = [
	["pelvis", undefined],
	["loin", "pelvis"],
	["ribs", "loin"],
	["chest", "ribs"],
	["neck1", "chest"],
	["neck2", "neck1"],
	["neck3", "neck2"],
	["neck4", "neck3"],
	["head", "neck4"],
	["jaw", "head"],
	["forelock", "head"],
	["mane1", "neck1"],
	["mane2", "neck2"],
	["mane3", "neck3"],
	["mane4", "neck4"],
	["tail1", "pelvis"],
	["tail2", "tail1"],
	["tail3", "tail2"],
	["tail4", "tail3"],
	["tail5", "tail4"],
	["tail6", "tail5"],
] as const;
const two = [
	["ear", "head"],
	["lid", "head"],
	["eye", "head"],
	["scapula", "chest"],
	["humerus", "scapula"],
	["forearm", "humerus"],
	["cannon", "forearm"],
	["pastern", "cannon"],
	["hoof", "pastern"],
	["femur", "pelvis"],
	["tibia", "femur"],
	["shank", "tibia"],
	["ankle", "shank"],
	["heel", "ankle"],
] as const;
export type Middle = (typeof one)[number][0];
export type Paired = (typeof two)[number][0];
export type Side = "L" | "R";
export type Bone = Middle | `${Paired}${Side}`;
const isPaired = (it: string): it is Paired =>
	two.some(([name]) => name === it);

export const bones: readonly { name: Bone; of?: Bone }[] = [
	...one.map(([name, of]) => (of ? { name, of } : { name })),
	...(["L", "R"] as const).flatMap((side) =>
		two.map(([name, of]) => ({
			name: `${name}${side}` as const,
			of: (isPaired(of) ? `${of}${side}` : of) as Bone,
		})),
	),
];

export type Spots = Readonly<Record<Middle | Paired, V>>;
/** Along the head from the poll to the muzzle, and out of the bridge of its nose. */
export type HeadFrame = {
	at: V;
	along: readonly [y: number, z: number];
	out: readonly [y: number, z: number];
	/** Metres from the poll to the end of the muzzle. */
	long: number;
};
export type Skeleton = {
	/** The joints of the middle, and those of its left side; those of the right are the same with x the other way. */
	spots: Spots;
	head: HeadFrame;
	/** The trunk is so much longer or shorter than a square horse's, and its height goes by this: one of the part up to its elbows, one from there on. */
	warp(y: number): number;
	stretch: number;
};
/** The angle of the head to the ground as it is built, in radians. */
const HANGS = 0.84;

export function skeletonOf(m: Measures): Skeleton {
	const { high: H } = m;
	const deep = 1 - 0.115 * m.leggy + 0.075 * Math.max(0, m.heavy);
	const elbow = 1 - 0.5 * deep;
	const warp = (y: number) =>
		y > 0.5 ? 1 - (1 - y) * deep : (y * elbow) / 0.5;
	const stretch = 1 + 0.055 * m.long + 0.04 * Math.max(0, m.heavy);
	const at = (x: number, y: number, z: number): V => [
		x * H,
		warp(y) * H,
		z * stretch * H,
	];
	// The neck goes on from the withers, whatever is under them.
	const neck = 0.93 + 0.12 * m.neck;
	const base = [0.87, 0.36 * stretch] as const;
	const up = (y: number, z: number): V => [
		0,
		(base[0] + (y - base[0]) * neck) * H,
		(base[1] + (z - 0.36) * neck) * H,
	];
	const poll = up(1.285, 0.785);
	const long = 0.4 * (1 + 0.17 * m.head) * H;
	const along = [-Math.sin(HANGS), Math.cos(HANGS)] as const;
	const out = [along[1], -along[0]] as const;
	/** On the head: a part of its length from the poll, and of that length out of its line. */
	const on = (x: number, s: number, v: number): V => [
		x * long,
		poll[1] + (along[0] * s + out[0] * v) * long,
		poll[2] + (along[1] * s + out[1] * v) * long,
	];
	const wide = 1 + 0.22 * m.heavy;
	return {
		warp,
		stretch,
		head: { at: poll, along, out, long },
		spots: {
			pelvis: at(0, 0.86, -0.3),
			loin: at(0, 0.87, -0.12),
			ribs: at(0, 0.85, 0.08),
			chest: at(0, 0.8, 0.25),
			neck1: up(0.87, 0.36),
			neck2: up(1.0, 0.5),
			neck3: up(1.115, 0.605),
			neck4: up(1.21, 0.7),
			head: poll,
			jaw: on(0, 0.22, -0.13),
			forelock: on(0, 0.0, 0.12),
			mane1: up(1.03, 0.31),
			mane2: up(1.125, 0.4),
			mane3: up(1.225, 0.5),
			mane4: up(1.3, 0.62),
			tail1: at(0, 0.915, -0.475),
			tail2: at(0, 0.86, -0.545),
			tail3: at(0, 0.74, -0.585),
			tail4: at(0, 0.6, -0.6),
			tail5: at(0, 0.45, -0.6),
			tail6: at(0, 0.3, -0.595),
			ear: on(0.082, 0.015, 0.115),
			lid: on(0.128, 0.315, 0.062),
			eye: on(0.128, 0.315, 0.062),
			scapula: at(0.06 * wide, 0.9, 0.25),
			humerus: at(0.105 * wide, 0.675, 0.42),
			forearm: at(0.11 * wide, 0.595, 0.27),
			cannon: at(0.1 * wide, 0.315, 0.292),
			pastern: at(0.1 * wide, 0.135, 0.287),
			hoof: at(0.1 * wide, 0.062, 0.32),
			femur: at(0.09 * wide, 0.82, -0.33),
			tibia: at(0.12 * wide, 0.625, -0.19),
			shank: at(0.1 * wide, 0.395, -0.425),
			ankle: at(0.1 * wide, 0.145, -0.412),
			heel: at(0.1 * wide, 0.066, -0.377),
		},
	};
}
/** Where a bone's joint is. */
export function spotOf({ spots }: Pick<Skeleton, "spots">, bone: Bone): V {
	const own = (spots as Readonly<Record<string, V>>)[bone];
	if (own) return own;
	const [x, y, z] = spots[bone.slice(0, -1) as Paired];
	return [bone.endsWith("L") ? x : -x, y, z];
}
