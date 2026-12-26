/** Which numbers of the model make the person who is asked for. */
import { beaming, lidsDrawn, ofLids } from "./eye-drawn";
import { dice, type Person } from "./asked";
import { type FaceDials, type Feature, kinds, type Origin } from "./choices";
import type { Model, Row } from "./model";
import { shapings } from "./sculpt";

/**
 * The likeliest numbers whose measures change by what is asked: those stay near their values that were
 * not, and whatever has no name moves as little as it can.
 */
function towards(
	now: Float32Array,
	rows: Row[],
	asked: Partial<Record<string, number>>,
	loose: number,
) {
	const n = rows.length;
	if (!rows.some(({ name }) => asked[name])) return now;
	const system = new Float64Array(n * (n + 1));
	rows.forEach((a, i) => {
		rows.forEach((b, k) => {
			let s = 0;
			for (let c = 0; c < a.by.length; c++) s += a.by[c]! * b.by[c]!;
			system[i * (n + 1) + k] = s;
		});
		// The more is asked of it, the firmer it holds: a dial just touched does not jump.
		const firm = Math.min(1, Math.abs(asked[a.name] ?? 0));
		system[i * (n + 1) + i]! += loose + (0.004 - loose) * firm;
		system[i * (n + 1) + n] = asked[a.name] ?? 0;
	});
	for (let i = 0; i < n; i++)
		for (let r = 0; r < n; r++) {
			if (r === i) continue;
			const f = system[r * (n + 1) + i]! / system[i * (n + 1) + i]!;
			if (f)
				for (let c = i; c <= n; c++)
					system[r * (n + 1) + c]! -= f * system[i * (n + 1) + c]!;
		}
	const out = now.slice();
	rows.forEach(({ by }, i) => {
		const much = system[i * (n + 1) + n]! / system[i * (n + 1) + i]!;
		for (let c = 0; c < by.length; c++) out[c]! += by[c]! * much;
	});
	return out;
}

/** How the bodies of the sexes differ, in spreads each way from the middle (roughly, after body surveys). */
const sexes: Record<string, number> = {
	height: 0.68,
	shoulderWidth: 0.95,
	chestDepth: 0.25,
	bust: -0.95,
	waistWidth: 0.35,
	belly: 0.12,
	hipWidth: -0.25,
	thigh: -0.12,
	calf: 0.15,
	armThickness: 0.5,
	neckThickness: 0.85,
	legLength: 0.55,
	armLength: 0.65,
};
const weightScale: Record<string, number> = {
	belly: 0.6,
	waistWidth: 1.35,
	shoulderWidth: 0.22,
	chestDepth: 0.6,
	hipWidth: 1.2,
	thigh: 1.05,
	calf: 0.6,
	armThickness: 0.75,
	neckThickness: 0.5,
	bust: 0.25,
};
const petiteScale: Record<string, number> = {
	hipWidth: 0.72,
	waistWidth: 0.6,
	belly: 0.46,
	chestDepth: 0.42,
	thigh: 0.58,
	calf: 0.42,
	armThickness: 0.38,
	shoulderWidth: 0.3,
	bust: 0.18,
};
const tallScale: Record<string, number> = {
	hipWidth: 0.32,
	waistWidth: 0.28,
	chestDepth: 0.22,
	thigh: 0.28,
	calf: 0.2,
	shoulderWidth: 0.18,
};

/** How far kind, sex and drawing together go; what is asked for by hand goes further. */
const sane: Record<string, [number, number]> = {
	jawWide: [-1.35, 0.75],
	chinWide: [-0.7, 0.8],
	cheekboneOut: [-1, 0.8],
	chinLong: [-1, 0.9],
	mouthOut: [-0.5, 0.55],
	chinOut: [-0.5, 0.7],
	noseTipOut: [-0.5, 0.8],
	noseRoot: [-0.75, 0.95],
	noseSize: [-1.65, 1.4],
	browOut: [-0.7, 1.0],
	eyeOut: [-0.8, 0.35],
	lipUpperFull: [-1.6, 1.4],
	lipLowerFull: [-1.6, 1.5],
};

/** The face's numbers, and the steps of the shapings that come on top. */
export function faceOf(model: Model, p: Person) {
	const d = dice(p.seed * 7 + 3);
	const { looks, drawn, likeness } = p;
	const anime = 1 - 0.75 * likeness;
	/** Eyes that laugh a little stay open in a drawing; who laughs heartily shuts them. */
	const { laugh = 0, browsUp = 0 } = p.mood;
	const merry = beaming(p);
	const variety = p.variety * (1 - 0.45 * looks);
	const man = Math.max(0, p.sex);
	const woman = Math.max(0, -p.sex);
	const total = Object.values(p.origin).reduce((a, b) => a + (b ?? 0), 0) || 1;
	let now: Float32Array = new Float32Array(100);
	model.origins.names.forEach((name, o) => {
		const w = (p.origin[name as Origin] ?? 0) / total;
		if (!w) return;
		for (let i = 0; i < 100; i++) {
			const f = model.origins.female[o * 100 + i]!;
			const m = model.origins.male[o * 100 + i]!;
			// The two are drawn apart somewhat: middling faces are more alike than people are.
			now[i]! += w * ((f + m) / 2 + (m - f) * 1.05 * p.sex);
		}
	});
	const own = Float32Array.from({ length: 100 }, () =>
		Math.min(2, Math.max(-2, d.bell())),
	);
	for (let i = 0; i < 100; i++)
		for (let k = 0; k <= i; k++)
			now[i]! += model.within[i * 100 + k]! * own[k]! * variety * 0.92;
	const old = Math.max(0, (p.age - 30) / 50);
	const mature = Math.min(1, old) * p.look.relief;
	/** Old eyes are drawn smaller. */
	const young = 1 - 0.2 * Math.min(1, old);
	/** And those of grown men are lower. */
	const grown = Math.min(1, Math.max(0, (p.age - 22) / 10));
	const low = 1 - 0.28 * man * grown;
	const dials: Record<string, number> = {
		earLength: old * 1.2,
		noseLength: old * 0.6,
		upperLip: -old * 0.9,
		lowerLip: -old * 0.5,
		earSpread: -0.5 * (1 - drawn),
	};
	const steps: Record<string, number> = {
		// How wide a drawn face is all the way down is set in ./contour.ts.
		jawWide: man * 0.5 - woman * 0.5,
		jawCorner: man * (0.2 + 0.4 * looks) - woman * 0.2,
		// The high forehead is a young one's: men's faces and old ones sit higher on the head.
		faceLow: (1.3 - 0.3 * man - 0.5 * Math.min(1, old)) * drawn * anime,
		jawLong: -0.2 * looks,
		chinWide: man * 0.5 - woman * 0.15,
		chinOut: man * 0.3 * looks,
		cheekboneFront: 0.3 * looks + 0.26 * mature,
		cheekFull: -p.sex * 0.1,
		browOut: man * 0.5 - woman * 0.5 + 0.32 * mature,
		foreheadRound: -p.sex * 0.15,
		eyeSize:
			woman * 0.36 +
			man * (1 - 0.95 * grown) * drawn * anime * young +
			0.35 * looks +
			drawn * anime * (2.1 - 0.5 * man * grown) * young,
		eyeUp: -0.35 * drawn * anime,
		eyeApart: 1.1 * drawn * anime,
		eyeUpper:
			drawn *
				anime *
				(1.95 + 0.4 * woman + 0.5 * laugh - 1.1 * browsUp) *
				(0.4 + 0.6 * young) *
				low *
				(1 - merry) -
			2 * merry,
		eyeLower:
			drawn * anime * (0.95 + 0.9 * laugh) * young * (1 - merry) - 5 * merry,
		// The upper lid is a round arch out to its end, and that a little higher than the inner one.
		eyeHood: -0.85 * drawn * anime * young * (1 - merry),
		eyeOuterLift: 0.35 * drawn * anime * young * (1 - merry),
		noseSize: man * 0.25 - woman * 0.4 - 0.2 * looks - drawn * 0.85 * anime,
		nostrils: -drawn * 0.5 * anime,
		mouthSize: p.sex * 0.08 - drawn * (0.3 + 0.25 * woman) * anime,
		lipUpperFull: woman * 0.25 - man * 0.12 - drawn * 0.45 * anime,
		lipLowerFull: woman * 0.2 - man * 0.1 - drawn * 0.35 * anime,
		sag: old * 0.85 * (1 - 0.6 * looks) + 0.64 * mature * mature,
		mouthCorner: 0.22 + 0.4 * drawn * anime,
		// Drawn ears are large and stand off a little: they show beside most hair.
		earSize: 0.3 * drawn * anime,
		earOut: 0.4 * drawn * anime,
		uneven: d.bell() * 0.5 * Math.min(1, p.variety) * (1 - 0.6 * looks),
	};
	const add = (more: FaceDials) => {
		for (const [name, much] of Object.entries(more)) {
			const to = name in shapings ? steps : dials;
			to[name] = (to[name] ?? 0) + (much ?? 0);
		}
	};
	for (const feature of Object.keys(kinds) as Feature[]) {
		const kind = kinds[feature].find(({ name }) => name === p.kinds[feature]);
		if (!kind) throw new Error(`no ${feature} called ${p.kinds[feature]}`);
		// On a drawn face these are plain to see only when they go a good way.
		const much = /^(nose|mouth|contour)$/.test(feature) ? 1.4 : 1;
		add(
			Object.fromEntries(
				Object.entries(kind.dials).map(([name, n]) => [name, (n ?? 0) * much]),
			),
		);
	}
	// A pointed kind of face on somebody whose own is so already would be a caricature.
	const wide = 1 + 0.35 * likeness;
	for (const [name, [least, most]] of Object.entries(sane))
		steps[name] = Math.min(
			most * wide,
			Math.max(least * wide, steps[name] ?? 0),
		);
	// Who laughs has the corners up already.
	steps.mouthCorner! *= 1 - Math.min(1, laugh * 1.4);
	add(p.face);
	// Beyond this the skin round the eye would stand off the skull.
	steps.eyeSize = Math.min(steps.eyeSize ?? 0, 3.1 + 1.1 * man * (1 - grown));
	// On a drawn face the lids' edges go to curves of their own: ./eye-drawn.ts.
	for (const name of ofLids)
		steps[name] = (steps[name] ?? 0) * (1 - lidsDrawn(drawn));
	now = towards(now, model.measures.face, dials, 0.12);
	return { now, steps };
}
export function bodyOf(model: Model, p: Person) {
	const d = dice((p.bodySeed ?? p.seed) * 11 + 5);
	const ways = model.body.count;
	const now = new Float32Array(ways);
	for (let i = 0; i < ways; i++) now[i] = d.bell() * p.variety * 0.62;
	const old = Math.max(0, (p.age - 30) / 50);
	const dials: Record<string, number> = {
		// A drawn neck is long: the rest is that much shorter.
		height: -old * 0.25 - 0.2 * p.drawn,
		// As its shoulders slope, its hands would hang low.
		armLength: -0.6 * p.drawn,
		belly: old * 0.7,
	};
	for (const [name, much] of Object.entries(sexes))
		dials[name] = (dials[name] ?? 0) + much * p.sex;
	const power = Math.min(1.2, Math.max(0, p.body.muscle ?? 0));
	// A drawn neck is slender, a woman's more so, and so are arms, as clothes come on top of them; but not
	// those of the strong, and who is thin already gets no thinner.
	const thin = Math.min(1, Math.max(0, -(p.body.weight ?? 0) / 3));
	const slender = p.drawn * Math.max(0, 1 - power) * (1 - thin);
	/** The arms of the round and the old are as they are. */
	const spare =
		slender *
		Math.min(1, Math.max(0, (68 - p.age) / 10)) *
		Math.min(1, Math.max(0, 1 - (p.body.weight ?? 0) / 0.8));
	// The neck of the old is not slender, and the heavy have a thick one.
	dials.neckThickness! +=
		0.35 * power +
		0.9 * Math.min(1, Math.max(0, (p.body.weight ?? 0) / 2.4)) -
		slender *
			(1 + 0.1 * p.sex) *
			(1 - 0.7 * Math.min(1, Math.max(0, (p.age - 55) / 15)));
	// Drawn shoulders are square and broad, a man's more so.
	dials.shoulderWidth! += 0.85 * power + p.drawn * (0.75 + 0.35 * p.sex);
	dials.armThickness! += 0.8 * power - spare * 0.35;
	dials.chestDepth! += 0.6 * power;
	dials.thigh! += 0.4 * power;
	// The strong are drawn as a wedge: broad above, narrow at the waist and the hips.
	dials.waistWidth! -= 0.45 * power;
	dials.hipWidth! -= 0.6 * power;
	// Heavy or light, on the whole: more to the sides than ahead, as drawn people are.
	const reqH = p.body.height ?? 0;
	// Short frames scale down in overall build rather than compressing an average-width torso vertically.
	const petite = Math.max(-2.5, Math.min(0, reqH + Math.min(0, p.sex) * 0.35));
	const extra = d.bell() * 0.55 * p.variety;
	const heavy =
		(extra > 0 ? extra * Math.max(0.4, 1 + 0.2 * petite) : extra) +
		(p.body.weight ?? 0);
	for (const [name, much] of Object.entries(weightScale))
		// Who is thin is so all over, and not at the waist most of all.
		dials[name] =
			(dials[name] ?? 0) + Math.min(much, heavy < 0 ? 0.35 : much) * heavy;
	// Share the height change with the legs so the torso does not take it all.
	// The height dial already scales the arms, and their own length is set separately.
	const limbH = Math.max(-2.5, Math.min(0, reqH));
	dials.legLength = (dials.legLength ?? 0) + limbH * 0.7;
	if (petite < 0)
		for (const [name, much] of Object.entries(petiteScale))
			dials[name] = (dials[name] ?? 0) + much * petite;
	const tall = Math.min(2, Math.max(0, reqH));
	if (tall > 0)
		for (const [name, much] of Object.entries(tallScale))
			dials[name] = (dials[name] ?? 0) + much * tall;
	for (const { name } of model.measures.body)
		dials[name] = (dials[name] ?? 0) + (p.body[name] ?? 0);
	return towards(now, model.measures.body, dials, 0.25);
}
