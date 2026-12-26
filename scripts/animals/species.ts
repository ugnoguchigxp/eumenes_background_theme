/**
 * Complete preset table for all 17 quadruped species (14 carnivore + 3 ungulate),
 * plus same-family blending `between(a, b, t)` and correlated individual variation `another(species, seed)`.
 */
import type {
	CoatKind,
	CoatPattern,
	EarKind,
	HornKind,
	PupilShape,
	TailKind,
} from "./dials";
import type { FamilyName } from "./model";

export interface SpeciesPreset {
	name: string;
	label: string;
	family: FamilyName;
	shoulderHeight: number;
	/** Variation range around shoulderHeight (relative fraction). */
	heightSpread: number;
	baseColour: string;
	subColour: string;
	accentColour: string;
	eyeColour: string;
	noseColour: string;
	pattern: CoatPattern;
	pupil: PupilShape;
	ears: { kind: EarKind; droop: number; tilt: number };
	tail: { kind: TailKind; curl: number; bushiness: number };
	horns: { kind: HornKind; amount: number; tines: number };
	coat: {
		kind: CoatKind;
		mane: number;
		ruff: number;
		wool: number;
		beard: number;
		whiskers: number;
	};
	/** Allometric correlation scale: larger means stronger size->head/eye correlation in `another()`. */
	allometry: number;
	/** Alternate muted coat palettes for randomized individuals. */
	altColours: readonly [string, string][];
}

export const SPECIES_PRESETS: Record<string, SpeciesPreset> = {
	wolf: {
		name: "wolf",
		label: "狼",
		family: "carnivore",
		shoulderHeight: 0.72,
		heightSpread: 0.1,
		baseColour: "#7e7a72",
		subColour: "#cfc9be",
		accentColour: "#56534e",
		eyeColour: "#968250",
		noseColour: "#3f3a36",
		pattern: "mask",
		pupil: "round",
		ears: { kind: "pointed", droop: 0, tilt: 0 },
		tail: { kind: "bushy", curl: 0, bushiness: 0.85 },
		horns: { kind: "none", amount: 0, tines: 0 },
		coat: {
			kind: "double",
			mane: 0,
			ruff: 0.72,
			wool: 0,
			beard: 0,
			whiskers: 0.45,
		},
		allometry: 0.35,
		altColours: [
			["#7e7a72", "#cfc9be"],
			["#8d867a", "#d6d1c7"],
			["#5d5b58", "#b3afa7"],
		],
	},
	shiba: {
		name: "shiba",
		label: "柴犬",
		family: "carnivore",
		shoulderHeight: 0.39,
		heightSpread: 0.08,
		baseColour: "#b88a59",
		subColour: "#dfd7ca",
		accentColour: "#8f6a47",
		eyeColour: "#5e4c3b",
		noseColour: "#3b3530",
		pattern: "urajiro",
		pupil: "round",
		ears: { kind: "pointed", droop: 0, tilt: 0.05 },
		tail: { kind: "curled", curl: 0.9, bushiness: 0.6 },
		horns: { kind: "none", amount: 0, tines: 0 },
		coat: {
			kind: "double",
			mane: 0,
			ruff: 0.42,
			wool: 0,
			beard: 0,
			whiskers: 0.35,
		},
		allometry: 0.45,
		altColours: [
			["#b88a59", "#dfd7ca"],
			["#56514b", "#c5a988"],
			["#8a8072", "#dad4c8"],
		],
	},
	husky: {
		name: "husky",
		label: "ハスキー",
		family: "carnivore",
		shoulderHeight: 0.56,
		heightSpread: 0.09,
		baseColour: "#646970",
		subColour: "#d9d7d2",
		accentColour: "#4c5056",
		eyeColour: "#768794",
		noseColour: "#3b3734",
		pattern: "mask",
		pupil: "round",
		ears: { kind: "pointed", droop: 0, tilt: 0.02 },
		tail: { kind: "bushy", curl: 0.5, bushiness: 0.9 },
		horns: { kind: "none", amount: 0, tines: 0 },
		coat: {
			kind: "double",
			mane: 0,
			ruff: 0.65,
			wool: 0,
			beard: 0,
			whiskers: 0.35,
		},
		allometry: 0.35,
		altColours: [
			["#646970", "#d9d7d2"],
			["#8e7663", "#dad5cd"],
			["#787a7c", "#dcdad5"],
		],
	},
	dachshund: {
		name: "dachshund",
		label: "ダックスフント",
		family: "carnivore",
		shoulderHeight: 0.22,
		heightSpread: 0.08,
		baseColour: "#734e3a",
		subColour: "#a67d5b",
		accentColour: "#563b2d",
		eyeColour: "#5e4c3b",
		noseColour: "#38302b",
		pattern: "tanPoints",
		pupil: "round",
		ears: { kind: "lopLong", droop: 0.9, tilt: 0.1 },
		tail: { kind: "straight", curl: 0, bushiness: 0.2 },
		horns: { kind: "none", amount: 0, tines: 0 },
		coat: {
			kind: "smooth",
			mane: 0,
			ruff: 0,
			wool: 0,
			beard: 0,
			whiskers: 0.3,
		},
		allometry: 0.5,
		altColours: [
			["#734e3a", "#a67d5b"],
			["#4e4944", "#a9835b"],
			["#9e7350", "#c4a380"],
		],
	},
	corgi: {
		name: "corgi",
		label: "コーギー",
		family: "carnivore",
		shoulderHeight: 0.28,
		heightSpread: 0.08,
		baseColour: "#b78353",
		subColour: "#dfd9ce",
		accentColour: "#8c6543",
		eyeColour: "#5e4c3b",
		noseColour: "#3a332d",
		pattern: "urajiro",
		pupil: "round",
		ears: { kind: "pointed", droop: 0, tilt: 0.2 },
		tail: { kind: "bob", curl: 0, bushiness: 0.4 },
		horns: { kind: "none", amount: 0, tines: 0 },
		coat: {
			kind: "double",
			mane: 0,
			ruff: 0.45,
			wool: 0,
			beard: 0,
			whiskers: 0.3,
		},
		allometry: 0.5,
		altColours: [
			["#b78353", "#dfd9ce"],
			["#625c55", "#d8d1c5"],
		],
	},
	chihuahua: {
		name: "chihuahua",
		label: "チワワ",
		family: "carnivore",
		shoulderHeight: 0.18,
		heightSpread: 0.1,
		baseColour: "#bca07c",
		subColour: "#e0d5c3",
		accentColour: "#92785b",
		eyeColour: "#5e4c3b",
		noseColour: "#433830",
		pattern: "urajiro",
		pupil: "round",
		ears: { kind: "pointed", droop: 0, tilt: 0.25 },
		tail: { kind: "curled", curl: 0.6, bushiness: 0.25 },
		horns: { kind: "none", amount: 0, tines: 0 },
		coat: {
			kind: "smooth",
			mane: 0,
			ruff: 0,
			wool: 0,
			beard: 0,
			whiskers: 0.25,
		},
		allometry: 0.65,
		altColours: [
			["#bca07c", "#e0d5c3"],
			["#8a7866", "#d2c7b7"],
			["#59534d", "#bda88f"],
		],
	},
	bulldog: {
		name: "bulldog",
		label: "ブルドッグ",
		family: "carnivore",
		shoulderHeight: 0.36,
		heightSpread: 0.08,
		baseColour: "#a78e73",
		subColour: "#d8d1c7",
		accentColour: "#6e5c4c",
		eyeColour: "#5e4c3b",
		noseColour: "#3b342f",
		pattern: "piebald",
		pupil: "round",
		ears: { kind: "rose", droop: 0.55, tilt: 0.35 },
		tail: { kind: "bob", curl: 0, bushiness: 0.1 },
		horns: { kind: "none", amount: 0, tines: 0 },
		coat: {
			kind: "smooth",
			mane: 0,
			ruff: 0,
			wool: 0,
			beard: 0,
			whiskers: 0.25,
		},
		allometry: 0.3,
		altColours: [
			["#a78e73", "#d8d1c7"],
			["#8c7a69", "#d6d1c9"],
		],
	},
	greyhound: {
		name: "greyhound",
		label: "グレイハウンド",
		family: "carnivore",
		shoulderHeight: 0.72,
		heightSpread: 0.09,
		baseColour: "#9a8f82",
		subColour: "#cbc2b5",
		accentColour: "#70685f",
		eyeColour: "#5e4c3b",
		noseColour: "#3f3934",
		pattern: "solid",
		pupil: "round",
		ears: { kind: "rose", droop: 0.45, tilt: 0.3 },
		tail: { kind: "straight", curl: 0, bushiness: 0.0 },
		horns: { kind: "none", amount: 0, tines: 0 },
		coat: {
			kind: "smooth",
			mane: 0,
			ruff: 0,
			wool: 0,
			beard: 0,
			whiskers: 0.2,
		},
		allometry: 0.25,
		altColours: [
			["#9a8f82", "#cbc2b5"],
			["#62605d", "#9e9a94"],
			["#b59e84", "#d6cab9"],
		],
	},
	retriever: {
		name: "retriever",
		label: "レトリバー",
		family: "carnivore",
		shoulderHeight: 0.58,
		heightSpread: 0.08,
		baseColour: "#bfa172",
		subColour: "#d8c49d",
		accentColour: "#9e8157",
		eyeColour: "#5e4c3b",
		noseColour: "#41372f",
		pattern: "solid",
		pupil: "round",
		ears: { kind: "lopShort", droop: 0.85, tilt: 0.1 },
		tail: { kind: "bushy", curl: 0, bushiness: 0.7 },
		horns: { kind: "none", amount: 0, tines: 0 },
		coat: {
			kind: "long",
			mane: 0,
			ruff: 0.35,
			wool: 0,
			beard: 0,
			whiskers: 0.3,
		},
		allometry: 0.3,
		altColours: [
			["#bfa172", "#d8c49d"],
			["#cab58e", "#ded0b4"],
			["#a48056", "#c6ab83"],
		],
	},
	golden: {
		name: "golden",
		label: "ゴールデン・レトリーバー",
		family: "carnivore",
		shoulderHeight: 0.585,
		heightSpread: 0.068,
		baseColour: "#d6a15e",
		subColour: "#f2d6a1",
		accentColour: "#9e5f32",
		eyeColour: "#583a28",
		noseColour: "#342d2b",
		pattern: "solid",
		pupil: "round",
		ears: { kind: "lopShort", droop: 0.96, tilt: 0.08 },
		tail: { kind: "bushy", curl: 0.21, bushiness: 0.97 },
		horns: { kind: "none", amount: 0, tines: 0 },
		coat: {
			kind: "long",
			mane: 0,
			ruff: 0.79,
			wool: 0,
			beard: 0,
			whiskers: 0.23,
		},
		allometry: 0.33,
		altColours: [
			["#d6a15e", "#f2d6a1"],
			["#dfbd87", "#f2dfbc"],
			["#bb7e45", "#e4b67a"],
		],
	},
	poodle: {
		name: "poodle",
		label: "プードル",
		family: "carnivore",
		shoulderHeight: 0.55,
		heightSpread: 0.12,
		baseColour: "#c9c0b2",
		subColour: "#dcd5ca",
		accentColour: "#a3998b",
		eyeColour: "#5e4c3b",
		noseColour: "#3c352f",
		pattern: "solid",
		pupil: "round",
		ears: { kind: "lopLong", droop: 0.95, tilt: 0.08 },
		tail: { kind: "tufted", curl: 0, bushiness: 0.6 },
		horns: { kind: "none", amount: 0, tines: 0 },
		coat: {
			kind: "curly",
			mane: 0,
			ruff: 0.25,
			wool: 0.72,
			beard: 0,
			whiskers: 0.15,
		},
		allometry: 0.4,
		altColours: [
			["#c9c0b2", "#dcd5ca"],
			["#9e836a", "#bfa891"],
			["#595550", "#7c7770"],
		],
	},
	cat: {
		name: "cat",
		label: "イエネコ",
		family: "carnivore",
		shoulderHeight: 0.25,
		heightSpread: 0.1,
		baseColour: "#9c856b",
		subColour: "#d8cfc1",
		accentColour: "#5b4f43",
		eyeColour: "#8f855c",
		noseColour: "#a17d77",
		pattern: "tabby",
		pupil: "vertical",
		ears: { kind: "pointed", droop: 0, tilt: 0.15 },
		tail: { kind: "straight", curl: 0.25, bushiness: 0.25 },
		horns: { kind: "none", amount: 0, tines: 0 },
		coat: {
			kind: "smooth",
			mane: 0,
			ruff: 0.15,
			wool: 0,
			beard: 0,
			whiskers: 1.0,
		},
		allometry: 0.55,
		altColours: [
			["#9c856b", "#d8cfc1"],
			["#b58f65", "#ddd2c1"],
			["#787a7c", "#d3d1cc"],
			["#c6b9a6", "#dfd8cb"],
		],
	},
	tiger: {
		name: "tiger",
		label: "虎",
		family: "carnivore",
		shoulderHeight: 0.92,
		heightSpread: 0.09,
		baseColour: "#b57d4d",
		subColour: "#dad2c4",
		accentColour: "#433b35",
		eyeColour: "#968250",
		noseColour: "#8f655c",
		pattern: "tiger",
		pupil: "round",
		ears: { kind: "rounded", droop: 0, tilt: 0.25 },
		tail: { kind: "straight", curl: 0, bushiness: 0.15 },
		horns: { kind: "none", amount: 0, tines: 0 },
		coat: {
			kind: "double",
			mane: 0,
			ruff: 0.55,
			wool: 0,
			beard: 0,
			whiskers: 0.9,
		},
		allometry: 0.25,
		altColours: [
			["#b57d4d", "#dad2c4"],
			["#a87c54", "#d6cfc3"],
			["#c9c4bc", "#dedad3"],
		],
	},
	lion: {
		name: "lion",
		label: "ライオン",
		family: "carnivore",
		shoulderHeight: 1.05,
		heightSpread: 0.09,
		baseColour: "#b3966e",
		subColour: "#d5c6ad",
		accentColour: "#6d5239",
		eyeColour: "#8e7347",
		noseColour: "#56433c",
		pattern: "solid",
		pupil: "round",
		ears: { kind: "rounded", droop: 0, tilt: 0.28 },
		tail: { kind: "tufted", curl: 0, bushiness: 0.85 },
		horns: { kind: "none", amount: 0, tines: 0 },
		coat: {
			kind: "smooth",
			mane: 0.95,
			ruff: 0.35,
			wool: 0,
			beard: 0,
			whiskers: 0.85,
		},
		allometry: 0.25,
		altColours: [
			["#b3966e", "#d5c6ad"],
			["#a88a63", "#cfc0a8"],
		],
	},
	deer: {
		name: "deer",
		label: "鹿",
		family: "ungulate",
		shoulderHeight: 0.96,
		heightSpread: 0.12,
		baseColour: "#9c7e5d",
		subColour: "#d7cec0",
		accentColour: "#d8d1c4",
		eyeColour: "#524133",
		noseColour: "#3b342f",
		pattern: "spotted",
		pupil: "horizontal",
		ears: { kind: "pointed", droop: 0, tilt: 0.35 },
		tail: { kind: "bob", curl: 0, bushiness: 0.2 },
		horns: { kind: "antler", amount: 0.95, tines: 4 },
		coat: {
			kind: "smooth",
			mane: 0,
			ruff: 0,
			wool: 0,
			beard: 0,
			whiskers: 0.15,
		},
		allometry: 0.3,
		altColours: [
			["#9c7e5d", "#d7cec0"],
			["#8a7156", "#d2c8ba"],
			["#a88b68", "#dad1c4"],
		],
	},
	goat: {
		name: "goat",
		label: "ヤギ",
		family: "ungulate",
		shoulderHeight: 0.65,
		heightSpread: 0.1,
		baseColour: "#c2b9ac",
		subColour: "#ded8cd",
		accentColour: "#7a7065",
		eyeColour: "#8f8358",
		noseColour: "#6e6258",
		pattern: "urajiro",
		pupil: "horizontal",
		ears: { kind: "pointed", droop: 0.15, tilt: 0.55 },
		tail: { kind: "straight", curl: 0.25, bushiness: 0.2 },
		horns: { kind: "goat", amount: 0.9, tines: 0 },
		coat: {
			kind: "double",
			mane: 0,
			ruff: 0,
			wool: 0,
			beard: 0.9,
			whiskers: 0.2,
		},
		allometry: 0.35,
		altColours: [
			["#c2b9ac", "#ded8cd"],
			["#8e7f70", "#d4cdc2"],
			["#625c55", "#bdb4a8"],
		],
	},
	sheep: {
		name: "sheep",
		label: "羊",
		family: "ungulate",
		shoulderHeight: 0.68,
		heightSpread: 0.09,
		baseColour: "#d4cfc2",
		subColour: "#a89f91",
		accentColour: "#72685e",
		eyeColour: "#8c8058",
		noseColour: "#635a52",
		pattern: "solid",
		pupil: "horizontal",
		ears: { kind: "lopShort", droop: 0.4, tilt: 0.65 },
		tail: { kind: "bushy", curl: 0, bushiness: 0.5 },
		horns: { kind: "sheep", amount: 0.75, tines: 0 },
		coat: {
			kind: "curly",
			mane: 0,
			ruff: 0,
			wool: 0.95,
			beard: 0,
			whiskers: 0.1,
		},
		allometry: 0.3,
		altColours: [
			["#d4cfc2", "#a89f91"],
			["#c4bcae", "#7c7268"],
			["#7d756b", "#5c554d"],
		],
	},
};

export const ALL_SPECIES_NAMES = Object.keys(SPECIES_PRESETS);

export function speciesOf(name: string): SpeciesPreset {
	const p = SPECIES_PRESETS[name];
	if (!p) throw new Error(`Unknown species preset: ${name}`);
	return p;
}

/** Deterministic PRNG (Mulberry32). */
export function rngOf(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** Same-family blend descriptor. Rejects cross-family pairs cleanly. */
export function between(
	a: string,
	b: string,
	t: number,
): {
	species: string;
	mixWith: string;
	mixAmount: number;
} {
	const pa = speciesOf(a);
	const pb = speciesOf(b);
	if (pa.family !== pb.family) {
		throw new Error(
			`Cannot blend across families: ${a} (${pa.family}) vs ${b} (${pb.family})`,
		);
	}
	return {
		species: a,
		mixWith: b,
		mixAmount: Math.max(0, Math.min(1, t)),
	};
}

/** Generates a correlated individual variation descriptor for `species`. */
export function another(
	species: string,
	seed: number,
): {
	species: string;
	seed: number;
	shoulderHeight: number;
	baseColour: string;
	subColour: string;
	dials: Record<string, number>;
} {
	const p = speciesOf(species);
	const rand = rngOf(seed * 7919 + 13);
	const n = () => rand() + rand() - 1; // soft triangular [-1..1]
	const hDelta = n() * p.heightSpread;
	const shoulderHeight = p.shoulderHeight * (1 + hDelta);
	// Allometry: smaller individuals tend to have slightly larger skull & eyes
	const smallBias = -hDelta * 2.5 * p.allometry;
	const palette = p.altColours[Math.floor(rand() * p.altColours.length)] ?? [
		p.baseColour,
		p.subColour,
	];
	return {
		species,
		seed,
		shoulderHeight,
		baseColour: palette[0],
		subColour: palette[1],
		dials: {
			muzzle_len: n() * 0.25 - smallBias * 0.15,
			muzzle_wide: n() * 0.22,
			skull_wide: n() * 0.22 + smallBias * 0.25,
			eye_size: n() * 0.18 + smallBias * 0.35,
			ear_len: n() * 0.25,
			ear_wide: n() * 0.18,
			chest_deep: n() * 0.22,
			waist_tuck: n() * 0.22,
			muscle: n() * 0.3,
			fat: n() * 0.25,
			neck_thick: n() * 0.22,
			tail_thick: n() * 0.25,
		},
	};
}
