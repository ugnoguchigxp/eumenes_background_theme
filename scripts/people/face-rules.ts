/**
 * What a face may measure. What a person is asked to be gives wishes only; here they are brought together so
 * that no feature stands in another's way, each giving way by as little as it can.
 */

/** Half the face's width at the eyes is 1; heights are counted from the eyes: up for the brow, else down. */
export const measures = [
	/** The middle of an eye, its width, and how far it is open when the face is at rest. */
	"eyeAt",
	"eyeWide",
	"eyeTall",
	/** The brow: its middle's height, how thick it is, where it begins and ends. */
	"browUp",
	"browThick",
	"browIn",
	"browOut",
	/** The nose's lower end, and from its middle to the end of a wing. */
	"noseAt",
	"noseHalf",
	"mouthAt",
	"mouthHalf",
	"chinAt",
	/** From the middle to the face's edge beside the mouth. */
	"jawHalf",
] as const;
export type Measure = (typeof measures)[number];
export type Sizes = Record<Measure, number> & { portrait?: true };

export interface Rule {
	name: string;
	/** These, each so many times, are together at least `least`. */
	of: Partial<Sizes>;
	least: number;
}
const within = (of: Measure, least: number, most: number): Rule[] => [
	{ name: `${of} is not under ${least}`, of: { [of]: 1 }, least },
	{ name: `${of} is not over ${most}`, of: { [of]: -1 }, least: -most },
];
const rule = (name: string, of: Rule["of"], least = 0): Rule => ({
	name,
	of,
	least,
});

const bounds = (portrait: boolean): Rule[] => [
	...within("eyeAt", portrait ? 0.37 : 0.42, 0.64),
	...within("eyeWide", 0.3, 0.7),
	...within("eyeTall", 0.13, 0.54),
	...within("browThick", 0.035, 0.21),
	...within("browIn", 0.1, 0.34),
	// Farther out the head turns away, and the end of a brow would be drawn out over the temple.
	...within("browOut", 0.5, 0.84),
	...within("noseAt", 0.42, 0.78),
	...within("noseHalf", 0.07, 0.31),
	...within("mouthHalf", 0.27, 0.56),
	...within("chinAt", 1.3, 1.85),
	rule("between the eyes there is room for most of a third", {
		eyeAt: 1,
		eyeWide: -0.8,
	}),
	rule("an eye ends before the face does", { eyeAt: -1, eyeWide: -0.5 }, -0.9),
	rule("an eye is no higher than wide", { eyeWide: 1, eyeTall: -1 }),
	rule("an eye is no slit", { eyeTall: 1, eyeWide: -0.36 }),
	rule(
		"skin is seen between the brow and the lid",
		{ browUp: 1, browThick: -0.5, eyeTall: -0.5 },
		0.035,
	),
	rule("the brow stays on the brow", { browUp: -1, eyeTall: 0.35 }, -0.42),
	rule("a brow is less than its eye", { eyeTall: 0.9, browThick: -1 }),
	rule(
		"a brow begins before its eye",
		{ eyeAt: 1, browIn: -1 },
		portrait ? 0.16 : 0.2,
	),
	rule("a brow ends past the middle of its eye", { browOut: 1, eyeAt: -1 }),
	rule("a brow is wider than high", { browOut: 1, browIn: -1 }, 0.2),
	rule("the nose ends under the eyes", { noseAt: 1, eyeTall: -0.5 }, 0.22),
	// At eye level only the root has to fit. Reserve two fifths of the alar
	// width for it, plus a strip of skin to either inner corner.
	portrait
		? rule(
				"the bridge clears the inner corners",
				{ eyeAt: 1, eyeWide: -0.5, noseHalf: -0.4 },
				0.025,
			)
		: rule("the nose stays between the eyes", { eyeAt: 0.6, noseHalf: -1 }),
	rule("the mouth is wider than the nose", { mouthHalf: 1, noseHalf: -1.2 }),
	portrait
		? rule(
				"at rest the mouth ends within the iris",
				{ eyeAt: 1, mouthHalf: -1 },
				-0.06,
			)
		: rule("the mouth ends under the pupils", { eyeAt: 1.02, mouthHalf: -1 }),
	rule("beside the mouth there are cheeks", { jawHalf: 0.72, mouthHalf: -1 }),
	rule("there is a lip over the mouth", { mouthAt: 1, noseAt: -1 }, 0.23),
	rule("there is a chin under the mouth", { chinAt: 1, mouthAt: -1 }, 0.42),
];
export const rules = bounds(false);
const portraitRules = bounds(true);
const rulesFor = (sizes: Sizes) => (sizes.portrait ? portraitRules : rules);

/** Under this a rule is held to be kept: a hundredth of a millimetre. */
const enough = 1e-4;
const under = ({ of, least }: Rule, sizes: Sizes) => {
	let sum = -least;
	for (const name in of) sum += of[name as Measure]! * sizes[name as Measure];
	return -sum;
};
/** The names of the rules that a face breaks. */
export const broken = (sizes: Sizes) =>
	rulesFor(sizes)
		.filter((it) => under(it, sizes) > enough)
		.map(({ name }) => name);

/**
 * The sizes nearest to those wished for that break no rule. What weighs more moves less. As it is the nearest,
 * a wish that changes a little changes the face a little, and none that keeps the rules is touched.
 * (Dykstra's way: each rule in turn takes back what it did the last time and does it anew.)
 */
export function agreed(wish: Sizes, weight: Partial<Sizes> = {}): Sizes {
	const rules = rulesFor(wish);
	const now = { ...wish };
	const light = (name: Measure) => 1 / (weight[name] ?? 1);
	const heavy = rules.map(({ of }) =>
		measures.reduce((sum, name) => sum + (of[name] ?? 0) ** 2 * light(name), 0),
	);
	const did = rules.map(() => 0);
	const push = ({ of }: Rule, much: number) => {
		for (const name in of)
			now[name as Measure] +=
				of[name as Measure]! * light(name as Measure) * much;
	};
	for (let pass = 0; pass < 4000; pass++) {
		let moved = 0;
		rules.forEach((it, i) => {
			const was = did[i]!;
			push(it, -was);
			const much = Math.max(0, under(it, now) / heavy[i]!);
			push(it, much);
			did[i] = much;
			moved = Math.max(moved, Math.abs(much - was));
		});
		if (moved < 1e-7) break;
	}
	return now;
}
