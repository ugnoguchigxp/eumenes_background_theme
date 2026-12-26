import { block, type Flat, post, solid } from "../algorithms/solid";
import { patch, ringOf, sheet } from "./kit/heap";
import { partsOf } from "./kit/soft";
import { alike, type Face, thing } from "./kit/thing";

/** How high a picture is, and the strip under it that something is written on, for each metre that it is wide. */
const [TALL, STRIP] = [0.64, 0.17] as const;
const EDGE = 0.025;
const THICK = 0.035;

/** A horse as one sees it from its left, in metres from the middle between its feet: drawn round the one that src/algorithms/horse makes. */
const HORSE = {
	body: [
		[0.52, 0],
		[0.67, 0.01],
		[0.54, 0.16],
		[0.51, 0.24],
		[0.51, 0.37],
		[0.55, 0.51],
		[0.53, 0.6],
		[0.59, 0.92],
		[0.69, 0.94],
		[0.76, 0.99],
		[0.83, 1.21],
		[1.04, 1.5],
		[1.21, 1.84],
		[1.55, 1.62],
		[1.6, 1.74],
		[1.49, 1.95],
		[1.33, 2.08],
		[1.37, 2.23],
		[1.28, 2.12],
		[1.2, 2.13],
		[0.99, 2.05],
		[0.48, 1.65],
		[0.12, 1.53],
		[-0.14, 1.54],
		[-0.42, 1.6],
		[-0.57, 1.59],
		[-0.86, 1.48],
		[-0.94, 1.37],
		[-0.97, 1.19],
		[-0.84, 1.1],
		[-0.77, 1.08],
		[-0.7, 0.99],
		[-0.6, 0.94],
		[-0.61, 0.87],
		[-0.7, 0.71],
		[-0.78, 0.7],
		[-0.73, 0.44],
		[-0.73, 0.21],
		[-0.68, 0.15],
		[-0.64, 0.01],
		[-0.47, 0.01],
		[-0.6, 0.16],
		[-0.63, 0.25],
		[-0.63, 0.61],
		[-0.29, 0.89],
		[0.09, 0.82],
		[0.38, 0.8],
		[0.43, 0.55],
		[0.41, 0.21],
		[0.47, 0.13],
	],
	mane: [
		[0.54, 1.58],
		[0.6, 1.44],
		[0.64, 1.57],
		[0.71, 1.51],
		[0.7, 1.69],
		[0.78, 1.55],
		[0.83, 1.7],
		[0.9, 1.6],
		[0.9, 1.77],
		[0.97, 1.66],
		[1.04, 1.86],
		[1.12, 1.81],
		[1.15, 1.93],
		[1.16, 2.04],
		[1.23, 1.85],
		[1.26, 2.09],
		[1.4, 1.9],
		[1.4, 2.02],
		[1.32, 2.13],
		[1.18, 2.14],
		[0.92, 2.02],
		[0.48, 1.66],
	],
	tail: [
		[-1.03, 0.44],
		[-0.96, 0.54],
		[-0.92, 0.51],
		[-0.87, 0.82],
		[-0.82, 1.38],
		[-0.83, 1.49],
		[-0.96, 1.43],
		[-1.01, 1.36],
		[-1.1, 1.17],
		[-1.12, 1.05],
		[-1.11, 0.71],
		[-1.06, 0.46],
	],
} as const satisfies Record<string, readonly Flat[]>;
const CAR = {
	body: [
		[-2.05, 0.34],
		[-2.1, 0.62],
		[-1.98, 0.84],
		[-1.42, 0.95],
		[-0.82, 1.4],
		[0.42, 1.42],
		[1.04, 0.98],
		[1.84, 0.84],
		[2.1, 0.62],
		[2.08, 0.34],
	],
	panes: [
		[
			[-1.18, 0.96],
			[-0.74, 1.3],
			[-0.22, 1.32],
			[-0.22, 0.96],
		],
		[
			[-0.12, 0.96],
			[-0.12, 1.32],
			[0.38, 1.32],
			[0.84, 0.96],
		],
	],
	wheels: [-1.28, 1.3],
} as const;

export const photo = thing({
	means:
		"A photograph as large as a door, on a screen that stands on two feet: of a horse in a meadow or of a car on a road, with small letters in its corner that say where it comes from if asked, and a strip under it for the answer to what it shows",
	values: {
		shows: {
			means: "what one sees on it",
			usual: "horse",
			of: ["horse", "car"],
		},
		mark: {
			means:
				"whether there are small letters in its corner, as an archive puts them there",
			usual: "yes",
			of: ["yes", "no"],
		},
		says: {
			means: "what is written on the strip under it; nothing for none",
			usual: "",
			longest: 14,
		},
		wide: {
			means: "how wide the picture is",
			usual: 1.6,
			least: 0.6,
			most: 2.4,
		},
		up: {
			means: "how high its lower edge is over the floor",
			usual: 0.62,
			least: 0.2,
			most: 1.1,
		},
	},
	make({ shows, mark, says, wide, up }, chance) {
		const boxes = {
			frame: solid(),
			sky: solid(),
			far: solid(),
			ground: solid(),
			road: solid(),
			coat: solid(),
			dark: solid(),
			red: solid(),
			light: solid(),
			strip: solid(),
		};
		const [w, h, s] = [wide, wide * TALL, wide * STRIP];
		const [low, x0] = [up + s, -w / 2];
		const at = (layer: number) => THICK / 2 + 0.0015 * layer;
		/** A place in the picture: from its lower left corner, for each metre that it is wide. */
		const to = ([x, y]: Flat): Flat => [x0 + x * w, low + y * w];
		const shape = (
			box: keyof typeof boxes,
			layer: number,
			ring: readonly Flat[],
		) => sheet(boxes[box], [ring.map(to)], at(layer));
		block(
			boxes.frame,
			[x0 - EDGE, up - EDGE, -THICK / 2],
			[-x0 + EDGE, low + h + EDGE, THICK / 2],
			0.004,
		);
		for (const side of [-1, 1]) {
			const x = side * w * 0.32;
			post(boxes.frame, [x, 0.03, 0], [x, up, 0], [0.045, 0.045], {
				sides: 12,
			});
			block(boxes.frame, [x - 0.03, 0, -0.24], [x + 0.03, 0.035, 0.24], 0.006);
		}
		patch(boxes.sky, to([0, 0]), to([1, TALL]), at(1));
		patch(boxes.strip, [x0, up], [-x0, low - w * 0.012], at(1));
		const horizon = shows === "horse" ? 0.27 : 0.3;
		const hill = Array.from({ length: 13 }, (_, k): Flat => [
			k / 12,
			horizon + 0.05 + 0.035 * Math.sin(k * 0.9 + 1) + 0.012 * chance(),
		]);
		shape("far", 2, [[0, 0], [1, 0], ...hill.toReversed()]);
		shape("ground", 3, [
			[0, 0],
			[1, 0],
			[1, horizon - 0.01],
			[0.5, horizon + 0.012],
			[0, horizon],
		]);
		if (shows === "horse") {
			const size = 0.205;
			const own = (ring: readonly Flat[]) =>
				ring.map(([x, y]): Flat => [0.47 + x * size, 0.105 + y * size]);
			shape("coat", 5, own(HORSE.body));
			shape("dark", 6, own(HORSE.mane));
			shape("dark", 4, own(HORSE.tail));
			sheet(
				boxes.dark,
				[
					ringOf([0, 0], 0.03, 8).map(([x, y]) =>
						to(own([[1.42 + x, 1.92 + y]])[0]!),
					),
				],
				at(7),
			);
			// Its hooves stand in the grass.
			for (const x of [0.36, 0.41, 0.56, 0.6])
				shape("ground", 7, [
					[x - 0.03, 0.1],
					[x + 0.03, 0.1],
					[x + 0.02, 0.121],
					[x + 0.006, 0.112],
					[x - 0.006, 0.124],
					[x - 0.018, 0.113],
				]);
		} else {
			shape("road", 4, [
				[0, 0],
				[1, 0],
				[1, 0.17],
				[0, 0.17],
			]);
			for (const x of [0.06, 0.32, 0.58, 0.84])
				shape("light", 5, [
					[x, 0.05],
					[x + 0.12, 0.05],
					[x + 0.12, 0.062],
					[x, 0.062],
				]);
			const size = 0.17;
			const own = (ring: readonly Flat[]) =>
				ring.map(([x, y]): Flat => [0.52 + x * size, 0.085 + y * size]);
			shape("red", 6, own(CAR.body));
			for (const pane of CAR.panes) shape("dark", 7, own(pane));
			for (const x of CAR.wheels) {
				shape("dark", 7, own(ringOf([x, 0.34], 0.36, 18)));
				shape("light", 8, own(ringOf([x, 0.34], 0.17, 12)));
			}
		}
		if (mark === "yes") {
			// Letters too small to be read; but one sees that they are there.
			patch(boxes.dark, to([0.676, 0.022]), to([0.98, 0.077]), at(9));
			let x = 0.692;
			for (const long of [3, 1, 6, 5, 1, 2])
				for (let k = 0; k <= long; k++) {
					if (k < long) {
						const [high, thin] = [0.017 + 0.01 * chance(), chance() > 0.5];
						patch(
							boxes.light,
							to([x, 0.036]),
							to([x + (thin ? 0.005 : 0.0094), 0.036 + high]),
							at(10),
						);
						if (!thin)
							patch(
								boxes.dark,
								to([x + 0.003, 0.041]),
								to([x + 0.0065, 0.031 + high]),
								at(11),
							);
					}
					x += k < long ? 0.012 : 0.005;
				}
		}
		const text = says.trim();
		const faces: Face[] = [
			{
				at: [0, up + (s - w * 0.012) / 2, at(2)],
				up: [0, 1, 0],
				out: [0, 0, 1],
				wide: w * 0.94,
				high: s - w * 0.02,
				with: "pen",
				ink: "ink-black",
				mark: "ink-red",
				wiped: 0,
				...(text && {
					text: {
						words: text,
						size: s * 0.62,
						hand: "neat",
						runs: "rows",
						from: "middle",
						slant: 0,
						broad: 0.0046,
						seed: 3,
					},
				}),
			},
		];
		return {
			parts: partsOf([
				["frame", "dark-plastic", boxes.frame],
				["sky", "lit-sky", boxes.sky],
				["far", "zinc", boxes.far],
				["ground", "print-green", boxes.ground],
				["road", "lit-grey", boxes.road],
				["coat", "tan", boxes.coat],
				["dark", "lit-dark", boxes.dark],
				["red", "lit-red", boxes.red],
				["light", "lit-white", boxes.light],
				["strip", "enamel-white", boxes.strip],
			]),
			grips: {
				both: alike({
					palm: [w / 2 + EDGE, low + h * 0.3, 0],
					into: [-1, 0, 0],
				}),
			},
			...(text && { faces }),
		};
	},
});
