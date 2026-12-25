/**
 * The folds of cloth, laid out by hand as a painter of flat colours does: leaves of shade that come in
 * thin, swell and go out in a point, from where the cloth is held to where it hangs, and fine lines
 * of the brush between them.
 */
import type { BottomCut, Kind, TopCut } from "./wear-kind";
import type { Pen, Spot } from "./wear-paint";
import { lightness, shade } from "./wear-paint";

/** The places a stroke runs through, and half its breadth at each, in metres. */
interface Stroke {
	way: Spot[];
	wide: number[];
	/** On one side of the body only: 1 its left, -1 its right. */
	one?: 1 | -1;
}
/** `spots` as [across, up, half its breadth]. */
const leaf = (...spots: [number, number, number][]): Stroke => ({
	way: spots.map(([c, v]) => [c, v]),
	wide: spots.map(([, , w]) => w),
});
/** A fine line: broadest in its middle. */
const hair = (...way: Spot[]): Stroke => ({
	way,
	wide: way.map((_, i) =>
		i === 0 ? 0.0007 : i === way.length - 1 ? 0 : 0.0019,
	),
});
const only = (one: 1 | -1, it: Stroke): Stroke => ({ ...it, one });

interface Fall {
	leaves: Stroke[];
	hairs: Stroke[];
}

/**
 * Of a leg: across from its front, minus toward the other leg; heights as on trousers that end .05
 * above the floor.
 */
const legs = {
	/** Skin-tight: only where the leg bends. */
	close: {
		leaves: [
			leaf([-0.14, 0.79, 0.006], [-0.105, 0.69, 0.013], [-0.1, 0.56, 0]),
			leaf([-0.12, 0.8, 0], [-0.055, 0.768, 0.008], [0.015, 0.765, 0]),
			leaf([-0.137, 0.5, 0.01], [-0.08, 0.465, 0.01], [-0.01, 0.472, 0]),
			leaf([0.137, 0.455, 0.009], [0.09, 0.432, 0.009], [0.03, 0.442, 0]),
			leaf([0.135, 0.3, 0.003], [0.11, 0.24, 0.01], [0.1, 0.17, 0]),
			leaf([-0.137, 0.16, 0.011], [-0.08, 0.122, 0.011], [0.0, 0.117, 0]),
			leaf([0.137, 0.115, 0.01], [0.08, 0.09, 0.008], [0.02, 0.088, 0]),
		],
		hairs: [
			hair([-0.1, 0.735], [-0.045, 0.715], [0.01, 0.718]),
			hair([0.115, 0.72], [0.085, 0.65], [0.08, 0.58]),
			hair([-0.11, 0.432], [-0.06, 0.417], [-0.01, 0.425]),
			hair([0.1, 0.495], [0.06, 0.487], [0.02, 0.492]),
			hair([0.09, 0.14], [0.04, 0.13], [-0.01, 0.135]),
		],
	},
	/** Ending above the knee. */
	short: {
		leaves: [
			leaf([-0.128, 0.805, 0], [-0.05, 0.775, 0.009], [0.03, 0.775, 0]),
			leaf([-0.125, 0.785, 0], [-0.055, 0.71, 0.017], [0.005, 0.62, 0]),
			leaf([-0.14, 0.68, 0.008], [-0.105, 0.6, 0.016], [-0.075, 0.5, 0.008]),
			leaf([0.137, 0.765, 0.004], [0.095, 0.68, 0.016], [0.075, 0.57, 0]),
		],
		hairs: [
			hair([0.055, 0.79], [0.038, 0.72], [0.04, 0.65]),
			hair([-0.09, 0.745], [-0.035, 0.725], [0.02, 0.722]),
			hair([-0.02, 0.6], [-0.015, 0.56], [-0.025, 0.51]),
		],
	},
} satisfies Record<string, Fall>;

/** How much hangs in a leg: how deep its shades come in, and how many lie over the shin. */
const hung = {
	/** Pressed or close. */
	straight: { deep: 0.72, rolls: 1, often: 0.7 },
	/** Wide and soft. */
	loose: { deep: 1, rolls: 2, often: 0.9 },
	/** Heavy work trousers, that lie in rolls from the knee on. */
	heaped: { deep: 1.12, rolls: 3, often: 1 },
	/** Wide to the hem: it falls in broad flutes. */
	fluted: { deep: 1, rolls: 0, often: 1 },
};
/** A flat shade with sharp points: its sides are bent a little, and its corners are not. */
function flame(
	pen: Pen,
	corners: Spot[],
	colour: string,
	place: (s: Spot) => Spot,
) {
	const spots = corners.flatMap(([c, v], i): Spot[] => {
		const [d, w] = corners[(i + 1) % corners.length]!;
		const most = 0.009 / (Math.hypot(d - c, w - v) || 1);
		const bow = Math.min(0.07, most) * (i % 2 ? 1 : -1);
		return [0, 0.25, 0.5, 0.75].map((t) => {
			const off = bow * 4 * t * (1 - t);
			return place([
				c + (d - c) * t - (w - v) * off,
				v + (w - v) * t + (d - c) * off,
			]);
		});
	});
	pen.area(spots, colour);
}
/**
 * The shades of one leg, thrown anew for each: a long one down its inner side, short ones out of the
 * fork, and below the knee one from either side in turn. All of them start at the leg's edge.
 */
function shades(
	pen: Pen,
	{ deep, rolls, often }: (typeof hung)[keyof typeof hung],
	colour: string,
	place: (spot: Spot) => Spot,
	seed: number,
	/** The leg whose inner side lies in the shade; the other one has little more than its line. */
	dark: boolean,
) {
	const ink = shade(colour, -0.55);
	const size = deep * (1 - 0.25 * Math.min(1, lightness(colour) / 0.7));
	let thrown = 0;
	const some = (low = 0, high = 1) =>
		low + (high - low) * pen.roll(seed * 71 + thrown++, 5);
	const line = (...way: Spot[]) => {
		const { way: spots, wide } = hair(...way);
		pen.brush(spots.map(place), wide, ink);
	};
	const edge = 0.17;
	if (!rolls) {
		// Beside the other leg, and two or three more: a point above, broad at the hem.
		const inner = some(0.03, 0.06) * size;
		flame(
			pen,
			[
				[-edge, 0.72],
				[-0.15, 0.7],
				[-0.14 + inner * 0.7, 0.4],
				[-0.14 + inner, 0],
				[-edge, 0],
			],
			colour,
			place,
		);
		const many = some() < 0.5 ? 2 : 3;
		for (let k = 0; k < many; k++) {
			const at = -0.055 + ((k + some(0.1, 0.8)) * 0.19) / many;
			const [top, half] = [some(0.42, 0.76), some(0.011, 0.024) * size];
			const lean = some(-0.012, 0.012);
			flame(
				pen,
				[
					[at + lean, top],
					[at + half * 0.7, top * 0.45],
					[at + half, 0],
					[at - half, 0],
					[at - half * 0.4, top * 0.4],
				],
				colour,
				place,
			);
			line(
				[at + lean, top + 0.03],
				[at + half * 0.4, top * 0.66],
				[at + half * 0.8, top * 0.3],
			);
		}
		const own = some(-0.03, 0.09);
		line([own, 0.78], [own + 0.004, 0.68], [own + 0.01, some(0.5, 0.6)]);
		return;
	}
	const [end, wide] = [
		some(0.43, 0.57),
		some(0.05, 0.078) * size * (dark ? 1 : 0.42),
	];
	const second = some(0.05, 0.11);
	flame(
		pen,
		[
			[-edge, 0.803],
			[-0.139, 0.803],
			[-0.14 + wide * 0.5, (0.8 + end) / 2 + 0.04],
			[-0.14 + wide, end],
			[-0.14 + wide * 0.55, end + 0.045],
			[-0.14 + wide * 0.5, end - second],
			[-0.14 + wide * 0.12, end - 0.02],
			[-edge, end - 0.08],
		],
		colour,
		place,
	);
	line(
		[-0.14 + wide, end + 0.02],
		[-0.14 + wide * 1.05, end - 0.03],
		[-0.14 + wide * 0.9, end - 0.09],
	);
	// Out of the fork, one or two and never the same on both legs.
	const flat = some() < (dark ? 0.2 : 0.75);
	if (flat) {
		const [to, up] = [some(-0.05, 0.02), some(0.755, 0.79)];
		flame(
			pen,
			[
				[-edge, 0.8],
				[-0.092, 0.792],
				[to, up],
				[-0.08, 0.784],
				[-edge, 0.784],
			],
			colour,
			place,
		);
	}
	if (some() < (flat || dark ? 0.3 : 1)) {
		const [to, up] = [some(-0.06, 0), some(0.63, 0.69)];
		flame(
			pen,
			[
				[-edge, 0.79],
				[-0.092, 0.735],
				[to, up],
				[-0.1, 0.712],
				[-edge, 0.75],
			],
			colour,
			place,
		);
	} else line([-0.12, 0.77], [-0.06, 0.735], [-0.01, 0.725]);
	// From the knee down, out of one edge and then out of the other.
	let side = some() < 0.5 ? 1 : -1;
	let at = some(0.43, 0.5);
	for (let k = 0; k <= rolls; k++) {
		const small = 1 - 0.16 * k;
		const reach = some(0.09, 0.165) * size * small;
		const long = some(0.1, 0.15) * small;
		const fork = some(0.35, 0.65);
		const by = (across: number, down: number): Spot => [
			side * (0.14 - across),
			at - down,
		];
		if (some() < often) {
			flame(
				pen,
				[
					by(-0.03, -0.045 * small),
					by(reach * 0.42, long * 0.22),
					by(reach, long),
					by(reach * 0.5, long * 0.72),
					by(reach * fork, long * 1.22),
					by(-0.03, long * 0.75),
				],
				colour,
				place,
			);
			line(
				by(reach * 0.3, -0.02),
				by(reach * 0.75, long * 0.4),
				by(reach * 1.12, long * 0.8),
			);
		} else line(by(0, 0), by(0.05, 0.03), by(0.11, 0.035));
		side = -side;
		at -= some(0.075, 0.12) * (rolls > 2 ? 0.85 : 1);
		if (at < 0.16) break;
	}
	// It breaks over the shoe.
	const [from, low] = [some() < 0.5 ? 1 : -1, some(0.1, 0.125)];
	flame(
		pen,
		[
			[from * edge, low + 0.05],
			[from * 0.07, low + 0.006],
			[-from * some(-0.02, 0.06), low - 0.004],
			[from * 0.06, low - 0.016],
			[from * edge, low + 0.012],
		],
		colour,
		place,
	);
	// Long lines of the cloth itself, down the thigh and beside the shin.
	const across = some(0.02, 0.1);
	line(
		[across, 0.79],
		[across - 0.01, 0.7],
		[across - 0.004, some(0.56, 0.64)],
	);
	if (some() < 0.6)
		line([0.12, some(0.55, 0.62)], [0.108, 0.5], [0.112, some(0.36, 0.44)]);
	line([-from * 0.1, 0.13], [-from * 0.04, 0.112], [from * 0.03, 0.115]);
}

/** Over the hips, one side of the front: from the fork and from the pocket. */
const hips: Fall = {
	leaves: [
		leaf([0.004, 0.832, 0], [0.05, 0.85, 0.008], [0.115, 0.888, 0]),
		leaf([0.008, 0.87, 0], [0.055, 0.893, 0.007], [0.105, 0.928, 0]),
	],
	hairs: [
		hair([0.02, 0.874], [0.055, 0.882], [0.09, 0.9]),
		hair([0.19, 0.93], [0.165, 0.885], [0.155, 0.84]),
	],
};

/** Of what is gathered into its waistband: pleats that open downward. */
const pleats: Fall = {
	leaves: [
		leaf([0.052, 1.035, 0.002], [0.058, 0.95, 0.007], [0.07, 0.82, 0.004]),
		leaf([0.108, 1.035, 0.003], [0.122, 0.94, 0.01], [0.146, 0.82, 0.006]),
		leaf([0.17, 1.03, 0.002], [0.186, 0.95, 0.008], [0.205, 0.84, 0]),
		leaf([0.006, 0.86, 0], [0.03, 0.845, 0.007], [0.062, 0.86, 0]),
	],
	hairs: [
		hair([0.03, 1.036], [0.032, 0.98], [0.036, 0.9]),
		hair([0.08, 1.036], [0.088, 0.95], [0.1, 0.84]),
		hair([0.14, 1.036], [0.152, 0.97], [0.17, 0.88]),
		hair([0.2, 1.03], [0.212, 0.96], [0.224, 0.87]),
	],
};

/** How the cloth of these trousers falls. */
export function legFall(
	kind: Kind,
	cut: BottomCut,
): keyof typeof legs | keyof typeof hung {
	if (cut.hem > 0.42) return "short";
	if (cut.end! > 0.075) return "fluted";
	if (cut.knee! < 0.012) return "close";
	if (kind.details.includes("cargo")) return "heaped";
	return kind.details.includes("crease") || cut.knee! < 0.034
		? "straight"
		: "loose";
}

/** Of the body, one side of it: across from its middle, and heights. */
const bodies = {
	/** What lies near: pulled from under the arm, and a few folds at the waist. */
	near: {
		leaves: [
			leaf([0.205, 1.34, 0.006], [0.162, 1.23, 0.02], [0.138, 1.08, 0]),
			leaf([0.185, 1.305, 0.003], [0.13, 1.25, 0.013], [0.075, 1.165, 0]),
			only(1, leaf([0.025, 1.275, 0], [0.07, 1.18, 0.013], [0.14, 1.09, 0])),
			leaf([0.24, 1.055, 0.012], [0.15, 1.012, 0.018], [0.055, 1.02, 0]),
			only(-1, leaf([0.05, 1.12, 0], [0.095, 1.07, 0.015], [0.165, 1.045, 0])),
			leaf([0.235, 0.98, 0.011], [0.14, 0.947, 0.013], [0.02, 0.957, 0]),
			only(1, leaf([-0.03, 0.99, 0], [0.04, 0.976, 0.009], [0.12, 0.985, 0])),
		],
		hairs: [
			hair([0.175, 1.345], [0.14, 1.315], [0.095, 1.302]),
			hair([0.2, 1.18], [0.158, 1.145], [0.125, 1.085]),
			hair([0.21, 1.0], [0.13, 0.985], [0.05, 0.993]),
			hair([0.11, 0.925], [0.05, 0.917], [-0.015, 0.925]),
			only(1, hair([0.05, 1.31], [0.04, 1.26], [0.05, 1.2])),
			only(-1, hair([0.02, 1.06], [0.07, 1.035], [0.12, 1.03])),
		],
	},
	/** Loose, and held at the lower edge: it bags over that in broad leaves. */
	bagged: {
		leaves: [
			leaf([0.215, 1.35, 0.008], [0.17, 1.22, 0.025], [0.145, 1.05, 0]),
			leaf([0.185, 1.305, 0.003], [0.115, 1.245, 0.014], [0.05, 1.155, 0]),
			leaf([0.255, 1.12, 0.012], [0.175, 1.045, 0.023], [0.08, 1.012, 0]),
			leaf([0.255, 1.01, 0.018], [0.165, 0.955, 0.019], [0.045, 0.95, 0]),
			only(1, leaf([0.0, 0.925, 0.016], [0.05, 1.0, 0.014], [0.12, 1.085, 0])),
			only(-1, leaf([0.035, 1.1, 0], [0.085, 1.045, 0.014], [0.15, 1.03, 0])),
			only(-1, leaf([-0.02, 0.975, 0], [0.04, 0.945, 0.012], [0.1, 0.93, 0])),
		],
		hairs: [
			hair([0.18, 1.345], [0.145, 1.315], [0.1, 1.302]),
			hair([0.21, 1.2], [0.165, 1.16], [0.13, 1.1]),
			hair([0.225, 1.055], [0.15, 1.018], [0.09, 0.975]),
			hair([0.2, 0.935], [0.12, 0.918], [0.05, 0.922]),
			only(1, hair([0.02, 1.02], [0.055, 1.07], [0.075, 1.12])),
			only(-1, hair([0.02, 1.2], [0.05, 1.15], [0.1, 1.12])),
		],
	},
	/** A shirt that hangs open below. */
	hung: {
		leaves: [
			leaf([0.21, 1.34, 0.006], [0.162, 1.21, 0.019], [0.15, 1.01, 0]),
			leaf([0.18, 1.3, 0.003], [0.125, 1.235, 0.013], [0.085, 1.13, 0]),
			leaf([0.24, 1.085, 0.01], [0.15, 1.03, 0.016], [0.06, 1.03, 0]),
			leaf([0.24, 0.99, 0.011], [0.155, 0.957, 0.014], [0.05, 0.965, 0]),
			only(1, leaf([0.13, 0.85, 0.018], [0.125, 0.96, 0.015], [0.1, 1.12, 0])),
			only(
				-1,
				leaf([0.075, 0.85, 0.016], [0.078, 0.94, 0.012], [0.09, 1.06, 0]),
			),
			only(1, leaf([0.21, 0.85, 0.013], [0.2, 0.92, 0.012], [0.175, 1.0, 0])),
			only(-1, leaf([0.045, 1.15, 0], [0.075, 1.09, 0.011], [0.13, 1.055, 0])),
		],
		hairs: [
			hair([0.175, 1.345], [0.14, 1.312], [0.095, 1.3]),
			hair([0.2, 1.165], [0.16, 1.125], [0.13, 1.07]),
			hair([0.21, 1.03], [0.14, 1.0], [0.07, 1.003]),
			hair([0.07, 0.86], [0.068, 0.92], [0.058, 0.985]),
			hair([0.155, 0.87], [0.15, 0.91], [0.14, 0.945]),
			only(1, hair([0.05, 1.25], [0.055, 1.18], [0.08, 1.12])),
		],
	},
	/** Tucked in: short folds that stand on the waistband. */
	tucked: {
		leaves: [
			leaf([0.205, 1.34, 0.006], [0.16, 1.25, 0.018], [0.125, 1.14, 0]),
			leaf([0.175, 1.3, 0.003], [0.115, 1.25, 0.012], [0.07, 1.17, 0]),
			leaf([0.245, 1.1, 0.012], [0.165, 1.06, 0.019], [0.07, 1.062, 0]),
			only(
				1,
				leaf([0.245, 1.045, 0.01], [0.17, 1.035, 0.013], [0.1, 1.045, 0]),
			),
			only(1, leaf([0.13, 1.03, 0.014], [0.12, 1.07, 0.011], [0.09, 1.13, 0])),
			only(-1, leaf([0.06, 1.03, 0.012], [0.055, 1.06, 0.01], [0.03, 1.1, 0])),
			only(-1, leaf([0.21, 1.03, 0.012], [0.195, 1.1, 0.014], [0.15, 1.2, 0])),
		],
		hairs: [
			hair([0.17, 1.345], [0.135, 1.312], [0.09, 1.3]),
			hair([0.2, 1.21], [0.16, 1.175], [0.135, 1.12]),
			hair([0.108, 1.035], [0.106, 1.055], [0.095, 1.08]),
			hair([0.17, 1.035], [0.168, 1.06], [0.155, 1.09]),
		],
	},
	/** A tailored jacket: pulled to its button. */
	tailored: {
		leaves: [
			leaf([0.208, 1.31, 0.004], [0.175, 1.19, 0.015], [0.165, 1.03, 0]),
			leaf([0.03, 1.035, 0], [0.08, 1.06, 0.008], [0.13, 1.1, 0]),
			leaf([0.135, 0.84, 0.011], [0.132, 0.92, 0.009], [0.122, 1.0, 0]),
		],
		hairs: [
			hair([0.19, 1.17], [0.165, 1.12], [0.155, 1.06]),
			hair([0.035, 1.02], [0.075, 1.025], [0.115, 1.045]),
		],
	},
} satisfies Record<string, Fall>;
/** Down a coat, a dress or a tunic: across at the lower edge, how far up it goes, and how broad it is. */
const flutes: [number, number, number][] = [
	[0.085, 0.94, 0.022],
	[0.19, 0.6, 0.028],
	[0.3, 0.9, 0.024],
	[0.42, 0.7, 0.026],
];
/** The same of cloth that is gathered into a seam: many and slender, no two neighbours of one length. */
const gathered = Array.from({ length: 13 }, (_, k): (typeof flutes)[number] => [
	0.018 + k * 0.036,
	[0.97, 0.5, 0.82, 0.34, 0.9, 0.62][k % 6]!,
	[0.012, 0.018, 0.01, 0.016, 0.013][k % 5]!,
]);

/**
 * Of a sleeve: across from its outer side, plus toward the body; along in metres from the shoulder,
 * for a sleeve to the wrist (.505) or, of the rolled ones, .3.
 */
const sleeves = {
	/** It bends at the elbow, where the folds meet, and lies in rolls over the cuff. */
	full: {
		leaves: [
			leaf([0.185, 0.045, 0.01], [0.13, 0.072, 0.013], [0.06, 0.062, 0]),
			leaf([0.183, 0.1, 0.004], [0.14, 0.18, 0.016], [0.125, 0.25, 0]),
			leaf([0.185, 0.262, 0.012], [0.115, 0.238, 0.014], [0.045, 0.19, 0]),
			leaf([0.185, 0.28, 0.014], [0.11, 0.298, 0.018], [0.02, 0.29, 0]),
			leaf([0.02, 0.325, 0], [0.065, 0.352, 0.015], [0.13, 0.405, 0]),
			leaf([0.185, 0.4, 0.013], [0.12, 0.42, 0.018], [0.03, 0.402, 0]),
			leaf([0.01, 0.452, 0.008], [0.06, 0.446, 0.01], [0.125, 0.432, 0]),
		],
		hairs: [
			hair([0.175, 0.03], [0.125, 0.042], [0.075, 0.035]),
			hair([0.175, 0.25], [0.12, 0.21], [0.085, 0.15]),
			hair([0.17, 0.315], [0.11, 0.33], [0.05, 0.322]),
			hair([0.02, 0.24], [0.05, 0.262], [0.09, 0.27]),
			hair([0.17, 0.375], [0.12, 0.383], [0.07, 0.372]),
			hair([0.03, 0.425], [0.075, 0.428], [0.115, 0.415]),
		],
	},
	/** Of a jacket: it hangs, and bends once. */
	plain: {
		leaves: [
			leaf([0.185, 0.045, 0.009], [0.135, 0.068, 0.011], [0.07, 0.058, 0]),
			leaf([0.183, 0.1, 0.003], [0.145, 0.19, 0.016], [0.13, 0.31, 0]),
			leaf([0.185, 0.262, 0.01], [0.12, 0.283, 0.013], [0.045, 0.276, 0]),
			leaf([0.185, 0.34, 0.004], [0.145, 0.41, 0.013], [0.125, 0.49, 0]),
		],
		hairs: [
			hair([0.175, 0.24], [0.125, 0.225], [0.085, 0.19]),
			hair([0.175, 0.3], [0.125, 0.312], [0.075, 0.306]),
			hair([0.02, 0.3], [0.05, 0.33], [0.085, 0.37]),
		],
	},
	rolled: {
		leaves: [
			leaf([0.185, 0.045, 0.01], [0.128, 0.075, 0.013], [0.06, 0.066, 0]),
			leaf([0.183, 0.1, 0.004], [0.14, 0.16, 0.018], [0.115, 0.235, 0]),
			leaf([0.185, 0.2, 0.013], [0.12, 0.205, 0.016], [0.035, 0.175, 0]),
			leaf([0.01, 0.232, 0.01], [0.05, 0.22, 0.011], [0.105, 0.185, 0]),
		],
		hairs: [
			hair([0.175, 0.03], [0.125, 0.042], [0.075, 0.036]),
			hair([0.175, 0.165], [0.12, 0.158], [0.07, 0.13]),
			hair([0.17, 0.232], [0.12, 0.236], [0.07, 0.222]),
			hair([0.02, 0.19], [0.05, 0.185], [0.085, 0.16]),
		],
	},
	short: {
		leaves: [
			leaf([0.185, 0.045, 0.01], [0.13, 0.068, 0.012], [0.06, 0.06, 0]),
			leaf([0.183, 0.08, 0.004], [0.14, 0.115, 0.014], [0.12, 0.165, 0]),
		],
		hairs: [
			hair([0.175, 0.03], [0.125, 0.042], [0.08, 0.036]),
			hair([0.17, 0.085], [0.12, 0.1], [0.075, 0.098]),
			hair([0.06, 0.11], [0.058, 0.13], [0.065, 0.152]),
		],
	},
} satisfies Record<string, Fall>;

/** Short lines wherever cloth is drawn together: from the side at the arm, about the waist, over an elbow. */
function strewn(
	pen: Pen,
	colour: string,
	many: number,
	[from, to]: [low: number, high: number],
	edge: number,
	place: (spot: Spot) => Spot,
	seed: number,
) {
	const ink = shade(colour, -0.55);
	for (let k = 0; k < many; k++) {
		const some = (n: number) => pen.roll(seed * 17 + k, n);
		const v = from + (to - from) * ((k + some(61)) / many);
		const c = edge * (0.98 - 0.5 * some(62) ** 1.6);
		const long = 0.035 + 0.055 * some(63);
		const fall = (some(64) - 0.62) * 0.05;
		pen.brush(
			[
				[c, v],
				[c - long * 0.5, v + fall * 0.35 - 0.004],
				[c - long, v + fall],
			].map((spot) => place(spot as Spot)),
			[0.0004, 0.0017, 0.0003],
			ink,
		);
	}
}

/** What cloth it is that falls; more of it is in `Inks`, ./wear-lines.ts. */
interface Cloth {
	fold: string;
	busy: boolean;
	stout: boolean;
}
/** Draws them, each nudged a little by which way of falling this cloth has. */
function laid(
	pen: Pen,
	{ leaves, hairs }: Fall,
	colour: string,
	much: number,
	place: (spot: Spot) => Spot,
	seed: number,
) {
	const ink = shade(colour, -0.55);
	// On pale cloth shades are seen from further off: they are slimmer there.
	const calm = 1 - 0.4 * Math.min(1, lightness(colour) / 0.7);
	const nudged = (way: Spot[], own: number) => {
		const off = (n: number) => pen.roll(own, n) - 0.5;
		const [c0, v0] = [off(1) * 0.016, off(2) * 0.024];
		return way.map(([c, v], i): Spot =>
			place([c + c0 + off(i + 3) * 0.008, v + v0 + off(i + 9) * 0.012]),
		);
	};
	for (const [k, { way, wide }] of leaves.entries()) {
		const own = seed * 31 + k;
		const size = much * calm * (0.75 + 0.35 * pen.roll(own, 20));
		pen.brush(
			nudged(way, own),
			wide.map((w) => w * size),
			colour,
			ink,
			pen.roll(own, 21) < 0.5 ? 1 : -1,
		);
	}
	for (const [k, { way, wide }] of hairs.entries()) {
		const own = seed * 31 + 60 + k;
		if (pen.roll(own, 20) > 0.12) pen.brush(nudged(way, own), wide, ink);
	}
}

export function legFolds(
	pen: Pen,
	kind: Kind,
	cut: BottomCut,
	colour: string,
	[ahead, behind, split]: [number, number, number],
) {
	const fall = legFall(kind, cut);
	const from = fall === "short" ? 0.5 : 0.05;
	const height = (v: number) =>
		cut.hem + ((v - from) * (split - cut.hem)) / (split - from);
	// The left leg shows one side of the picture ahead, the right one the other: no two fall alike.
	for (const [seed, place] of [
		[1, ([u, v]) => [ahead + u, height(v)]],
		[2, ([u, v]) => [behind - u, height(v)]],
	] as [number, (spot: Spot) => Spot][]) {
		if (fall in hung)
			shades(
				pen,
				hung[fall as keyof typeof hung],
				colour,
				place,
				seed,
				seed === (pen.roll(9, 52) < 0.8 ? 2 : 1),
			);
		else laid(pen, legs[fall as keyof typeof legs], colour, 1, place, seed);
		// The seam goes on from where the front closes until the legs part: there the upper edge of
		// the picture of a leg runs down the middle.
		pen.line(
			[
				[-0.0845, split + 0.001],
				[-0.12, split + 0.001],
			].map((spot) => place(spot as Spot)),
			shade(colour, -0.55),
			0.0055,
		);
	}
}
/** What the fork and the pockets pull into the cloth over the hips, before and behind. */
export function hipFolds(
	pen: Pen,
	kind: Kind,
	cut: BottomCut,
	colour: string,
	round: number,
) {
	const loose =
		legFall(kind, cut) === "fluted" && !kind.details.includes("fly");
	const set = loose ? pleats : hips;
	// Those of the fork are few, and seldom the same on both sides.
	const some = (seed: number): Fall => {
		const left = (it: Stroke, k: number) =>
			loose || pen.roll(seed + k * 7, 40) < 0.4;
		return {
			leaves: loose ? set.leaves : [],
			hairs: set.hairs.filter(left),
		};
	};
	for (const way of [-1, 1]) {
		const [front, back] = [way + 21, way + 24];
		const tip = (seed: number) => (pen.roll(seed, 41) - 0.5) * 0.3;
		laid(
			pen,
			some(front),
			colour,
			1,
			([c, v]) => [way * c, v + tip(front) * c],
			front,
		);
		laid(
			pen,
			some(back),
			colour,
			1,
			([c, v]) => [way * (round / 2 - c), v],
			back,
		);
	}
}

export function bodyFolds(
	pen: Pen,
	kind: Kind,
	cut: TopCut,
	{ fold: colour, busy, stout }: Cloth,
) {
	const has = (d: Kind["details"][number]) => kind.details.includes(d);
	const tucked = cut.waist !== undefined && cut.hem > cut.waist - 0.1;
	const falls =
		!tucked && (cut.waist !== undefined || (cut.hem < 0.7 && !has("ribHem")));
	const set = tucked
		? bodies.tucked
		: cut.padded !== undefined || cut.collar === "leather"
			? bodies.tailored
			: cut.cuff === "rib" && cut.loose > 0.6
				? bodies.bagged
				: cut.sleeve > 1 && !has("ribHem")
					? bodies.hung
					: bodies.near;
	// Laid out for a top that ends at .88; what is about the waist stays there.
	const shift = tucked ? cut.waist! + 0.012 - 1.03 : falls ? 0 : cut.hem - 0.88;
	const down = (v: number) =>
		v + shift * Math.min(1, Math.max(0, (1.2 - v) / 0.2));
	// What lies on one side only does so on the other of somebody else, and a few are left out.
	const flip = pen.roll(3, 50) < 0.5 ? 1 : -1;
	for (const side of [1, -1] as const) {
		const here = (it: Stroke, k: number) =>
			(it.one ?? side) === side * (it.one ? flip : 1) &&
			(k < 1 || pen.roll(k * 5 + side, 51) > 0.2) &&
			(cut.sleeve || it.way[0]![1] < 1.2) &&
			// Of who fills it nothing lies across the waist.
			!(stout && it.way.every(([, v]) => v > 0.94 && v < 1.09)) &&
			// What falls from a seam at the waist has its flutes there instead.
			!(
				falls &&
				(cut.waist !== undefined ? it.way[0]![1] < 1.12 : it.way[0]![1] < 1.0)
			);
		const own = {
			leaves: set.leaves.filter(here),
			hairs: set.hairs.filter(here),
		};
		const place = ([x, v]: Spot): Spot => [side * x, down(v)];
		// Cloth that is gathered under the breast lies flat above it.
		const flat = (cut.gathers ?? 0) > 8;
		// A jacket that is cut to the shoulders keeps its shape.
		const much = busy || cut.padded !== undefined ? 0.6 : 1.22;
		if (!flat) laid(pen, own, colour, much, place, side + 4);
		const low = falls ? 1.1 : tucked ? 1.05 : 0.93;
		// Stiff cloth and heavy knits lie smooth over the chest.
		const stiff = cut.padded !== undefined || (cut.open && cut.hem < 0.6);
		if (!flat && (cut.sleeve || !has("knit")))
			strewn(
				pen,
				colour,
				stiff ? 2 : 5,
				[low, stiff ? 1.12 : 1.31],
				0.225,
				place,
				side + 23,
			);
	}
	if (!falls) return;
	const top = cut.waist ?? 1.08;
	const many = (cut.gathers ?? 0) > 8;
	const both = (many ? gathered : flutes).flatMap((it, k) =>
		[1, -1].map((side) => ({
			it,
			k,
			side,
			high: 0.8 + 0.2 * pen.roll(k, side + 2),
		})),
	);
	const own: Fall = {
		leaves: both.map(({ it: [x, much, wide], side, high }) => {
			const up = cut.hem + (top - cut.hem) * much * high;
			return leaf(
				[side * x * 1.06, cut.hem - 0.02, wide],
				[side * x, (cut.hem + up) / 2, wide * 0.62],
				[side * x * 0.9, up, 0],
			);
		}),
		hairs: both.map(({ it: [x, much], side, high }) => {
			const c = side * (x + (many ? 0.018 : 0.045));
			const up = cut.hem + (top - cut.hem) * (1.35 - much * high) * 0.8;
			return hair(
				[c * 1.05, cut.hem + 0.02],
				[c, (cut.hem + up) / 2],
				[c * 0.93, up],
			);
		}),
	};
	laid(pen, own, colour, 1, (spot) => spot, 7);
	if (!many) return;
	// From the seam itself short ones hang, close together.
	const short = Array.from({ length: 34 }, (_, k) => {
		const c = -0.46 + (k * 0.92) / 33;
		const long = 0.05 + 0.13 * pen.roll(k, 31);
		return hair(
			[c, top - 0.004],
			[c * 1.01, top - long / 2],
			[c * 1.03, top - long],
		);
	});
	laid(pen, { leaves: [], hairs: short }, colour, 1, (spot) => spot, 9);
	// And every pleat has an edge, down to the hem.
	const pleated = Array.from({ length: 22 }, (_, k) => {
		const c = -0.45 + (k * 0.9) / 21;
		const to = cut.hem + (top - cut.hem) * 0.45 * pen.roll(k, 33) ** 2;
		return hair([c, top - 0.004], [c * 1.02, (top + to) / 2], [c * 1.05, to]);
	});
	laid(pen, { leaves: [], hairs: pleated }, colour, 1, (spot) => spot, 11);
}

export function sleeveFolds(
	pen: Pen,
	cut: TopCut,
	{ fold: colour, busy }: Cloth,
	end: number,
) {
	const [set, long] =
		end < 0.26
			? ([sleeves.short, 0.16] as const)
			: end < 0.4
				? ([sleeves.rolled, 0.3] as const)
				: cut.cuff === "plain" || cut.cuff === "bell"
					? ([sleeves.plain, 0.505] as const)
					: ([sleeves.full, 0.505] as const);
	for (const side of [1, -1] as const) {
		const place = ([c, v]: Spot): Spot => [side * c, -v * (end / long)];
		laid(pen, set, colour, busy ? 0.75 : 1.15, place, side + 11);
		const many = Math.round(14 * long);
		strewn(pen, colour, many, [0.05, long], 0.18, place, side + 29);
	}
}
