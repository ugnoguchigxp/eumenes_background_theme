import type { Pattern } from "../algorithms/floors";
import { floorKinds, type FloorKind, edges, outlines } from "./kit/floors";
import { laidAs, lying } from "./kit/floor-face";
import { flooring } from "./kit/flooring";
import { thing } from "./kit/thing";

const kinds = Object.keys(floorKinds) as [FloorKind, ...FloorKind[]];
/** What one may have most of it in, or a second and a third colour. */
const stuffs = [
	"natural",
	"carpet-red",
	"wool-wine",
	"wool-ink",
	"wool-blue",
	"wool-green",
	"wool-gold",
	"wool-rose",
	"wool-cream",
	"wool-grey",
	"cedar",
	"walnut",
	"beech",
	"granite",
	"limestone",
	"basalt",
	"terracotta",
	"marble",
	"black-marble",
	"moss",
] as const;
const asIs = <T extends string>(it: T | "natural") =>
	it === "natural" ? undefined : it;
/** (Whoever asks for a thing calls it "none" if there is no pattern.) */
const patterned = [
	"none",
	"line",
	"stripes",
	"checks",
	"medallion",
	"allover",
	"kilim",
] as const satisfies readonly ("none" | Pattern)[];
const share = (means: string) =>
	({ means, usual: 0, least: 0, most: 1 }) as const;
const times = (means: string, least: number, most: number) =>
	({ means, usual: 1, least, most }) as const;

export const floor = thing({
	means:
		"something to walk on: a carpet or a mat, boards, tiles or stones, a piece of a road, snow, sand, mud or ice, dry or with puddles, whole or trodden",
	values: {
		kind: {
			means: "what kind it is: whatever else is not asked for goes by that",
			usual: "persian",
			of: kinds,
		},
		wide: {
			means: "metres across; 0: as is usual for its kind",
			usual: 0,
			least: 0,
			most: 6,
		},
		long: {
			means: "metres from its front to its back; 0: as is usual for its kind",
			usual: 0,
			least: 0,
			most: 9,
		},
		form: {
			means: "its outline: with corners, with round ones, round, or an oval",
			usual: "natural",
			of: ["natural", ...outlines],
		},
		ends: {
			means:
				"how a carpet or a mat ends: cut off, with a seam all round, with a fringe at both ends, or with a band of cloth along its sides",
			usual: "natural",
			of: ["natural", ...edges],
		},
		lies: {
			means:
				"how a carpet or a mat lies: flat, rolled up from one end, all rolled up, up some steps, or in folds",
			usual: "flat",
			of: lying,
		},
		much: {
			means:
				"how much of it is rolled up, or how many steps or folds there are, 0 to 1",
			usual: 0.5,
			least: 0,
			most: 1,
		},
		uneven: share(
			"how much more uneven than usual what is hard, or the ground, lies, 0 to 1",
		),
		laid: {
			means:
				"how the pieces of a hard floor are laid: all one, in rows, as bricks, to and fro, in twos or threes by turns, as mats are, a large one round a small one, of many sizes, with six sides, broken, or round as pebbles",
			usual: "natural",
			of: ["natural", ...laidAs],
		},
		unit: times("how many times as large as usual a piece of it is", 0.4, 3),
		joint: times("how many times as wide as usual the joints are", 0, 4),
		turn: {
			means: "degrees that its pieces are turned against its sides",
			usual: 0,
			least: 0,
			most: 90,
		},
		pile: times(
			"how many times as long as usual the pile of a carpet is; 0: it has none",
			0,
			4,
		),
		loops: {
			means: "whether the tufts of a carpet are cut off, or each is a loop",
			usual: "natural",
			of: ["natural", "sheared", "looped"],
		},
		shine: {
			means: "how much more it is polished than usual, or less: -1 to 1",
			usual: 0,
			least: -1,
			most: 1,
		},
		pattern: {
			means:
				"what is knotted, woven or painted into it: nothing, a line along its sides, stripes, squares by turns, a large piece in the middle with flowers round it, flowers all over, or steps and lozenges",
			usual: "natural",
			of: ["natural", ...patterned],
		},
		tone: {
			means: "what most of it is of: as is usual for its kind, if natural",
			usual: "natural",
			of: stuffs,
		},
		second: {
			means: "what the second colour is of, if it has one",
			usual: "natural",
			of: stuffs,
		},
		third: {
			means:
				"what the third colour of a pattern is of; without one, what lies in the joints",
			usual: "natural",
			of: stuffs,
		},
		wet: share("how wet it is, 0 to 1"),
		puddles: share(
			"how full of water its hollows are, 0 to 1; a carpet soaks it up",
		),
		snow: {
			means:
				"metres of snow that lie on it; of snow itself, how deep it is; 0: as is usual",
			usual: 0,
			least: 0,
			most: 0.6,
		},
		trodden: share(
			"how many have gone through its snow, sand or mud, 0 (nobody) to 1",
		),
		wear: share("how worn it is where feet go most, 0 to 1"),
	},
	make(
		{ form, ends, laid, loops, pattern, tone, second, third, ...asked },
		chance,
	) {
		const { wide, long } = asked;
		const own = {
			outline: asIs(form),
			edge: asIs(ends),
			laid: asIs(laid),
			loops: asIs(loops),
			pattern: pattern === "none" ? ("plain" as const) : asIs(pattern),
			tone: asIs(tone),
			accent: asIs(second),
			third: asIs(third),
		};
		return {
			...flooring({
				...asked,
				...own,
				// (Less than a hand's length is no floor.)
				wide: wide && Math.max(0.3, wide),
				long: long && Math.max(0.3, long),
				seed: Math.floor(chance() * 2 ** 30),
				chance,
			}),
			underfoot:
				floorKinds[asked.kind].bends &&
				["end", "rolled", "stairs"].includes(asked.lies)
					? ("rolled" as const)
					: ("flat" as const),
		};
	},
});
