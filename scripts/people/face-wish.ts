/**
 * How large each feature of a face would like to be and where it would like to stand, by who is asked for:
 * each looks at itself alone. ./face-rules.ts brings them together.
 */
import type { Person } from "./asked";
import { brows, type FaceDials, kinds } from "./choices";
import { curves, tallest } from "./eye-drawn";
import type { Measure, Sizes } from "./face-rules";

const clamp = (t: number) => Math.min(1, Math.max(0, t));
/** What one step of a dial adds to a measure. */
const dials: Partial<Record<Measure, FaceDials>> = {
	eyeAt: { eyeApart: 0.05 },
	eyeWide: { eyeWidth: 0.024, eyeSize: 0.04 },
	eyeTall: {
		eyeOpening: 0.02,
		eyeSize: 0.035,
		eyeUpper: 0.045,
		eyeLower: 0.035,
	},
	noseAt: { noseLength: 0.014, noseTipHeight: -0.02 },
	noseHalf: {
		noseWidth: 0.028,
		nostrils: 0.022,
		noseSize: 0.045,
		noseTip: 0.02,
	},
	mouthAt: { mouthUp: -0.05, upperLip: 0.012 },
	mouthHalf: { mouthWide: 0.075, mouthSize: 0.045 },
	chinAt: { chinLong: 0.07, jawLong: 0.05 },
};
const sum = (of: FaceDials | undefined, asked: FaceDials) =>
	Object.entries(of ?? {}).reduce(
		(all, [name, step]) =>
			all + step! * ((asked as Record<string, number>)[name] ?? 0),
		0,
	);

/** What the person's own head has of it: something of that is kept. */
export interface Own {
	eyeAt: number;
	/** Shares of the way from the eyes to the chin. */
	nose: number;
	mouth: number;
	chinAt: number;
	jawHalf: number;
}
export function wished(p: Person, own: Own): Sizes {
	const man = Math.max(0, p.sex);
	const woman = Math.max(0, -p.sex);
	/** From woman 0 to man 1. */
	const side = clamp((p.sex + 1) / 2);
	const old = clamp((p.age - 42) / 30);
	const big = Math.min(1.3, Math.max(-0.35, (p.body.weight ?? 0) / 1.8));
	const eye = curves[p.kinds.eyes] ?? curves.own!;
	const kindOf = (feature: "nose" | "mouth"): FaceDials =>
		kinds[feature].find(({ name }) => name === p.kinds[feature])?.dials ?? {};
	const kind = { ...kindOf("nose"), ...kindOf("mouth") };
	const like = p.likeness;
	const gain = 1 + 0.5 * like;
	const more = (of: Measure, kindToo = false) =>
		(sum(dials[of], p.face) + (kindToo ? sum(dials[of], kind) : 0)) * gain;

	const eyeWide =
		(0.58 - 0.03 * side - 0.045 * old - 0.06 * like) * (eye.wide ?? 1) +
		more("eyeWide");
	const eyeTall =
		eyeWide *
			(0.64 - 0.09 * side - 0.09 * old - 0.12 * like) *
			(tallest(eye) / tallest(curves.own!)) +
		more("eyeTall");
	const brow = brows.find(({ name }) => name === p.look.brow) ?? brows[0]!;
	const [[from], , [to]] = brow.line;
	const grey = clamp((p.age - 60) / 15);
	return {
		...(p.portrait && { portrait: true }),
		eyeAt:
			0.505 -
			0.015 * side -
			0.035 * old +
			0.6 * (own.eyeAt - 0.465) +
			more("eyeAt") * 0.4,
		eyeWide,
		eyeTall,
		browUp:
			eyeTall / 2 +
			0.15 -
			0.035 * side +
			0.03 * old * side +
			p.look.browUp / 80,
		browThick:
			(Math.max(...brow.thick) / 4.4) ** 0.35 *
			(0.088 + 0.022 * side - 0.028 * grey * (1 - side)) *
			Math.exp(p.look.browThick * 0.6),
		browIn: 0.24 - 0.03 * side + (from - 12.5) / 80 + p.look.browApart / 80,
		browOut: 0.785 - 0.01 * side + (to - 56.5) / 80 + p.look.browApart / 80,
		noseAt:
			own.chinAt * (0.435 + 0.012 * side + 0.7 * (own.nose - 0.49)) +
			more("noseAt"),
		noseHalf:
			0.15 + 0.045 * side + 0.025 * old + 0.02 * like + more("noseHalf", true),
		mouthAt:
			own.chinAt *
				(0.635 - 0.004 * man - 0.02 * big + 0.5 * (own.mouth - 0.645)) +
			more("mouthAt"),
		mouthHalf:
			0.34 +
			0.055 * side +
			0.02 * old +
			(p.portrait || p.look.smileWidth ? 0 : 0.02 * (p.mood.smile ?? 0)) -
			0.01 * woman +
			more("mouthHalf", true),
		chinAt: own.chinAt + more("chinAt"),
		jawHalf: own.jawHalf,
	};
}

/** What somebody set by hand holds its place, and the rest makes room for it. The outline is what it is. */
export function weightOf(p: Person): Partial<Sizes> {
	const out: Partial<Sizes> = {
		jawHalf: 1e6,
		chinAt: 12,
		eyeAt: 3,
		noseAt: 3,
		mouthAt: 3,
	};
	for (const [name, of] of Object.entries(dials)) {
		const much = Object.keys(of).reduce(
			(all, dial) =>
				all + Math.abs((p.face as Record<string, number>)[dial] ?? 0),
			0,
		);
		const to = name as Measure;
		out[to] = (out[to] ?? 1) * (1 + (8 + 12 * p.likeness) * Math.min(1, much));
	}
	return out;
}
