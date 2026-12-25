import {
	block,
	line,
	meshOf,
	plate,
	post,
	solid,
	swept,
} from "../algorithms/solid";
import { thing } from "./kit/thing";

/** Where it turns; how thick what the hand closes round is, how long that is, and how round its end. */
const PIVOT = 0.42;
const [BAR, GRIP, ROUND] = [0.03, 0.17, 0.008] as const;
/** How far it leans away to begin with, and how far it comes over. */
const [LEANS, COMES] = [0.42, 0.84] as const;

export const lever = thing({
	means:
		"A lever of iron on a stand, as high as one's hip, that is drawn over to set something large going: a bridge that opens",
	values: {
		high: {
			means: "how high it is",
			usual: 1.02,
			least: 0.9,
			most: 1.2,
		},
		stuff: {
			means: "what its stand is of",
			usual: "black-steel",
			of: ["black-steel", "iron", "paint-green"],
		},
	},
	make({ high, stuff }) {
		const [stand, bar, grip, worn] = [solid(), solid(), solid(), solid()];
		block(stand, [-0.15, 0, -0.17], [0.15, 0.03, 0.17], 0.006);
		for (const x of [-0.11, 0.11])
			for (const z of [-0.13, 0.13])
				post(worn, [x, 0.028, z], [x, 0.044, z], [0.028, 0.026], { sides: 6 });
		// Two cheeks with a round top, and the lever between them.
		const top = PIVOT + 0.09;
		const cheek = [
			[-0.12, 0.03],
			[0.12, 0.03],
			[0.085, PIVOT],
			[0.055, top - 0.02],
			[0, top],
			[-0.055, top - 0.02],
			[-0.085, PIVOT],
		] as const;
		for (const side of [-1, 1])
			plate(stand, cheek, "x", side > 0 ? [0.035, 0.055] : [-0.055, -0.035]);
		post(worn, [-0.075, PIVOT, 0], [0.075, PIVOT, 0], [0.05, 0.05], {
			sides: 14,
			bevel: 0.004,
		});
		// (At its end it is so much thinner that this is its highest place.)
		const long =
			(high - PIVOT - (BAR / 2 - ROUND) * Math.sin(LEANS)) / Math.cos(LEANS);
		const out = (far: number) =>
			[0, PIVOT + far * Math.cos(LEANS), -far * Math.sin(LEANS)] as const;
		swept(
			bar,
			line([out(-0.14), out(long / 2), out(long - GRIP + 0.02)]),
			[0.026, 0.026],
			{ rows: 3, sides: 10 },
		);
		swept(
			grip,
			line([out(long - GRIP), out(long - GRIP / 2), out(long - 0.02)]),
			[BAR, BAR],
			{ rows: 6, sides: 12 },
		);
		post(grip, out(long - 0.03), out(long), [BAR * 1.35, BAR], {
			sides: 12,
			bevel: ROUND,
		});
		const [, y, z] = out(long - GRIP * 0.55);
		return {
			parts: [
				{ name: "stand", stuff, shape: meshOf(stand) },
				{ name: "bolts", stuff: "steel", shape: meshOf(worn) },
				{ name: "bar", stuff: "steel", shape: meshOf(bar), on: "door" },
				{ name: "grip", stuff: "brass", shape: meshOf(grip), on: "door" },
			],
			joints: [
				{
					name: "door",
					at: [0, PIVOT, 0],
					turns: { about: [1, 0, 0], most: COMES },
				},
			],
			works: {
				palm: [BAR / 2, y, z],
				into: [-1, 0, 0],
				along: [0, 0, -1],
				about: BAR,
				on: "door",
			},
		};
	},
});
