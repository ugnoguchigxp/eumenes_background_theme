/** Static comparison only. Run with bun test/people-portrait.fixture.ts [altman amodei pichai bezos]. */
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { type Asked, settled, short } from "../scripts/people/asked";
import { fitFace } from "../scripts/people/fit";
import { plainHair } from "../scripts/people/hair";
import { plainWear } from "../scripts/people/outfit";
import { understood } from "../scripts/people/understood";
import type { Sheet } from "../scripts/people/sheet-page";
import { sizes } from "../scripts/people/measures";
import { make, model, own } from "./people.fixture";

interface Sample {
	age: number;
	// Rough deviations in the direction of the reference, not measurements of the subject.
	z: Partial<
		Record<
			| "chinForward"
			| "eyeDepth"
			| "eyeWidth"
			| "noseUpturn"
			| "earSpread"
			| "foreheadHeight"
			| "faceLength"
			| "jawWidth"
			| "chinLength"
			| "cheekFullness"
			| "browHeight"
			| "eyeSpacing"
			| "eyeOpening"
			| "eyeSlant"
			| "noseForward"
			| "noseLength"
			| "noseWidth"
			| "mouthWidth"
			| "lowerLip",
			number
		>
	>;
	kinds: NonNullable<Asked["kinds"]>;
	hair: NonNullable<Asked["hair"]>;
	look: NonNullable<Asked["look"]>;
	glasses: string;
	mood: NonNullable<Asked["mood"]>;
	body: NonNullable<Asked["body"]>;
}

// The keys are for selecting tests. No name or person-specific seed goes to the fitter.
export const samples: Record<string, Sample> = {
	// https://commons.wikimedia.org/wiki/File:Meeting_with_Masayoshi_Son_and_Sam_Altman_(February_3,_2025)_(3x4_cropped_on_Altman).jpg
	altman: {
		age: 40,
		z: {
			faceLength: 0.84,
			jawWidth: 1.8,
			chinLength: -0.28,
			cheekFullness: -0.8,
			browHeight: -1.75,
			eyeSpacing: -0.9,
			eyeWidth: -1.48,
			eyeOpening: 0.63,
			// Slightly offset the built-in downward tilt of the drooping lid curve.
			eyeSlant: 0.68,
			eyeDepth: 1.08,
			noseForward: 1.48,
			noseLength: 1.12,
			noseUpturn: 0.26,
			noseWidth: 0.48,
			mouthWidth: 0.33,
			lowerLip: 1.53,
			earSpread: 0.17,
		},
		kinds: { eyes: "drooping" },
		hair: {
			kind: "tightCurls",
			fringe: -0.38,
			part: 0.52,
			full: -0.085,
			long: -0.71,
			line: -0.43,
			grey: 0.39,
		},
		look: {
			skin: 0.108,
			warmth: -0.21,
			blush: 0.04,
			hair: "brown",
			iris: "blue",
			brow: "softArch",
			browTilt: -5.65,
			browThick: -0.24,
			browDark: 0,
			eyeBags: 0.94,
			shadow: 0.4,
			fold: 0.75,
			nasolabial: 0.115,
			lipColour: 0.48,
			browApart: -3.55,
			irisSize: -0.83,
		},
		glasses: "none",
		mood: { smile: 0.115, browsDown: 0.26, blinkLeft: 0.056, squint: 0.092 },
		body: {
			weight: -1.1,
			shoulderWidth: -1.12,
			neckThickness: -0.6,
			neckLong: 0.45,
			waistWidth: -0.75,
			armThickness: -1,
			forearm: -0.57,
			thigh: -0.53,
			calf: -0.5,
			shoulderDrop: 0.32,
		},
	},
	// https://commons.wikimedia.org/wiki/File:Dario_Amodei_in_2023_(cropped).jpg
	amodei: {
		age: 42,
		z: {
			faceLength: 0.08,
			foreheadHeight: 2.45,
			jawWidth: 0.88,
			chinLength: -0.85,
			cheekFullness: 1.02,
			eyeOpening: 0.55,
			browHeight: -0.4,
			noseForward: 1.6,
			noseLength: 1.22,
			noseWidth: 1,
			mouthWidth: 1.1,
			chinForward: -1.26,
		},
		kinds: { nose: "long" },
		hair: {
			kind: "tightCurls",
			bald: "receding",
			line: -0.88,
			fringe: -0.95,
			full: 0.06,
			part: 0.6,
			long: 0.28,
			recess: 0.7,
		},
		look: {
			skin: 0.175,
			hair: "darkBrown",
			iris: "darkBrown",
			brow: "straight",
			browThick: -0.31,
			beard: "shadow",
			beardDark: 0.67,
			nasolabial: 0.55,
			eyeBags: 0.5,
			shadow: 0.32,
		},
		glasses: "square",
		mood: { smile: 0.48, laugh: 0.43, squint: 0.09 },
		body: {
			weight: 0.46,
			neckThickness: 0.65,
			neckLong: -0.56,
			waistWidth: 0.25,
			armThickness: 0.14,
		},
	},
	// https://commons.wikimedia.org/wiki/File:Sundar_Pichai_at_Google_Campus_-_20260528_(EP-206032A)_(cropped)_(cropped).jpg
	pichai: {
		age: 53,
		z: {
			faceLength: 1.42,
			foreheadHeight: 0.77,
			jawWidth: 0.16,
			chinLength: 0.11,
			cheekFullness: -0.16,
			browHeight: 0.2,
			eyeSpacing: -0.27,
			eyeOpening: -0.36,
			noseLength: 1.16,
			noseForward: 1.34,
			noseWidth: 0.69,
			mouthWidth: 0.97,
			lowerLip: 0.83,
		},
		kinds: { mouth: "full", ears: "large", nose: "own" },
		hair: {
			kind: "sidePart",
			full: -0.2,
			long: -0.9,
			line: 0.46,
			recess: 0.25,
			part: 0.94,
			fringe: -0.98,
			grey: 0.44,
		},
		look: {
			skin: 0.51,
			hair: "black",
			iris: "darkBrown",
			brow: "natural",
			browThick: -0.31,
			beard: "trimmed",
			beardDark: 0.15,
			nasolabial: 0.48,
			eyeBags: 0.67,
			warmth: -0.36,
			browTilt: -1.6,
			shadow: 0.43,
			lipColour: 0.64,
		},
		glasses: "square",
		mood: { smile: 0.34, squint: 0.21 },
		body: {
			weight: -1.31,
			shoulderWidth: -0.83,
			neckThickness: -0.91,
			neckLong: 0.7,
			waistWidth: -1,
			armThickness: -0.95,
			forearm: -0.63,
			thigh: -0.56,
			calf: -0.46,
			hipWidth: -0.54,
		},
	},
	// https://commons.wikimedia.org/wiki/File:Jeff_Bezos_at_Amazon_Spheres_Grand_Opening_in_Seattle_-_2018_(39074799225)_(cropped).jpg
	bezos: {
		age: 54,
		z: {
			faceLength: 0.18,
			jawWidth: 1.6,
			chinLength: 0.1,
			cheekFullness: 0.42,
			browHeight: 0.84,
			eyeSpacing: -0.17,
			eyeOpening: 0.37,
			eyeSlant: -0.75,
			noseForward: 1.48,
			noseLength: 0.95,
			noseWidth: 0.53,
			mouthWidth: -0.34,
			lowerLip: 0.63,
			chinForward: 1.12,
			earSpread: 0.65,
			eyeDepth: 1.19,
			foreheadHeight: 1.39,
		},
		kinds: { nose: "own", eyes: "own" },
		hair: { kind: "buzz", bald: "horseshoe", grey: 0.19 },
		look: {
			skin: 0.29,
			hair: "brown",
			iris: "brown",
			scalp: 0,
			brow: "sinking",
			browTilt: -0.5,
			browThick: -0.14,
			browApart: -2.4,
			eyeBags: 0.89,
			nasolabial: 0.76,
			foreheadLines: 1,
			browFurrow: 0.69,
			lipColour: 0.51,
			shadow: 0.48,
		},
		glasses: "none",
		mood: { smile: 0.37, browsUp: 0.25, squint: 0.1 },
		body: {
			weight: -0.33,
			shoulderWidth: 0.08,
			neckThickness: 0.37,
			neckLong: -0.3,
			waistWidth: -1.14,
			waistIn: 0.45,
			armThickness: -0.32,
			forearm: -0.28,
			thigh: -0.52,
			calf: -0.36,
			hipWidth: -0.69,
		},
	},
};

export function approximate({
	age,
	z,
	kinds,
	hair,
	look,
	glasses,
	mood,
	body,
}: Sample) {
	const { asked } = fitFace(model, z, {
		sex: 1,
		seed: 4,
		caricature: 1,
		likeness: 0.92,
	});
	// fitFace fits the underlying mesh. Carry the same observations to the drawn contour and lines.
	const {
		faceLength = 0,
		eyeDepth = 0,
		chinForward = 0,
		earSpread = 0,
		noseLength = 0,
		foreheadHeight = 0,
		chinLength = 0,
		jawWidth = 0,
		cheekFullness = 0,
		browHeight = 0,
		eyeOpening = 0,
		eyeSpacing = 0,
		eyeSlant = 0,
		noseForward = 0,
		mouthWidth = 0,
		lowerLip = 0,
	} = z;
	return settled(
		understood({
			...asked,
			age,
			variety: 0.15,
			looks: 0.55,
			drawn: 0.8,
			pose: "plain",
			kinds: { ...own, ...kinds },
			face: {
				...asked.face,
				headWide: -0.2 * faceLength,
				jawLong: 0.21 * faceLength,
				chinLong: 0.23 * chinLength,
				jawWide: 0.33 * jawWidth,
				chinWide: 0.26 * jawWidth,
				cheekFull: 0.3 * cheekFullness,
				eyeSize: -0.41,
				eyeWidth: z.eyeWidth ?? -0.4,
				eyeHood: 0.29 * eyeDepth,
				foreheadRound: 0.26 * foreheadHeight,
				headTall: 0.17 * foreheadHeight,
				noseTip: 0.34 * noseForward,
				noseTipHeight: 0 - 0.27 * noseLength,
				noseBridge: 0.63 * noseForward,
				earOut: 0.55 * earSpread,
				earSize: 0.56 * earSpread,
				chinOut: 0.4 * chinForward,
				eyeOuterLift: 0.29 * eyeSlant,
				mouthCorner: -0.09 - 0.12 * mouthWidth,
				mouthUp: 0.1 * noseLength,
				jawCorner: -0.08,
				eyeUpper: 0.21 * eyeOpening,
				eyeApart: 0.44 * eyeSpacing,
				eyeTilt: 0.42 * eyeSlant,
				noseTipOut: 0.43 * noseForward,
				mouthWide: 0.38 * mouthWidth,
				lipLowerFull: 0.46 * lowerLip,
			},
			body,
			mood,
			hair: { ...plainHair, ...hair },
			look: {
				warmth: 0,
				beard: "none",
				tattoo: "none",
				freckles: 0,
				lash: 0.05,
				fold: 0.82,
				irisSize: -0.52,
				browUp: 2.8 * browHeight,
				lipColour: 0.38,
				...look,
			},
			wear: {
				...plainWear,
				top: "tee",
				over: "none",
				bottom: "slim",
				shoes: "sneakers",
				topColour: "#475266",
				bottomColour: "#49464b",
				shoeColour: "#38343b",
				fit: -0.48,
				glasses,
				frameColour: "#282632",
			},
		}),
	);
}

/** Ratios to the same person with the generated body dials cleared. Use the model’s measurement rings in the rest pose. */
export function dimensions() {
	const { bones, at, corners, marks } = model;
	const skin = new Set(model.parts.skin);
	const bone = (n: string) => bones.names.indexOf(n);
	const holder = Array.from({ length: corners }, (_, v) => {
		const start = v * 4;
		let best = start;
		for (let k = 1; k < 4; k++)
			if (bones.hold[start + k]! > bones.hold[best]!) best = start + k;
		return bones.names[bones.of[best]!]!;
	});
	const { bodySizes } = sizes({
		marks,
		count: corners,
		bone,
		holder,
		x: (v) => at[v * 3]!,
		y: (v) => at[v * 3 + 1]!,
		z: (v) => at[v * 3 + 2]!,
		joint: (n, k) => bones.at[bone(n) * 3 + k]!,
		group: (name) => (v) => name === "skin_exterior" && skin.has(v),
	});

	return Object.fromEntries(
		Object.entries(samples).map(([name, sample]) => {
			const p = approximate(sample);
			const base = make({ ...p, body: {} }),
				made = make(p);
			const ratio = (key: string) => {
				const read = bodySizes[key]!;
				return read(made.at, made.joints) / read(base.at, base.joints);
			};
			return [
				name,
				{
					height: ratio("height"),
					shoulderWidth: ratio("shoulderWidth"),
					neckThickness: ratio("neckThickness"),
					waistWidth: ratio("waistWidth"),
					armThickness: ratio("armThickness"),
					chestDepth: ratio("chestDepth"),
				},
			];
		}),
	);
}

if (import.meta.main) {
	const args = process.argv.slice(2);
	const order = args.length ? [...new Set(args)] : Object.keys(samples);
	const people = order.map((id) => {
		if (!Object.hasOwn(samples, id))
			throw new Error("Choose from " + Object.keys(samples).join(", "));
		return short(approximate(samples[id]!));
	});
	const { openStudio } = await import("../scripts/people/studio");
	const dir = join(
		import.meta.dir,
		"../verification-reports/people-portrait-test",
		args.length ? order.join("-") : "all",
	);
	await mkdir(dir, { recursive: true });
	const ratios = dimensions();
	await Bun.write(
		join(dir, "ratios.json"),
		JSON.stringify(
			Object.fromEntries(order.map((id) => [id, ratios[id]])),
			null,
			2,
		) + "\n",
	);
	for (const [i, person] of people.entries())
		await Bun.write(
			join(dir, order[i] + ".json"),
			JSON.stringify(person, null, 2) + "\n",
		);
	const studio = await openStudio();
	try {
		const columns = people.length;
		const draw = (name: string, sheet: Sheet) =>
			studio.draw(sheet, join(dir, name + ".webp"));
		await draw("faces", {
			people,
			view: "face",
			turns: [0],
			columns: Math.min(columns, 2),
			width: 345,
			height: 350,
		});
		await draw("oblique", {
			people,
			view: "face",
			turns: [-36],
			columns: Math.min(columns, 2),
			width: 345,
			height: 350,
		});
		await draw("figures", {
			people,
			view: "body",
			turns: [0],
			columns,
			width: 258,
			height: 635,
		});
		for (const [name, angle] of [
			["comparison", 0],
			["side", -90],
		] as const)
			await draw(name, {
				people: [...people.map((p) => ({ ...p, body: {} })), ...people],
				view: "upper",
				turns: [angle],
				columns,
				width: 265,
				height: 404,
			});
	} finally {
		await studio.close();
	}
}
