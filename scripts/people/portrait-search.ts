/** Search finished shapes. No subject names, saved portraits or image embeddings. */
import { type Person, settled } from "./asked";
import { brows, kinds, type Feature } from "./choices";
import { broken } from "./face-rules";
import { mouthOf } from "./face-lines";
import { fitFace, solveLinear } from "./fit";
import { plainHair } from "./hair";
import type { Model } from "./model";
import { plainWear } from "./outfit";
import { maker } from "./person";
import {
	type Axis,
	balanceOf,
	type PortraitCard,
	portraitCard,
	scales,
	step,
	strength,
} from "./portrait-card";
import { hairSearch } from "./portrait-hair";
import { portraitMeasures, type Vector } from "./portrait-measures";
import { understood } from "./understood";

interface Part {
	part: Feature | "brow" | "body" | "mouthPosition";
	axes: Axis[];
	// The size of one probe in each continuous control. Bounds also apply after adding corrections.
	controls: Record<string, number>;
}
const groups: Part[] = [
	{
		part: "body",
		axes: [
			"height",
			"shoulders",
			"chest",
			"waist",
			"arms",
			"neck",
			"hips",
			"thighs",
		],
		controls: {
			height: 1,
			shoulderWidth: 1,
			chestDepth: 1,
			waistWidth: 1,
			armThickness: 1,
			neckThickness: 1,
			hipWidth: 1,
			thigh: 1,
		},
	},
	{
		part: "contour",
		axes: [
			"length",
			"jaw",
			"chinLength",
			"chinProjection",
			"cheek",
			"forehead",
		],
		controls: {
			headWide: 0.5,
			jawWide: 0.5,
			jawLong: 0.5,
			chinLong: 0.5,
			chinWide: 0.45,
			chinOut: 0.55,
			cheekFull: 0.55,
			headTall: 0.42,
		},
	},
	{
		part: "eyes",
		axes: ["tilt", "opening", "eyeWidth", "spacing", "depth", "lidPeak"],
		controls: {
			eyeSize: 0.55,
			eyeTilt: 0.55,
			eyeUpper: 0.52,
			eyeLower: 0.52,
			eyeWidth: 1,
			eyeApart: 0.46,
			eyeSpacing: 0.72,
			eyeHood: 0.5,
			eyeOut: 0.5,
		},
	},
	{
		part: "brow",
		axes: ["browGap", "browWeight", "browSlope", "arch"],
		controls: { browUp: 3, browThick: 0.42, browTilt: 7, browArch: 0.6 },
	},
	{
		part: "nose",
		axes: ["noseLength", "noseWidth", "noseBridge", "projection", "noseTip"],
		controls: {
			noseSize: 0.4,
			noseTipHeight: 0.55,
			noseTipOut: 0.58,
			noseBridge: 1,
			noseRoot: 0.55,
			nostrils: 0.35,
		},
	},
	{
		part: "mouth",
		axes: ["mouthWidth", "upperLip", "lowerLip", "corners"],
		controls: {
			mouthWide: 0.65,
			lipUpperFull: 0.6,
			lipLowerFull: 0.6,
			mouthCorner: 0.62,
		},
	},
	// Moving a mouth need not change its shape or turn the corners up.
	{
		part: "mouthPosition",
		axes: ["noseToMouth"],
		controls: { mouthUp: 0.52 },
	},
	{
		part: "ears",
		axes: ["earSize", "earSpread"],
		controls: { earOut: 0.45, earSize: 0.5 },
	},
];
const markers: Partial<Record<Axis, string>> = {
	length: "faceLength",
	jaw: "jawWidth",
	cheek: "cheekFullness",
	forehead: "foreheadHeight",
	chinProjection: "chinForward",
	chinLength: "chinLength",
	eyeWidth: "eyeWidth",
	spacing: "eyeSpacing",
	depth: "eyeDepth",
	browGap: "browHeight",
	noseLength: "noseLength",
	noseWidth: "noseWidth",
	noseBridge: "noseBridge",
	projection: "noseForward",
	noseTip: "noseUpturn",
	mouthWidth: "mouthWidth",
	lowerLip: "lowerLip",
	upperLip: "upperLip",
	earSize: "earLength",
	earSpread: "earSpread",
};
function request(card: PortraitCard, axis: Axis) {
	const trait = card.traits[axis];
	const label = typeof trait === "object" ? trait.level : trait;
	const priority = typeof trait === "object" ? trait.importance : undefined;
	return {
		level: step(label),
		weight:
			trait === undefined
				? 0
				: priority === "main"
					? 3
					: priority === "uncertain"
						? 0.3
						: 1,
	};
}

function start(model: Model, card: PortraitCard, previous?: Person) {
	const sex = card.sex === "man" ? 1 : card.sex === "woman" ? -1 : 0;
	const observation: Record<string, number> = {};
	for (const [axis, name] of Object.entries(markers)) {
		const { level, weight } = request(card, axis as Axis);
		if (weight) observation[name] = level * Math.min(1, weight);
	}
	const { asked } = fitFace(model, observation, {
		seed: 1,
		sex,
		likeness: 0.9,
		caricature: 1,
	});
	const f = card.finish ?? {};
	const h = card.hair;
	const p = settled({
		...asked,
		portrait: true,
		age: card.age,
		drawn: 0.8,
		looks: 0.5,
		variety: 0,
		body: {},
		pose: "plain",
		mood: {},
		kinds: {
			eyes: "own",
			nose: "own",
			ears: "own",
			contour: "own",
			mouth: "own",
		},
		hair: plainHair,
		wear: {
			...plainWear,
			top: "tee",
			over: "none",
			bottom: "slim",
			shoes: "sneakers",
			fit: -0.4,
			glasses: f.glasses ?? "none",
			topColour: "#43536a",
			bottomColour: "#4b4a51",
			shoeColour: "#393638",
			frameColour: "#322e31",
		},
		look: {
			smileWidth: strength(f.smileWidth ?? "normal"),
			relief: f.relief ? strength(f.relief) : 1,
			skin: [0.08, 0.17, 0.32, 0.52, 0.74][step(f.skin) + 2]!,
			warmth: step(f.warmth) * 0.28,
			hair: h?.colour ?? "darkBrown",
			iris: f.iris ?? "brown",
			beard: f.beard ?? "none",
			beardDark: 0.5,
			scalp: h?.length === "bare" ? 0 : 0.93,
			irisSize: -0.6,
			fold: 0.7,
			lash: sex < 0 ? 0.32 : 0.08,
			liner: sex < 0 ? 0.24 : 0,
			brow: "natural",
			browUp: 0,
			browTilt: 0,
			browThick: 0,
			browDark: 0.35,
			browGrey: f.browGrey ? strength(f.browGrey) : 0,
			lowerLid: f.lowerLid ? strength(f.lowerLid) : 0,
			browApart: 0,
			tattoo: "none",
			freckles: 0,
			blush: 0.07 + 0.035 * step(f.cheekColour),
			shadow: 0.28 + 0.14 * step(f.eyeShadow),
			lipColour: 0.43 + 0.17 * step(f.lipTone),
			eyeBags: 0.4 + 0.2 * step(f.bags),
			nasolabial: 0.32 + 0.16 * step(f.smileLines),
			browFurrow: 0.36 + 0.18 * step(f.furrow ?? "veryLow"),
			foreheadLines: 0.44 + 0.22 * step(f.foreheadLines ?? "veryLow"),
		},
	});
	if (!previous) return p;
	if (previous.sex !== sex) throw new Error("An edit keeps the original sex");
	// Hair colour, scalp coverage and makeup may be edited without redrawing the facial structure.
	const look = { ...previous.look };
	const inks = {
		smileWidth: "smileWidth",
		relief: "relief",
		skin: "skin",
		warmth: "warmth",
		eyeShadow: "shadow",
		browGrey: "browGrey",
		lowerLid: "lowerLid",
		bags: "eyeBags",
		smileLines: "nasolabial",
		lipTone: "lipColour",
		furrow: "browFurrow",
		foreheadLines: "foreheadLines",
		cheekColour: "blush",
		iris: "iris",
		beard: "beard",
	} as const;
	for (const [name, key] of Object.entries(inks)) {
		if (f[name as keyof typeof inks] !== undefined)
			Object.assign(look, { [key]: p.look[key] });
	}
	if (h?.colour) look.hair = h.colour;
	if (h?.length) look.scalp = p.look.scalp;
	return {
		...previous,
		age: card.age,
		mood: {},
		look,
		wear: { ...previous.wear, glasses: f.glasses ?? previous.wear.glasses },
	};
}

// These are visible ranges of the cel drawing. Other axes are relative to the subject's neutral base.
const centres: Partial<Vector> = {
	tilt: 0,
	opening: 0.49,
	eyeWidth: 0.243,
	lidPeak: 0,
	browSlope: -0.11,
	arch: 0.045,
};
function targets(card: PortraitCard, base: Vector) {
	const goal = { ...base };
	for (const axis of Object.keys(card.traits) as Axis[]) {
		goal[axis] =
			(centres[axis] ?? base[axis]) + scales[axis] * request(card, axis).level;
	}
	return goal;
}
function section(g: Part) {
	return g.part === "body" ? "body" : g.part === "brow" ? "look" : "face";
}
type Control = {
	field: ReturnType<typeof section>;
	name: string;
	amount: number;
};
const dials = (g: Part): Control[] =>
	Object.entries(g.controls).map(([name, amount]) => ({
		field: section(g),
		name,
		amount,
	}));
function move(p: Person, controls: Control[], amounts: number[]) {
	const q = {
		...p,
		face: { ...p.face },
		body: { ...p.body },
		look: { ...p.look },
	};
	for (const [i, { field, name, amount }] of controls.entries()) {
		const part = q[field] as Record<string, number>;
		const x = (part[name] ?? 0) + amounts[i]! * amount;
		// Stay away from combinations of extremes where the geometry can fold.
		const limit =
			field === "look"
				? name === "smileWidth"
					? 1
					: name === "browUp"
						? 5
						: name === "browTilt"
							? 13
							: 0.85
				: field === "face" && amount < 1
					? 1.06
					: 2.2;
		const low = name === "smileWidth" ? 0 : -limit;
		part[name] =
			0 + Math.round(10000 * Math.min(limit, Math.max(low, x))) / 10000;
	}
	return q;
}
function options(g: Part, p: Person): Person[] {
	const part = g.part;
	if (part === "mouthPosition") return [p];
	if (part === "brow")
		return brows
			.filter((b) => !["dots", "joined"].includes(b.name))
			.map(({ name }) => ({ ...p, look: { ...p.look, brow: name } }));
	if (part === "body")
		return [-1.3, -0.65, 0, 0.65, 1.3].flatMap((weight) =>
			[0, 0.9, 1.7].map((muscle) => ({
				...p,
				body: { ...p.body, weight, muscle },
			})),
		);
	return kinds[part]
		.filter((k) => k.name !== "pointed")
		.map(({ name }) => ({ ...p, kinds: { ...p.kinds, [part]: name } }));
}
const expressions = {
	rest: {},
	smile: { smile: 0.45, squint: 0.09 },
	grin: { smile: 0.6, laugh: 0.46, squint: 0.17 },
	stern: { browsDown: 0.52, squint: 0.18, pout: 0.35 },
};
/** Signed differences come from the observation, never from a seed or a name.
 * Apply them after fitting the average face, without rerunning the search. */
export function withBalance(p: Person, balance: PortraitCard["balance"]) {
	if (!balance) return p;
	const look = { ...p.look };
	if (balance.widerEye) look.lidBalance = balanceOf(balance.widerEye);
	if (balance.higherBrow) look.browBalance = balanceOf(balance.higherBrow);
	if (balance.higherCorner)
		look.cornerBalance = balanceOf(balance.higherCorner);
	return { ...p, look };
}

export function portraitSearch(model: Model) {
	const make = maker(model);
	const read = portraitMeasures(model);
	const hair = hairSearch(model);
	function evaluate(p: Person, smile?: Person["mood"]) {
		const made = make(p);
		const vector = read(p, made);
		// Only the mouth width was observed in a smile. Reuse the resting
		// geometry so the smile does not contaminate the other measurements.
		if (smile)
			vector.mouthWidth =
				mouthOf({ ...p, mood: smile }, made.drawing).wide /
				(1000 * made.drawing.half);
		const valid =
			broken(made.drawing.sizes).length === 0 &&
			Object.values(vector).every(Number.isFinite) &&
			made.at.every(Number.isFinite);
		return { p, vector, valid };
	}
	return (input: PortraitCard, previous?: Person) => {
		const card = portraitCard.parse(input);
		const initial = start(model, card, previous);
		const { expression, squint, pout } = card.finish ?? {};
		const mood: Person["mood"] = {
			...(expression ? expressions[expression] : previous?.mood),
		};
		if (squint) mood.squint = strength(squint) * (mood.laugh ? 0.34 : 0.68);
		if (pout) mood.pout = strength(pout);
		const smiling =
			initial.portrait &&
			!!(mood.smile || mood.laugh) &&
			!!card.traits.mouthWidth;
		const sample = (p: Person) => evaluate(p, smiling ? mood : undefined);
		const reference = sample(initial);
		if (!reference.valid) throw new Error("Invalid starting shape");
		const goal = targets(
			card,
			smiling ? evaluate(initial).vector : reference.vector,
		);
		const controlsOf = (g: Part) => {
			const controls = dials(g);
			if (smiling && g.part === "mouth" && !card.finish?.smileWidth)
				controls.push({ field: "look", name: "smileWidth", amount: 0.32 });
			return controls;
		};
		const active = groups.filter((g) =>
			g.axes.some((a) => card.traits[a] !== undefined),
		);
		const axes = active
			.flatMap((g) => g.axes)
			.filter((a) => card.traits[a] !== undefined);
		const error = (v: Vector, keys: Axis[]) =>
			keys.map(
				(a) =>
					((v[a] - goal[a]) / scales[a]) * Math.sqrt(request(card, a).weight),
			);
		const score = (v: number[]) => v.reduce((s, x) => s + x * x, 0);
		// Learn a local response matrix from one probe per dial. Solve a small ridge
		// regression for every discrete option and rank in visible feature space.
		function projector(
			base: typeof reference,
			keys: Axis[],
			controls: Control[],
		) {
			const first = error(base.vector, keys);
			const columns = controls.map((control) => {
				const test = sample(move(base.p, [control], [0.28]));
				return error(test.vector, keys).map((n, i) =>
					test.valid ? (n - first[i]!) / 0.28 : 0,
				);
			});
			const dot = (x: number[], y: number[]) =>
				x.reduce((s, v, i) => s + v * y[i]!, 0);
			const matrix = columns.map((a, i) =>
				columns.map((b, j) => dot(a, b) + (i === j ? 0.22 : 0)),
			);
			return (sample: typeof base) => {
				const offset = error(sample.vector, keys);
				const delta = solveLinear(
					matrix,
					columns.map((c) => -dot(c, offset)),
				).map((x) => Math.max(-1.6, Math.min(1.6, x)));
				const predicted = offset.map(
					(e, j) => e + columns.reduce((s, c, i) => s + c[j]! * delta[i]!, 0),
				);
				return {
					person: move(sample.p, controls, delta),
					cost: score(predicted) + 0.22 * score(delta),
					penalty: 0.06 * score(delta),
				};
			};
		}
		let current = reference;
		const searched: Record<string, number> = {};
		for (const group of active) {
			const keys = group.axes.filter((a) => card.traits[a] !== undefined);
			const fit = projector(current, keys, controlsOf(group));
			const ranked = options(group, current.p)
				.map(sample)
				.filter((r) => r.valid)
				.map(fit)
				.sort((a, b) => a.cost - b.cost);
			searched[group.part] = ranked.length;
			let best = score(error(current.vector, keys));
			for (const candidate of ranked.slice(0, 3)) {
				const trial = sample(candidate.person);
				const cost = score(error(trial.vector, keys)) + candidate.penalty;
				if (trial.valid && cost < best) {
					current = trial;
					best = cost;
				}
			}
		}
		const cost = (v: Vector) => score(error(v, axes));
		if (axes.length) {
			const correct = projector(current, axes, active.flatMap(controlsOf));
			const trial = sample(correct(current).person);
			if (trial.valid && cost(trial.vector) < cost(current.vector))
				current = trial;
			if (cost(reference.vector) < cost(current.vector)) current = reference;
		}
		const hairFit = card.hair
			? hair(current.p, make(current.p), card.hair)
			: undefined;
		const p = withBalance(
			settled(
				understood({
					...current.p,
					hair: hairFit?.hair ?? current.p.hair,
					mood,
				}),
			),
			card.balance,
		);
		const posed = evaluate(p);
		if (!posed.valid) throw new Error("Invalid portrait after expression");
		const final = evaluate({ ...p, mood: {} });
		if (!final.valid) throw new Error("Invalid neutral portrait");
		const neutralWidth = final.vector.mouthWidth;
		if (smiling) final.vector.mouthWidth = posed.vector.mouthWidth;
		const errors = axes.map((axis) => ({
			axis,
			...(smiling &&
				axis === "mouthWidth" && { basis: "smile", neutral: neutralWidth }),
			initial: reference.vector[axis],
			target: goal[axis],
			measured: final.vector[axis],
			steps: (final.vector[axis] - goal[axis]) / scales[axis],
		}));
		return {
			person: p,
			report: {
				searched,
				errors,
				hair: hairFit,
				before: cost(reference.vector),
				after: cost(final.vector),
			},
		};
	};
}
