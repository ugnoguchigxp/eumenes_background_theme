import type { Spec } from "../props";

/** What a file is to have at most, in bytes. What cannot do with it says so below. */
export const MOST = 5_000;
/**
 * What each has to be like: ./make.ts makes them so, and the tests hold the files to it. Metres: wide, high, deep.
 * The lowest 0.10 m of the stones, the basins, the lantern on a post and the posts for the bamboo that knocks are to
 * lie in the ground.
 */
export const specs = {
	"stone-tall-a": { size: [0.9, 1.4, 0.55] },
	"stone-tall-b": { size: [0.8, 1.1, 0.5] },
	"stone-tall-c": { size: [0.55, 0.85, 0.42] },
	"stone-low-a": { size: [1.5, 0.65, 0.85] },
	"stone-low-b": { size: [1.1, 0.48, 0.7] },
	"stone-low-c": { size: [0.8, 0.38, 0.5] },
	"stone-flat-a": { size: [1.2, 0.35, 0.72] },
	"stone-flat-b": { size: [0.7, 0.25, 0.48] },
	"step-stone": { size: [1.2, 0.35, 0.45] },
	"basin-rough": { size: [0.76, 0.58, 0.64] },
	// (From some way off the point on its hat is not seen.)
	"lantern-snow": { size: [0.65, 0.6, 0.65], share: 0.25, loose: 0.08 },
	"lantern-tall": { size: [0.6, 1.8, 0.52], share: 0.24 },
	"lantern-planted": { size: [0.3, 1.3, 0.3], share: 0.36 },
	// (From some way off its ring is not seen.)
	"lantern-hanging": { size: [0.25, 0.35, 0.22], share: 0.28, loose: 0.09 },
	sandals: { size: [0.22, 0.055, 0.25], share: 0.32 },
	"tile-eaves": { size: [0.96, 0.15, 0.36], ends: 0 },
	"ridge-end": { size: [0.48, 0.32, 0.13], share: 0.21, wall: true },
	carp: { size: [0.21, 0.25, 0.6], share: 0.3 },
	"basin-round": { size: [0.5, 0.55, 0.5], share: 0.3 },
	"water-ladle": { size: [0.45, 0.075, 0.07], share: 0.39 },
	knocker: { size: [0.6, 0.08, 0.08] },
	"knocker-stand": { size: [0.045, 0.4, 0.2], share: 0.36 },
	"barrier-stone": { size: [0.155, 0.175, 0.155], share: 0.38 },
	broom: { size: [0.36, 1.5, 0.12], share: 0.32, loose: 0.06 },
	rake: { size: [0.62, 1.5, 0.04], share: 0.36 },
	"straw-mat": { size: [0.4, 0.03, 0.4] },
	"straw-cap": { size: [0.52, 0.6, 0.52] },
	"straw-crown": { size: [0.33, 0.4, 0.33] },
} satisfies Record<string, Spec>;
export type GardenModel = keyof typeof specs;
