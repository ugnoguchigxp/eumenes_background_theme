/** What may be asked of a horse: a breed settles how it is built, and each part of that may be asked for by itself. */
import type { Asked, Values } from "../values";

/** How a breed is built, each from -1 to 1 about a riding horse; `high`: metres at the withers. */
export type Build = {
	high: number;
	/** From slight to heavy: how broad the trunk and how thick the legs are. */
	heavy: number;
	/** How long its legs are for its height, how long its back, its neck and its head. */
	leggy: number;
	long: number;
	neck: number;
	head: number;
	/** How hollow its face is seen from the side: a Roman nose at -1, dished at 1. */
	dish: number;
	/** How thick and arched its neck is, and how round and full its croup. */
	crest: number;
	croup: number;
	/** How long and how full the hair of its mane and tail is, and the hair about its feet, 0 to 1. */
	hair: number;
	feather: number;
};
const built = (
	high: number,
	heavy: number,
	more: Partial<Build> = {},
): Build => ({
	high,
	heavy,
	leggy: 0,
	long: 0,
	neck: 0,
	head: 0,
	dish: 0,
	crest: 0,
	croup: 0,
	hair: 0.5,
	feather: 0,
	...more,
});
export const breeds = {
	/** A riding horse. */
	warmblood: built(1.66, 0),
	thoroughbred: built(1.63, -0.55, {
		leggy: 0.6,
		neck: 0.25,
		head: -0.1,
		crest: -0.5,
		croup: -0.3,
		hair: 0.3,
	}),
	arab: built(1.5, -0.4, {
		leggy: 0.2,
		long: -0.35,
		neck: 0.15,
		head: -0.35,
		dish: 1,
		crest: 0.15,
		croup: -0.1,
		hair: 0.6,
	}),
	/** The Russian trotter of Count Orlov. */
	trotter: built(1.62, 0.12, {
		long: 0.15,
		neck: 0.3,
		head: 0.05,
		dish: -0.15,
		crest: 0.45,
		croup: 0.2,
		hair: 0.7,
		feather: 0.12,
	}),
	andalusian: built(1.58, 0.2, {
		long: -0.25,
		head: 0.05,
		dish: -0.45,
		crest: 0.9,
		croup: 0.45,
		hair: 1,
	}),
	quarter: built(1.52, 0.4, {
		leggy: -0.2,
		long: 0.05,
		neck: -0.1,
		head: -0.2,
		crest: 0,
		croup: 0.8,
		hair: 0.35,
	}),
	/** One that draws ploughs and beer. */
	draft: built(1.76, 1, {
		leggy: -0.25,
		neck: -0.1,
		head: 0.35,
		dish: -0.8,
		crest: 0.9,
		croup: 1,
		hair: 0.7,
		feather: 1,
	}),
	friesian: built(1.63, 0.3, {
		neck: 0.3,
		head: 0.05,
		dish: 0.05,
		crest: 1,
		croup: 0.35,
		hair: 1,
		feather: 0.7,
	}),
	icelandic: built(1.38, 0.55, {
		leggy: -0.4,
		long: 0.15,
		neck: -0.35,
		head: 0.35,
		dish: -0.2,
		crest: 0.45,
		croup: 0.2,
		hair: 1,
		feather: 0.35,
	}),
	/** The small horse of the mountains of Kiso in Japan. */
	kiso: built(1.33, 0.45, {
		leggy: -0.6,
		long: 0.45,
		neck: -0.35,
		head: 0.5,
		dish: -0.25,
		crest: 0.2,
		croup: 0.1,
		hair: 0.85,
		feather: 0.15,
	}),
	przewalski: built(1.32, 0.4, {
		leggy: -0.45,
		long: 0.1,
		neck: -0.45,
		head: 0.65,
		dish: -0.5,
		crest: 0.55,
		hair: 0.1,
		feather: 0.1,
	}),
	shetland: built(1.02, 0.85, {
		leggy: -1,
		long: 0.2,
		neck: -0.4,
		head: 0.7,
		dish: 0.25,
		crest: 0.75,
		croup: 0.55,
		hair: 1,
		feather: 0.4,
	}),
} as const satisfies Record<string, Build>;
export type Breed = keyof typeof breeds;

export const coats = [
	"bay",
	"dark-bay",
	"black",
	"chestnut",
	"liver",
	"palomino",
	"buckskin",
	"dun",
	"grey",
	"dapple",
	"white",
	"roan",
	"pinto",
	"leopard",
] as const;
export const stars = [
	"none",
	"star",
	"stripe",
	"blaze",
	"snip",
	"bald",
] as const;
export const manes = ["long", "short", "standing", "plaited", "none"] as const;
export const tacks = [
	"none",
	"halter",
	"bridle",
	"girdle",
	"blinders",
	"saddle",
] as const;

const dial = (means: string) => ({ means, usual: 0, least: -1, most: 1 });
const from0 = (means: string, usual: number) => ({
	means,
	usual,
	least: 0,
	most: 1,
});
export const horseValues = {
	breed: {
		means:
			"what horse it is: it settles all that is not asked for; a trotter is the Russian one, a kiso the small one of Japan, a draft one draws heavy carts",
		usual: "warmblood",
		of: Object.keys(breeds) as Breed[],
	},
	age: {
		means:
			"how old it is, in years: below three it is a foal, all legs, with a short head and a curly tail; from about eighteen on its back sinks and its face goes grey",
		usual: 8,
		least: 0.1,
		most: 30,
	},
	size: {
		means: "how large it is for its breed, 1 being usual",
		usual: 1,
		least: 0.8,
		most: 1.2,
	},
	heavy: dial("how much heavier it is built than its breed, or slighter"),
	fat: dial("how well fed it is: lean at -1, round at 1"),
	leggy: dial("how much longer its legs are than usual"),
	long: dial("how much longer its back is"),
	neck: dial("how much longer its neck is"),
	head: dial("how much larger its head is"),
	dish: dial(
		"how its face goes, seen from the side: arched at -1, hollow at 1",
	),
	crest: dial("how much thicker and rounder its neck is, as a stallion's"),
	croup: dial("how much fuller its hind quarters are"),
	coat: {
		means:
			"its colour: bay is brown with a black mane, tail and legs, chestnut red all over, palomino golden with a pale mane, dapple grey with rings, pinto in large patches, leopard white with dark spots",
		usual: "bay",
		of: coats,
	},
	tone: dial("how much lighter its coat is, or darker"),
	star: {
		means:
			"the white on its face: a star on the brow, a stripe down the nose, a broad blaze, a snip at the nostrils, or all of it",
		usual: "none",
		of: stars,
	},
	socks: from0(
		"how high the white goes up its legs: none at 0, to the knee at 1",
		0,
	),
	mane: {
		means: "how its mane is worn: long, short, standing up, plaited, or none",
		usual: "long",
		of: manes,
	},
	hair: dial("how much longer and fuller its mane and tail are"),
	feather: dial("how much more hair it has about its feet"),
	tack: {
		means:
			"what it has on: a halter of leather, a bridle with reins, a halter with a broad girdle, that with large blinders beside the eyes that let it see only what is before it, or a saddle and a bridle",
		usual: "none",
		of: tacks,
	},
	leather: {
		means: "the colour of the leather",
		usual: "brown",
		of: ["brown", "black", "tan", "red"],
	},
} as const satisfies Values;
export type HorseAsked = Asked<typeof horseValues>;
