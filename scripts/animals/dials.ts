/**
 * Parameter definitions, bounds, and defaults for parametric quadrupeds.
 * Bounds are chosen to stay clear of self-intersection and skin folding.
 */

export type CoatPattern =
	| "solid"
	| "urajiro"
	| "mask"
	| "tanPoints"
	| "tiger"
	| "tabby"
	| "spotted"
	| "piebald"
	| "calico";

export type PupilShape = "round" | "vertical" | "horizontal";
export type EarKind =
	"pointed" | "rounded" | "lopLong" | "lopShort" | "folded" | "rose";
export type TailKind = "straight" | "curled" | "bushy" | "tufted" | "bob";
export type HornKind = "none" | "antler" | "goat" | "sheep";
export type CoatKind = "smooth" | "double" | "long" | "curly";
export type PoseKind = "stand" | "alert" | "sit" | "lie" | "graze";
export type MotionKind = "idle" | "walk" | "trot" | "run" | "sit" | "graze";

export interface DialBound {
	min: number;
	max: number;
	default: number;
	label: string;
}

/** Body & head residual dials mapped into `animals.bin`. */
export const BODY_DIALS = {
	chest_deep: { min: -0.9, max: 1.2, default: 0, label: "胸の深さ" },
	waist_tuck: { min: -0.8, max: 1.2, default: 0, label: "腰のくびれ" },
	muscle: { min: -0.8, max: 1.2, default: 0, label: "筋肉量" },
	fat: { min: -0.7, max: 1.2, default: 0, label: "脂肪量" },
	neck_thick: { min: -0.8, max: 1.2, default: 0, label: "首の太さ" },
	tail_thick: { min: -0.6, max: 1.2, default: 0, label: "尾の太さ" },
} as const satisfies Record<string, DialBound>;

export const HEAD_DIALS = {
	muzzle_len: { min: -0.7, max: 1.2, default: 0, label: "マズル長" },
	muzzle_wide: { min: -0.7, max: 1.2, default: 0, label: "マズル幅" },
	stop_angle: { min: -0.8, max: 1.2, default: 0, label: "額の段差" },
	skull_wide: { min: -0.7, max: 1.2, default: 0, label: "頭蓋幅" },
	jaw_wide: { min: -0.7, max: 1.2, default: 0, label: "顎幅" },
	eye_size: { min: -0.6, max: 1.1, default: 0, label: "目の大きさ" },
	eye_apart: { min: -0.7, max: 1.1, default: 0, label: "眼間幅" },
	ear_len: { min: -0.6, max: 1.2, default: 0, label: "耳の長さ" },
	ear_wide: { min: -0.6, max: 1.2, default: 0, label: "耳の幅" },
	ear_round: { min: 0, max: 1, default: 0, label: "耳の丸さ" },
} as const satisfies Record<string, DialBound>;

export const ALL_DIAL_BOUNDS: Record<string, DialBound> = {
	...BODY_DIALS,
	...HEAD_DIALS,
};

export const COAT_PATTERNS: readonly CoatPattern[] = [
	"solid",
	"urajiro",
	"mask",
	"tanPoints",
	"tiger",
	"tabby",
	"spotted",
	"piebald",
	"calico",
];

export const PUPIL_SHAPES: readonly PupilShape[] = [
	"round",
	"vertical",
	"horizontal",
];

export const EAR_KINDS: readonly EarKind[] = [
	"pointed",
	"rounded",
	"lopLong",
	"lopShort",
	"folded",
	"rose",
];

export const TAIL_KINDS: readonly TailKind[] = [
	"straight",
	"curled",
	"bushy",
	"tufted",
	"bob",
];

export const HORN_KINDS: readonly HornKind[] = [
	"none",
	"antler",
	"goat",
	"sheep",
];

export const COAT_KINDS: readonly CoatKind[] = [
	"smooth",
	"double",
	"long",
	"curly",
];

export const POSE_KINDS: readonly PoseKind[] = [
	"stand",
	"alert",
	"sit",
	"lie",
	"graze",
];

export const MOTION_KINDS: readonly MotionKind[] = [
	"idle",
	"walk",
	"trot",
	"run",
	"sit",
	"graze",
];

/** Muted natural coat colour palette (~40% grey mixed, zero near-primary hues). */
export const MUTED_COAT_PALETTE = [
	"#8c8376", // wolf ash brown
	"#b88a59", // shiba red sesame
	"#666b72", // husky slate grey
	"#734a35", // mahogany brown
	"#b78353", // corgi tan
	"#bca07c", // fawn
	"#a78e73", // brindle sand
	"#9a8f82", // warm stone
	"#bfa172", // golden muted
	"#c9c0b2", // cream wool
	"#9c856b", // tabby brown
	"#b57d4d", // tiger ochre
	"#b3966e", // lion sand
	"#9c7e5d", // deer russet
	"#c2b9ac", // goat warm grey
	"#d4cfc2", // sheep off-white
	"#5a5550", // charcoal
	"#7d7268", // taupe
] as const;

export const MUTED_EYE_COLOURS = [
	"#7c5f42", // amber brown
	"#5e4c3b", // dark brown
	"#8f855c", // muted olive/hazel
	"#768794", // husky muted blue-grey
	"#968250", // feline muted gold
] as const;

export function clamp(v: number, min: number, max: number): number {
	return v < min ? min : v > max ? max : v;
}
