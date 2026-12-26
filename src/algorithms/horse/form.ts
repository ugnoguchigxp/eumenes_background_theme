/** The body of a horse, without its hair: which pieces it grows together from, and what is hollow in it. */
import type { Measures } from "./build";
import { type Body, loft, lump, type Section } from "./loft";
import type { Skeleton } from "./skeleton";

/** `paired`: of the left side, and as much on the right. */
export type Form = {
	bodies: { body: Body; paired: boolean }[];
	/** What is cut out of it. */
	cuts: Body[];
};

export function formOf(m: Measures, bones: Skeleton): Form {
	const { high: H, heavy, fat, crest, croup, dish, old, foal } = m;
	const { warp, stretch, head, spots } = bones;
	const broad =
		(1 + 0.27 * Math.max(0, heavy) + 0.17 * Math.min(0, heavy) + 0.12 * fat) *
		H;
	/** How thick the legs are: heavier horses have more bone. */
	const bone = (1 + 0.38 * Math.max(0, heavy) + 0.13 * Math.min(0, heavy)) * H;
	const muscle =
		(1 +
			0.32 * Math.max(0, heavy) +
			0.2 * Math.min(0, heavy) +
			0.05 * fat -
			0.2 * foal) *
		H;

	// The trunk, from behind to the breast: its top line, its middle, its underline, and half its width.
	const sag = 0.035 * old;
	const round = 0.018 * croup + 0.008 * fat;
	const belly = 0.022 * fat + 0.014 * old + 0.014 * heavy - 0.02 * foal;
	const trunk = (
		[
			[-0.505, 0.86, 0.765, 0.67, 0.07, "pelvis"],
			[-0.43, 0.94 + round, 0.785, 0.615, 0.125 + 0.018 * croup, "pelvis"],
			[-0.34, 0.968 + round, 0.79, 0.6, 0.152 + 0.022 * croup, "pelvis"],
			[
				-0.25,
				0.973 + round * 0.7,
				0.785,
				0.575,
				0.155 + 0.01 * croup,
				"pelvis",
			],
			[-0.15, 0.957 - sag * 0.4, 0.77, 0.553, 0.152, "loin"],
			[-0.05, 0.945 - sag, 0.75, 0.533 - belly * 0.7, 0.166, "loin"],
			[0.05, 0.945 - sag, 0.735, 0.517 - belly, 0.173, "ribs"],
			[0.14, 0.965 - sag * 0.5, 0.73, 0.505 - belly * 0.7, 0.165, "ribs"],
			[0.22, 0.99, 0.73, 0.5, 0.148, "chest"],
			[0.3, 0.995, 0.735, 0.51, 0.132, "chest"],
			[0.37, 0.93, 0.735, 0.528, 0.122, "chest"],
			[0.435, 0.845, 0.715, 0.585, 0.1, "chest"],
		] as const
	).map(([z, top, middle, under, wide, of]): Section => ({
		y: warp(middle) * H,
		z: z * stretch * H,
		wide: wide * broad,
		fore: (warp(top) - warp(middle)) * H,
		back: (warp(middle) - warp(under)) * H,
		square: 2.15,
		of,
	}));

	const thick =
		1 +
		0.15 * crest +
		0.17 * Math.max(0, heavy) +
		0.08 * Math.min(0, heavy) -
		0.12 * foal;
	const on = (name: keyof typeof spots) => spots[name];
	/** A place of the neck: between two joints, and further out to the crest or to the throat. */
	const neckAt = (
		from: keyof typeof spots,
		to: keyof typeof spots,
		t: number,
	) => {
		const [a, b] = [on(from), on(to)];
		return { y: a[1] + (b[1] - a[1]) * t, z: a[2] + (b[2] - a[2]) * t };
	};
	const arch = 0.012 * Math.max(0, crest);
	const neck: Section[] = [
		{
			y: warp(0.79) * H,
			z: 0.25 * stretch * H,
			wide: 0.112 * broad,
			fore: 0.18 * H,
			back: 0.19 * H,
			of: "chest",
		},
		{
			...neckAt("neck1", "neck2", 0),
			wide: 0.096 * broad,
			fore: 0.158 * H,
			back: 0.182 * H,
			of: ["chest", "neck1"],
		},
		{
			...neckAt("neck2", "neck3", 0),
			wide: 0.07 * thick * H,
			fore: (0.126 + arch) * thick * H,
			back: 0.142 * thick * H,
			of: ["neck1", "neck2"],
		},
		{
			...neckAt("neck3", "neck4", 0),
			wide: 0.058 * thick * H,
			fore: (0.105 + arch * 1.4) * thick * H,
			back: 0.108 * thick * H,
			of: ["neck2", "neck3"],
		},
		{
			...neckAt("neck4", "head", 0),
			wide: 0.051 * thick * H,
			fore: (0.086 + arch) * thick * H,
			back: 0.084 * thick * H,
			of: ["neck3", "neck4"],
		},
		{
			...neckAt("neck4", "head", 0.85),
			wide: 0.046 * H,
			fore: 0.058 * H,
			back: 0.066 * H,
			of: ["neck4", "head"],
		},
	];

	// The head: how far along it, its bridge and its jaw from that line, and half its width; parts of its length.
	const L = head.long;
	const flat = 1 - 0.35 * foal;
	const face = (
		[
			[0, 0.085, 0.135, 0.098],
			[0.12, 0.122, 0.2, 0.12],
			[0.24, 0.14, 0.262 * flat, 0.135],
			[0.36, 0.142 - 0.006 * dish, 0.272 * flat, 0.132],
			[0.48, 0.13 - 0.017 * dish, 0.215 * flat, 0.112],
			[0.6, 0.116 - 0.022 * dish, 0.16, 0.092],
			[0.72, 0.105 - 0.016 * dish, 0.127, 0.08],
			[0.83, 0.1 - 0.004 * dish, 0.115, 0.08],
			[0.92, 0.096, 0.115, 0.085],
			[0.985, 0.076, 0.1, 0.074],
		] as const
	).map(([s, fore, back, wide]): Section => ({
		y: head.at[1] + head.along[0] * s * L,
		z: head.at[2] + head.along[1] * s * L,
		wide: wide * L,
		fore: fore * L,
		back: back * L,
		square: 2.35,
		of: "head",
	}));
	/** A place on the head: aside, along it and out of it, all parts of its length. */
	const put = (x: number, s: number, v: number) =>
		[
			x * L,
			head.at[1] + (head.along[0] * s + head.out[0] * v) * L,
			head.at[2] + (head.along[1] * s + head.out[1] * v) * L,
		] as const;
	/** The turn that has something lie along the head: its long way is that of the head. */
	const lies = Math.atan2(head.along[0], head.along[1]);
	const bit = (
		at: readonly [number, number, number],
		[wide, high, long]: readonly [number, number, number],
		soft: number,
		turn = 0,
		of = "head",
	) =>
		lump(put(...at), [wide * L, high * L, long * L], {
			soft: soft * L,
			bone: of,
			turn: lies + turn,
		});

	const wide = 1 + 0.22 * heavy;
	/** Down a leg: how high, how far ahead, how far aside, and how thick aside, ahead and behind. */
	const leg = (
		rows: readonly (readonly [
			y: number,
			z: number,
			x: number,
			wide: number,
			fore: number,
			back: number,
			of: string | readonly [string, string],
			much?: number,
		])[],
	): Section[] =>
		rows.map(([y, z, x, w, f, b, of, much = 0]) => {
			const by = much ? muscle * much + bone * (1 - much) : bone;
			return {
				y: warp(y) * H,
				z: z * stretch * H,
				x: x * wide * H,
				wide: w * by,
				fore: f * by,
				back: b * by,
				of,
			};
		});
	const fore = leg([
		[0.67, 0.3, 0.1, 0.052, 0.1, 0.08, "humerus", 1],
		[0.6, 0.282, 0.107, 0.052, 0.085, 0.078, ["humerus", "forearm"], 1],
		[0.53, 0.28, 0.107, 0.048, 0.066, 0.06, "forearm", 1],
		[0.44, 0.286, 0.104, 0.0375, 0.044, 0.041, "forearm", 0.7],
		[0.355, 0.29, 0.101, 0.028, 0.03, 0.03, "forearm"],
		[0.318, 0.294, 0.1, 0.0325, 0.035, 0.034, ["forearm", "cannon"]],
		[0.275, 0.29, 0.1, 0.0255, 0.026, 0.031, "cannon"],
		[0.21, 0.288, 0.1, 0.0195, 0.0195, 0.0275, "cannon"],
		[0.16, 0.287, 0.1, 0.0205, 0.0205, 0.0285, "cannon"],
		[0.132, 0.288, 0.1, 0.0255, 0.026, 0.0345, ["cannon", "pastern"]],
		[0.097, 0.303, 0.1, 0.021, 0.0215, 0.0245, "pastern"],
		[0.066, 0.318, 0.1, 0.0275, 0.0275, 0.029, ["pastern", "hoof"]],
	]);
	const hind = leg([
		[0.76, -0.31, 0.088, 0.062, 0.12, 0.145, "femur", 1],
		[0.68, -0.26, 0.104, 0.06, 0.1, 0.125, "femur", 1],
		[0.61, -0.235, 0.11, 0.055, 0.075, 0.15, ["femur", "tibia"], 1],
		[0.54, -0.285, 0.108, 0.048, 0.056, 0.095, "tibia", 1],
		[0.475, -0.342, 0.104, 0.037, 0.041, 0.057, "tibia", 0.7],
		[0.425, -0.385, 0.102, 0.027, 0.031, 0.039, "tibia"],
		[0.388, -0.417, 0.1, 0.031, 0.036, 0.042, ["tibia", "shank"]],
		[0.335, -0.418, 0.1, 0.0265, 0.03, 0.036, "shank"],
		[0.25, -0.415, 0.1, 0.021, 0.0215, 0.0295, "shank"],
		[0.175, -0.412, 0.1, 0.0215, 0.0215, 0.0295, "shank"],
		[0.143, -0.41, 0.1, 0.0265, 0.027, 0.0355, ["shank", "ankle"]],
		[0.104, -0.394, 0.1, 0.022, 0.0225, 0.0255, "ankle"],
		[0.068, -0.379, 0.1, 0.028, 0.028, 0.03, ["ankle", "heel"]],
	]);
	const big = 1 + 0.16 * Math.max(0, heavy) - 0.08 * foal;
	const hoof = (z: number, out: number, of: string): Section[] =>
		(
			[
				[0.071, 0, 0.0285, 0.0285, 0.031],
				[0.057, 0.009, 0.0325, 0.034, 0.034],
				[0.03, 0.0235, 0.0375, 0.0405, 0.038],
				[0, 0.04, 0.0425, 0.046, 0.042],
				[-0.02, 0.05, 0.0445, 0.049, 0.043],
			] as const
		).map(([y, by, w, f, b]) => ({
			y: warp(y) * H,
			z: (z * stretch + by) * H,
			x: out * wide * H,
			wide: w * big * bone,
			fore: f * big * bone,
			back: b * big * bone,
			of,
		}));
	const HOOF = { soft: 0.006 * H, ends: [0.008 * H, 0.02 * H] } as const;
	const at = (x: number, y: number, z: number) =>
		[x * broad, warp(y) * H, z * stretch * H] as const;
	const swell = (
		place: readonly [number, number, number],
		size: readonly [number, number, number],
		of: string,
		turn = 0,
		soft = 0.05,
	) =>
		lump(
			at(...place),
			size.map((it) => it * muscle) as unknown as readonly [
				number,
				number,
				number,
			],
			{ soft: soft * H, bone: of, turn },
		);

	const soft = (by: number) => by * H;
	const both = (...all: Body[]) => all.map((body) => ({ body, paired: true }));
	const once = (...all: Body[]) => all.map((body) => ({ body, paired: false }));
	return {
		bodies: [
			...once(
				loft(trunk, { soft: soft(0.05), ends: [soft(0.05), soft(0.06)] }),
				loft(neck, { soft: soft(0.045), ends: [soft(0.06), soft(0.04)] }),
				loft(face, { soft: soft(0.022), ends: [0.1 * L, 0.055 * L] }),
				// (The root of the tail.)
				loft(
					[
						{
							...yz(at(0, 0.9, -0.44)),
							wide: 0.036 * H,
							fore: 0.036 * H,
							back: 0.036 * H,
							of: "pelvis",
						},
						{
							...yz(at(0, 0.885, -0.515)),
							wide: 0.027 * H,
							fore: 0.026 * H,
							back: 0.028 * H,
							of: "tail1",
						},
						{
							...yz(at(0, 0.82, -0.56)),
							wide: 0.02 * H,
							fore: 0.018 * H,
							back: 0.019 * H,
							of: "tail2",
						},
						{
							...yz(at(0, 0.74, -0.582)),
							wide: 0.013 * H,
							fore: 0.012 * H,
							back: 0.012 * H,
							of: "tail2",
						},
					],
					{ soft: soft(0.02), ends: [soft(0.03), soft(0.012)] },
				),
			),
			...both(
				// The shoulder blade with what lies on it, the point of the shoulder, and the breast.
				swell([0.088, 0.84, 0.275], [0.042, 0.115, 0.066], "scapula", 0.5),
				swell([0.108, 0.7, 0.345], [0.042, 0.072, 0.086], "humerus", 0.65),
				swell([0.092, 0.69, 0.415], [0.045, 0.055, 0.045], "humerus", 0, 0.06),
				swell([0.05, 0.665, 0.4], [0.05, 0.075, 0.055], "chest", 0, 0.05),
				// The haunch, the back of the thigh, and the stifle.
				swell(
					[0.072, 0.9, -0.3],
					[0.075, 0.075 + 0.012 * croup, 0.115],
					"pelvis",
				),
				swell(
					[0.09, 0.755, -0.405],
					[0.055 + 0.01 * croup, 0.15, 0.08 + 0.012 * croup],
					"femur",
					0.1,
					0.075,
				),
				swell([0.112, 0.625, -0.2], [0.04, 0.05, 0.045], "tibia", 0, 0.035),
				loft(fore, { soft: soft(0.045), ends: [soft(0.05), soft(0.02)] }),
				loft(hind, { soft: soft(0.045), ends: [soft(0.08), soft(0.02)] }),
				loft(hoof(0.315, 0.1, "hoof"), HOOF),
				loft(hoof(-0.382, 0.1, "heel"), HOOF),
				// The point of the hock.
				lump(
					[0.1 * wide * H, warp(0.415) * H, -0.458 * stretch * H],
					[0.017 * bone, 0.03 * bone, 0.019 * bone],
					{ soft: soft(0.022), bone: "shank" },
				),
				// The cheek, the ridge down from the eye, the bow over it, and what is round the nostril and of the lower lip.
				bit([0.084, 0.27, -0.09], [0.05, 0.135 * flat, 0.15], 0.06),
				bit([0.082, 0.5, 0.0], [0.026, 0.03, 0.16], 0.07),
				bit([0.092, 0.29, 0.085], [0.045, 0.04, 0.09], 0.05, 0.1),
				bit([0.055, 0.9, 0.03], [0.042, 0.056, 0.07], 0.05, 0.4),
				bit([0.02, 0.88, -0.088], [0.05, 0.036, 0.075], 0.04, 0.1, "jaw"),
			),
		],
		cuts: [
			// The hollow that the eye lies in, the nostril, the mouth, the groove under the jaw, and the hollow over the eye.
			bit([0.166, 0.315, 0.05], [0.038, 0.06, 0.078], 0.03, 0.05),
			bit([0.098, 0.925, 0.045], [0.027, 0.022, 0.036], 0.022, 0.8),
			bit([0.09, 0.9, -0.056], [0.034, 0.009, 0.075], 0.02, 0.1),
			bit([0, 0.35, -0.3], [0.035, 0.07, 0.17], 0.05),
			bit([0.105, 0.19, 0.1], [0.018, 0.016 + 0.014 * old, 0.03], 0.06),
			// Between the breasts.
			lump(
				[0, warp(0.66) * H, 0.5 * stretch * H],
				[0.012 * H, 0.07 * H, 0.03 * H],
				{
					soft: soft(0.03),
					bone: "chest",
				},
			),
		],
	};
	function yz([, y, z]: readonly [number, number, number]) {
		return { y, z };
	}
}
