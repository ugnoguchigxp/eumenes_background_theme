/** What is drawn on a kimono: the edge of the side that lies outside, its seams and its folds. */
import { sashOf } from "./wear-crossed";
import type { TopCut } from "./wear-kind";
import { type Pen, shade, type Spot } from "./wear-paint";

/** Where the back's middle is, round the body from the middle of the front. */
const back = 0.486;

type Leaf = [spots: Spot[], wide: number[]];
/** Long folds, few and slender: cloth that is wrapped round falls straight. Heights from the sash (0) to the hem (1). */
const long: Leaf[] = [
	[
		[
			[0.02, 0.02],
			[0.012, 0.2],
			[0.03, 0.46],
		],
		[0.006, 0.011, 0],
	],
	[
		[
			[0.095, 0],
			[0.118, 0.3],
			[0.108, 0.72],
		],
		[0.004, 0.013, 0],
	],
	[
		[
			[-0.15, 0.04],
			[-0.165, 0.42],
			[-0.15, 0.94],
		],
		[0.004, 0.014, 0.005],
	],
	[
		[
			[0.2, 0.1],
			[0.215, 0.5],
			[0.2, 1.02],
		],
		[0, 0.015, 0.01],
	],
	[
		[
			[-0.25, 0],
			[-0.24, 0.3],
			[-0.262, 0.66],
		],
		[0.006, 0.012, 0],
	],
	[
		[
			[0.33, 0],
			[0.318, 0.36],
			[0.34, 0.8],
		],
		[0.006, 0.015, 0],
	],
	[
		[
			[-0.35, 0.2],
			[-0.36, 0.6],
			[-0.34, 1.02],
		],
		[0, 0.014, 0.008],
	],
	[
		[
			[0.43, 0],
			[0.425, 0.2],
			[0.44, 0.48],
		],
		[0.006, 0.011, 0],
	],
	[
		[
			[-0.44, 0.02],
			[-0.43, 0.4],
			[-0.445, 0.86],
		],
		[0.005, 0.013, 0],
	],
];
/** Over the sash: what it draws together. In metres above it. */
const above: Leaf[] = [
	[
		[
			[0.055, 0.002],
			[0.078, 0.06],
			[0.086, 0.13],
		],
		[0.009, 0.01, 0],
	],
	[
		[
			[0.13, 0],
			[0.142, 0.05],
			[0.14, 0.1],
		],
		[0.008, 0.01, 0],
	],
	[
		[
			[-0.145, 0],
			[-0.15, 0.05],
			[-0.138, 0.12],
		],
		[0.009, 0.01, 0],
	],
	[
		[
			[0.24, 0],
			[0.235, 0.05],
			[0.25, 0.11],
		],
		[0.008, 0.012, 0],
	],
	[
		[
			[-0.25, 0],
			[-0.255, 0.06],
			[-0.24, 0.13],
		],
		[0.008, 0.012, 0],
	],
	[
		[
			[0.37, 0],
			[0.38, 0.06],
			[0.37, 0.12],
		],
		[0.008, 0.011, 0],
	],
	[
		[
			[-0.38, 0],
			[-0.37, 0.05],
			[-0.385, 0.1],
		],
		[0.008, 0.011, 0],
	],
];

export function crossedLines(
	own: Pen,
	cut: TopCut,
	{ fold, line }: { fold: string; line: string },
) {
	const ink = shade(fold, -0.5);
	const tied = cut.waist !== undefined && cut.hem < cut.waist - 0.1;
	const waist = cut.waist ?? 1.05;
	const { middle, deep } = tied ? sashOf(cut) : { middle: waist, deep: 0.02 };
	const [top, low] = [middle + deep / 2, middle - deep / 2];
	for (const [spots, wide] of above)
		own.brush(
			spots.map(([c, up]): Spot => [c, top + up]),
			wide,
			fold,
			ink,
		);
	// Seams: down the back, and where the sleeve's cloth begins.
	for (const side of [1, -1])
		own.line(
			[
				[side * back, 1.44],
				[side * back, cut.hem],
			],
			line,
			0.0018,
		);
	if (!tied) return;
	const down = low - cut.hem;
	for (const [spots, wide] of long)
		own.brush(
			spots.map(([c, t]): Spot => [c, low - down * t]),
			wide,
			fold,
			ink,
		);
	// The outer side ends on the wearer's right: its edge, and the shade it throws on the other.
	const edge = (t: number, off = 0): Spot => [
		-0.092 - 0.02 * t - off,
		low - down * t,
	];
	own.brush(
		[edge(0, 0.004), edge(0.5, 0.009), edge(1, 0.012)],
		[0.003, 0.008, 0.012],
		fold,
	);
	own.line([edge(0), edge(0.5), edge(1)], line, 0.0036);
	own.line(
		[
			[-0.5, cut.hem + 0.014],
			[0.5, cut.hem + 0.014],
		],
		line,
		0.0018,
	);
}
