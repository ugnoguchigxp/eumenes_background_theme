/**
 * Input types (`AskedAnimal`), deterministic completion (`SettledAnimal`),
 * and `settled()` builder for parametric quadrupeds.
 */
import type {
	CoatKind,
	CoatPattern,
	EarKind,
	HornKind,
	PoseKind,
	PupilShape,
	TailKind,
} from "./dials";
import type { FamilyName } from "./model";
import { rngOf, speciesOf } from "./species";

export interface AskedAnimal {
	seed?: number;
	species?: string;
	mixWith?: string;
	mixAmount?: number;
	sex?: number; // -1 female .. +1 male
	age?: number; // 0 young .. 1 adult .. 2 old
	shoulderHeight?: number;
	dials?: Record<string, number>;
	ears?: Partial<{ kind: EarKind; droop: number; tilt: number }>;
	tail?: Partial<{ kind: TailKind; curl: number; bushiness: number }>;
	horns?: Partial<{ kind: HornKind; amount: number; tines: number }>;
	coat?: Partial<{
		kind: CoatKind;
		pattern: CoatPattern;
		baseColour: string;
		subColour: string;
		accentColour: string;
		mane: number;
		ruff: number;
		wool: number;
		beard: number;
		whiskers: number;
	}>;
	look?: Partial<{
		eyeColour: string;
		noseColour: string;
		pupil: PupilShape;
	}>;
	pose?: PoseKind;
}

export interface SettledAnimal {
	seed: number;
	family: FamilyName;
	species: string;
	mixWith?: string;
	mixAmount: number;
	sex: number;
	age: number;
	shoulderHeight: number;
	dials: Record<string, number>;
	ears: { kind: EarKind; droop: number; tilt: number };
	tail: { kind: TailKind; curl: number; bushiness: number };
	horns: { kind: HornKind; amount: number; tines: number };
	coat: {
		kind: CoatKind;
		pattern: CoatPattern;
		baseColour: string;
		subColour: string;
		accentColour: string;
		mane: number;
		ruff: number;
		wool: number;
		beard: number;
		whiskers: number;
	};
	look: {
		eyeColour: string;
		noseColour: string;
		pupil: PupilShape;
	};
	pose: PoseKind;
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Completes an `AskedAnimal` deterministically using its preset + optional same-family blend + seed. */
export function settled(asked: AskedAnimal = {}): SettledAnimal {
	const seed = Math.max(0, Math.floor(asked.seed ?? 0));
	const rand = rngOf(seed * 2654435761 + 17);
	const spName = asked.species ?? "shiba";
	const pA = speciesOf(spName);

	let pB = pA;
	let mixWith: string | undefined;
	let mixAmount = 0;
	if (asked.mixWith && (asked.mixAmount ?? 0) > 0) {
		pB = speciesOf(asked.mixWith);
		if (pB.family !== pA.family) {
			throw new Error(
				`Cannot mix across families: ${pA.name} (${pA.family}) + ${pB.name} (${pB.family})`,
			);
		}
		mixWith = asked.mixWith;
		mixAmount = Math.max(0, Math.min(1, asked.mixAmount!));
	}

	const sex = Math.max(-1, Math.min(1, asked.sex ?? rand() * 2 - 1));
	const age = Math.max(0, Math.min(2, asked.age ?? 1));
	const ageScale = age < 1 ? mix(0.62, 1.0, age) : 1.0;

	// Discrete Piece switching always passes through amount = 0 (no abrupt pop at t = 0.5)
	const pickThroughZero = (
		aKind: HornKind,
		aAmt: number,
		bKind: HornKind,
		bAmt: number,
		t: number,
	): { kind: HornKind; amount: number } => {
		if (aKind === bKind) return { kind: aKind, amount: mix(aAmt, bAmt, t) };
		if (t < 0.5) return { kind: aKind, amount: aAmt * (1 - t * 2) };
		return { kind: bKind, amount: bAmt * ((t - 0.5) * 2) };
	};

	// Male lion has mane; female lioness has minimal mane
	const lionSex = Math.max(0, (sex + 0.35) / 1.35);
	const pAMane = spName === "lion" ? pA.coat.mane * lionSex : pA.coat.mane;
	const pBMane = mixWith === "lion" ? pB.coat.mane * lionSex : pB.coat.mane;
	// Male deer carries antlers
	const deerSex = Math.max(0, (sex + 0.2) / 1.2);
	const pAHorns =
		spName === "deer" ? pA.horns.amount * deerSex : pA.horns.amount;
	const pBHorns =
		mixWith === "deer" ? pB.horns.amount * deerSex : pB.horns.amount;

	const hornPick = pickThroughZero(
		pA.horns.kind,
		pAHorns,
		pB.horns.kind,
		pBHorns,
		mixAmount,
	);
	const useB = mixAmount >= 0.5;
	const baseRef = useB ? pB : pA;

	const shoulderHeight =
		(asked.shoulderHeight ??
			mix(pA.shoulderHeight, pB.shoulderHeight, mixAmount)) * ageScale;

	const dials: Record<string, number> = { ...asked.dials };
	// Subtle sex/age allometry if unspecified
	if (dials.muscle === undefined) dials.muscle = sex * 0.16;
	if (dials.skull_wide === undefined && age < 0.8) {
		dials.skull_wide = (0.8 - age) * 0.4;
		dials.eye_size = (dials.eye_size ?? 0) + (0.8 - age) * 0.5;
	}

	return {
		seed,
		family: pA.family,
		species: spName,
		mixWith,
		mixAmount,
		sex,
		age,
		shoulderHeight,
		dials,
		ears: {
			kind: asked.ears?.kind ?? baseRef.ears.kind,
			droop: asked.ears?.droop ?? mix(pA.ears.droop, pB.ears.droop, mixAmount),
			tilt: asked.ears?.tilt ?? mix(pA.ears.tilt, pB.ears.tilt, mixAmount),
		},
		tail: {
			kind: asked.tail?.kind ?? baseRef.tail.kind,
			curl: asked.tail?.curl ?? mix(pA.tail.curl, pB.tail.curl, mixAmount),
			bushiness:
				asked.tail?.bushiness ??
				mix(pA.tail.bushiness, pB.tail.bushiness, mixAmount),
		},
		horns: {
			kind: asked.horns?.kind ?? hornPick.kind,
			amount: asked.horns?.amount ?? hornPick.amount,
			tines:
				asked.horns?.tines ??
				Math.round(mix(pA.horns.tines, pB.horns.tines, mixAmount)),
		},
		coat: {
			kind: asked.coat?.kind ?? baseRef.coat.kind,
			pattern: asked.coat?.pattern ?? baseRef.pattern,
			baseColour: asked.coat?.baseColour ?? baseRef.baseColour,
			subColour: asked.coat?.subColour ?? baseRef.subColour,
			accentColour: asked.coat?.accentColour ?? baseRef.accentColour,
			mane: asked.coat?.mane ?? mix(pAMane, pBMane, mixAmount),
			ruff: asked.coat?.ruff ?? mix(pA.coat.ruff, pB.coat.ruff, mixAmount),
			wool: asked.coat?.wool ?? mix(pA.coat.wool, pB.coat.wool, mixAmount),
			beard: asked.coat?.beard ?? mix(pA.coat.beard, pB.coat.beard, mixAmount),
			whiskers:
				asked.coat?.whiskers ??
				mix(pA.coat.whiskers, pB.coat.whiskers, mixAmount),
		},
		look: {
			eyeColour: asked.look?.eyeColour ?? baseRef.eyeColour,
			noseColour: asked.look?.noseColour ?? baseRef.noseColour,
			pupil: asked.look?.pupil ?? baseRef.pupil,
		},
		pose: asked.pose ?? "stand",
	};
}
