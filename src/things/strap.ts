import {
	bent,
	block,
	line,
	post,
	solid,
	swept,
	type V,
} from "../algorithms/solid";
import { partsOf } from "./kit/soft";
import { thing } from "./kit/thing";

/** How thick the bar is that they hang on, and what one's fingers close round. */
const BAR = 0.032;
const GRIP = 0.016;
/** How large a handle is, and the least that its band is long. */
const [WIDE, TALL] = [0.13, 0.12] as const;
const SHORT = 0.05;

/** The middle of each kind of handle, going round from its top: across, and down from there. */
const shapes = {
	round: Array.from({ length: 16 }, (_, i) => {
		const turn = (i / 16) * Math.PI * 2;
		return [Math.sin(turn) * 0.5, 0.5 - Math.cos(turn) * 0.5] as const;
	}),
	triangle: [
		[0, 0],
		[0.1, 0.04],
		[0.27, 0.4],
		[0.46, 0.82],
		[0.44, 0.96],
		[0.32, 1],
		[0, 1],
		[-0.32, 1],
		[-0.44, 0.96],
		[-0.46, 0.82],
		[-0.27, 0.4],
		[-0.1, 0.04],
	],
	drop: [
		[0, 0],
		[0.09, 0.05],
		[0.2, 0.28],
		[0.36, 0.55],
		[0.42, 0.76],
		[0.3, 0.94],
		[0, 1],
		[-0.3, 0.94],
		[-0.42, 0.76],
		[-0.36, 0.55],
		[-0.2, 0.28],
		[-0.09, 0.05],
	],
} as const;

export const strap = thing({
	means:
		"A bar under the ceiling of a train or a bus with straps to hold on to, each with a handle at its end: its top is where the ceiling is",
	values: {
		wide: { means: "how long the bar is", usual: 1.2, least: 0.3, most: 4.8 },
		many: {
			means:
				"how many straps hang on it; no more than there is room for beside one another",
			usual: 4,
			least: 1,
			most: 16,
			whole: true,
		},
		high: {
			means: "how far down from the ceiling the handles reach",
			usual: 0.55,
			least: 0.3,
			most: 1.2,
		},
		bar: {
			means: "how far under the ceiling the bar is",
			usual: 0.2,
			least: 0.03,
			most: 0.8,
		},
		ring: {
			means: "what its handles are like",
			usual: "triangle",
			of: ["round", "triangle", "drop"],
		},
		stuff: {
			means: "what they are of",
			usual: "white-plastic",
			of: [
				"white-plastic",
				"dark-plastic",
				"beige-plastic",
				"bag-yellow",
				"oak",
			],
		},
		band: {
			means: "what the straps are of",
			usual: "white-plastic",
			of: ["white-plastic", "dark-plastic", "tan", "beige-plastic"],
		},
		metal: {
			means: "what the bar is of",
			usual: "steel",
			of: ["steel", "brass", "white-metal"],
		},
	},
	make({ wide, many, high, bar, ring, stuff, band, metal }) {
		const [bars, bands, rings] = [solid(), solid(), solid()];
		const at = high - Math.min(bar, high - TALL - SHORT - BAR);
		const round = { sides: 10, bevel: 0 };
		post(bars, [-wide / 2, at, 0], [wide / 2, at, 0], [BAR, BAR], {
			sides: 12,
			bevel: 0.004,
		});
		// What it hangs from the ceiling by, near its ends and between them.
		const spans = Math.max(1, Math.round(wide / 1.6));
		for (let i = 0; i <= spans; i++) {
			const x = (i / spans - 0.5) * (wide - 0.12);
			if (high - at > BAR)
				post(bars, [x, at, 0], [x, high - 0.004, 0], [0.024, 0.024], round);
			post(bars, [x, high - 0.008, 0], [x, high, 0], [0.066, 0.07], {
				sides: 12,
				bevel: 0.002,
			});
		}
		const count = Math.min(many, Math.max(1, Math.floor(wide / (WIDE + 0.03))));
		const step = wide / count;
		const top = TALL - GRIP / 2;
		for (let i = 0; i < count; i++) {
			const x = (i + 0.5) * step - wide / 2;
			const all = shapes[ring].map(([a, b]): V => [
				x + a * (WIDE - GRIP),
				top - b * (TALL - GRIP),
				0,
			]);
			swept(rings, line([...all, all[0]!]), [GRIP, GRIP], {
				up: [0, 0, 1],
				rows: 20,
				sides: 6,
			});
			// The band goes over the bar and down to the handle, and is sewn to itself there.
			block(
				bands,
				[x - 0.015, top - 0.012, -0.005],
				[x + 0.015, at - BAR / 2, 0.005],
				0.002,
			);
			post(bands, [x - 0.015, at, 0], [x + 0.015, at, 0], [0.044, 0.044], {
				sides: 10,
				bevel: 0.002,
			});
			block(
				bands,
				[x - 0.019, top - 0.014, -0.012],
				[x + 0.019, top + 0.026, 0.012],
				0.004,
			);
		}
		// (Of a round section carried round a bend the lowest corner is not where its middle is.)
		let low = Infinity;
		for (let i = 1; i < rings.position.length; i += 3)
			low = Math.min(low, rings.position[i]!);
		bent(rings, ([x, y, z]) => [x, y - low, z]);
		return {
			parts: partsOf([
				["bar", metal, bars],
				["bands", band, bands],
				["handles", stuff, rings],
			]),
		};
	},
});
