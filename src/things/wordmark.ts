import {
	bent,
	boxed,
	cornered,
	type Drawn,
	type Flat,
	meshOf,
	post,
	raised,
	rounds,
	solid,
	type Solid,
} from "../algorithms/solid";
import type { StuffName } from "../parts/household/kinds";
import { type Part, thing } from "./kit/thing";
import { type TrimName, trimmed, trimNames } from "./kit/trims";
import { aligns, fontNames, typeset } from "./kit/typeset";

/** What letters are cut, cast, carved, moulded or bent of; and those that shine of themselves. */
const stuffs = [
	"gold",
	"silver",
	"rose-gold",
	"copper",
	"brass",
	"polished",
	"steel",
	"black-steel",
	"oak",
	"walnut",
	"beech",
	"marble",
	"black-marble",
	"granite",
	"concrete",
	"porcelain",
	"terracotta",
	"lacquer",
	"lacquer-red",
	"glass",
	"frosted",
	"ruby",
	"sapphire",
	"emerald",
	"amber",
	"white-plastic",
	"dark-plastic",
	"sign-clay",
	"sign-red",
	"sign-orange",
	"sign-yellow",
	"sign-green",
	"sign-cyan",
	"sign-blue",
	"sign-violet",
	"sign-magenta",
	"leather",
	"felt",
	"plush",
	"lit-white",
	"lit-blue",
	"lit-teal",
	"glow",
] as const satisfies readonly StuffName[];
const supports = [
	"natural",
	"oak",
	"walnut",
	"marble",
	"black-marble",
	"concrete",
	"steel",
	"black-steel",
	"brass",
	"glass",
	"white-plastic",
	"dark-plastic",
] as const satisfies readonly (StuffName | "natural")[];

/** All of these are parts of how high a capital letter is. How much is taken off edges, and of what is puffed up. */
const BEVEL = 0.05;
const PUFF = 0.26;
/** How high a block is, how far letters stand in it, and how much of it there is beside and before them. */
const BLOCK = 0.3;
const SUNK = 0.02;
const BESIDE = 0.2;
/** How far a board goes beyond them, how thick it is and how round its corners are. */
const ROUND = 0.36;
const PLATE = 0.12;
const CORNER = 0.22;
/** How thick rails and pins are, and how high rails are on a letter. */
const RAIL = 0.07;
const RAILS = [0.24, 0.6];
const PIN = 0.05;

const middleOf = (from: number, to: number) => (from + to) / 2;
/** How high outlines are, straight over a place. */
const heightsAt = (drawing: Drawn, x: number) =>
	drawing.flatMap((ring) =>
		ring.flatMap((a, i) => {
			const b = ring[(i + 1) % ring.length]!;
			return a[0] > x === b[0] > x
				? []
				: [a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])];
		}),
	);
/** Whether there is something of a drawing at a place. */
const covers = (drawing: Drawn, [x, y]: Flat) =>
	heightsAt(drawing, x).filter((up) => up > y).length % 2 === 1;
/** How far drawings go across (0) and up (1). */
function endsOf(drawings: readonly Drawn[], k: 0 | 1): [number, number] {
	let [from, to] = [Infinity, -Infinity];
	for (const place of drawings.flat(2)) {
		from = Math.min(from, place[k]);
		to = Math.max(to, place[k]);
	}
	return [from, to];
}

/** Pins that hold up each drawing which nothing is under: from what is there further down, or from the floor of it all. */
function pinsUnder(drawings: readonly Drawn[], floor: number, near: number) {
	return drawings.flatMap((own) => {
		const [left, right] = endsOf([own], 0);
		const wide = right - left;
		const many = 24;
		const under = Array.from({ length: many }, (_, i) => {
			const x = left + (wide * (i + 0.5)) / many;
			return { x, up: Math.min(...heightsAt(own, x)) };
		});
		// (What is wide stands on two feet.)
		const halves =
			wide > 0.6 * near ? [under.slice(0, 12), under.slice(12)] : [under];
		return halves.flatMap((half) => {
			const least = Math.min(...half.map(({ up }) => up));
			const feet = half
				.filter(({ up }) => up < least + 0.02 * near)
				.map(({ x, up }) => {
					const below = drawings
						.filter((it) => it !== own)
						.flatMap((it) => heightsAt(it, x))
						.filter((it) => it < up);
					return { x, from: Math.max(floor, ...below), to: up };
				});
			// (On what is there right below it rather than past that; and if there is no choice, in the middle.)
			const top = Math.max(...feet.map(({ from }) => from));
			const best = feet.filter(({ from }) => from > top - 0.05 * near);
			const pin = best[best.length >> 1]!;
			return pin.to - pin.from < 1e-4 * near ? [] : [pin];
		});
	});
}

export const wordmark = thing({
	means:
		"Words as solid letters: a name, a title or a number to stand there, to hang on a wall or to be looked at from near by, in any of twelve typefaces and of whatever stuff",
	values: {
		words: {
			means:
				"what it says, in Latin letters, numbers and signs; \\n begins a new row",
			usual: "Opus 5.6",
			longest: 60,
		},
		font: {
			means:
				"how it is lettered: plain, with round ends, with fine serifs, with heavy ones, tall and narrow, by hand in one line, as code, as in films of the future, of square dots, as in comics, as in old books, or as sprayed on a crate",
			usual: "sans",
			of: fontNames,
		},
		weight: {
			means: "how bold it is: 0 as the typeface has it, -1 slim, 1 heavy",
			usual: 0,
			least: -1,
			most: 1,
		},
		letters: {
			means: "how high a capital letter is",
			usual: 0.2,
			least: 0.02,
			most: 3,
		},
		wide: {
			means:
				"how wide all of it may be: if it would be wider, all of it is made smaller",
			usual: 30,
			least: 0.1,
			most: 30,
		},
		depth: {
			means: "how deep it is, for how high a capital letter is",
			usual: 0.3,
			least: 0.03,
			most: 3,
		},
		edges: {
			means:
				"what its edges are like: sharp, cut off flat, a little round, or puffed up all over like a balloon",
			usual: "soft",
			of: ["sharp", "cut", "soft", "puffy"],
		},
		bevel: {
			means: "how much of its edges is taken off, 1 being usual",
			usual: 1,
			least: 0.2,
			most: 3,
		},
		stuff: { means: "what it is of", usual: "white-plastic", of: stuffs },
		sides: {
			means:
				"what its sides and its back are of, if not of the same: dark steel behind lit letters is a sign for the night",
			usual: "same",
			of: ["same", ...stuffs],
		},
		outline: {
			means:
				"what goes round the letters: nothing, a band round them behind, two of those, a rim on the edges of their front, a line in them along those, or a row of round studs or small lamps",
			usual: "none",
			of: trimNames,
		},
		outlineStuff: {
			means: "what that is of",
			usual: "black-steel",
			of: stuffs,
		},
		outlineWide: {
			means: "how broad that is, 1 being usual",
			usual: 1,
			least: 0.3,
			most: 2.5,
		},
		slant: {
			means: "how many degrees it leans to the right",
			usual: 0,
			least: -30,
			most: 30,
		},
		stretch: {
			means: "how wide its letters are drawn out, 1 being usual",
			usual: 1,
			least: 0.5,
			most: 2,
		},
		spacing: {
			means:
				"what is added between two letters, for how high one is; less than 0 brings them together, until they grow into one",
			usual: 0,
			least: -0.15,
			most: 1,
		},
		rows: {
			means: "how far its rows are from one another, 1 being usual",
			usual: 1,
			least: 0.7,
			most: 2,
		},
		align: {
			means: "where rows that are not as wide as the others begin",
			usual: "middle",
			of: aligns,
		},
		curve: {
			means:
				"how many degrees of a circle it goes along: up over it, or if it is less than 0 down under it",
			usual: 0,
			least: -180,
			most: 180,
		},
		on: {
			means:
				"what holds it: nothing, a block that it stands on, two rails behind it, a board with round corners, or one with round ends",
			usual: "none",
			of: ["none", "block", "rails", "board", "pill"],
		},
		support: {
			means:
				"what that is of: walnut for a block, steel for rails, black steel for a board, if natural",
			usual: "natural",
			of: supports,
		},
	},
	make(asked) {
		const { letters, wide, depth, edges, bevel, stuff, sides, on } = asked;
		const own: StuffName = sides === "same" ? stuff : sides;
		const { drawings, rows } = typeset(asked);
		const trim = trimmed(drawings, {
			trim: asked.outline as TrimName,
			much: asked.outlineWide,
			depth,
		});
		const [left, right] = endsOf(trim.whole, 0);
		const [low, high] = endsOf(trim.whole, 1);
		const isBoard = on === "board" || on === "pill";
		const beside = isBoard ? ROUND : on === "block" ? BESIDE : 0;
		const across = right - left + 2 * beside;
		/** Metres to one of its numbers. */
		const each = Math.min(letters, wide / across);
		const floor = isBoard ? ROUND : on === "block" ? BLOCK - SUNK : 0;
		const to = ([x, y]: Flat): Flat => [
			(x - middleOf(left, right)) * each,
			(y - low + floor) * each,
		];
		const thick = depth * each;
		/** What stands on something or hangs on it, and how far back its middle is. */
		const all = trim.holds.map((rings) => rings.map((ring) => ring.map(to)));
		const back = trim.back * each;

		const boxes: { name: string; stuff: StuffName; box: Solid }[] = [];
		const add = (name: string, stuff: StuffName, box: Solid) => {
			if (box.index.length) boxes.push({ name, stuff, box });
		};
		const box = solid();
		const front = own === stuff ? box : solid();
		// (A line would hang in the air over what is puffed up.)
		const isPuffy = edges === "puffy" && asked.outline !== "inline";
		const cut = edges === "cut";
		const lies = isBoard || trim.lies;
		const taken =
			edges === "sharp"
				? 0
				: Math.min(
						(isPuffy ? PUFF : BEVEL) * bevel,
						(trim.to - trim.from) * (isPuffy && !lies ? 0.5 : 0.4),
						isPuffy ? Infinity : trim.most,
					);
		for (const rings of drawings)
			raised(
				box,
				rings.map((ring) => ring.map(to)),
				[trim.from * each, trim.to * each],
				{
					bevel: taken * each,
					edges: isPuffy
						? { steps: 5, share: 0.9 }
						: // (Of a small round nobody sees whether it is one step or two.)
							{ cut, steps: bevel > 1.5 ? 2 : 1 },
					flush: lies,
					front,
				},
			);
		const [round, behind] = [solid(), solid()];
		trim.put(round, behind, { bevel: taken, cut, lies: isBoard });
		for (const it of [round, behind])
			bent(it, ([x, y, z]) => [...to([x, y]), z * each]);
		add("letters", stuff, front);
		if (front !== box) add("sides", own, box);
		add("outline", asked.outlineStuff, round);
		add("backing", stuff, behind);

		const natural = (usual: StuffName): StuffName =>
			asked.support === "natural" ? usual : asked.support;
		const span = across * each;
		if (isBoard) {
			const [plate, tall] = [solid(), (high - low + 2 * ROUND) * each];
			const deep = PLATE * each;
			const corner =
				on === "pill" ? 0.499 * Math.min(span, tall) : CORNER * each;
			const outline = cornered(span, tall, corner, on === "pill" ? 14 : 7)(0);
			raised(
				plate,
				[outline.map(({ at: [x, y] }): Flat => [x, y + tall / 2])],
				[-thick / 2 - deep, -thick / 2],
				{ bevel: 0.2 * deep },
			);
			add("board", natural("black-steel"), plate);
		}
		if (on === "block") {
			const [block, pins] = [solid(), solid()];
			const round = 0.03 * each;
			const deep = Math.max(thick + 2 * BESIDE * each, 0.5 * each);
			boxed(
				block,
				cornered(span, deep, 2 * round, 3),
				rounds(
					[
						[0, 0],
						[0, BLOCK * each, round],
						[-round, BLOCK * each],
					],
					2,
				),
			);
			add("block", natural("walnut"), block);
			const pin = Math.min(PIN * each, 0.6 * thick);
			const into = 0.5 * PIN * each;
			for (const { x, from, to } of pinsUnder(all, BLOCK * each, each))
				post(pins, [x, from - into, back], [x, to + into, back], [pin, pin], {
					sides: 8,
					bevel: 0,
				});
			add("pins", "steel", pins);
		}
		if (on === "rails") {
			const rails = solid();
			const bar = RAIL * each;
			const z = -thick / 2 - 0.4 * bar;
			const bars = (from: Flat, till: Flat) =>
				post(rails, [...from, z], [...till, z], [bar, bar], {
					sides: 8,
					bevel: 0,
				});
			const places: Flat[] = [];
			const many = asked.curve ? 24 : 1;
			for (const row of rows)
				for (const up of RAILS) {
					// (From the middle of the first letter, or nearly, to that of the last.)
					const at = (t: number) => to(row(0.03 + 0.94 * t, up));
					for (let i = 0; i < many; i++) bars(at(i / many), at((i + 1) / many));
					places.push(...Array.from({ length: 400 }, (_, i) => at(i / 399)));
				}
			// What no rail goes behind, as the dot of an i, is held by a bar from the nearest.
			for (const drawing of all) {
				if (places.some((place) => covers(drawing, place))) continue;
				const x = middleOf(...endsOf([drawing], 0));
				const heights = heightsAt(drawing, x).toSorted((a, b) => a - b);
				const own: Flat = [x, middleOf(heights[0]!, heights[1]!)];
				const far = ([a, b]: Flat) => Math.hypot(a - own[0], b - own[1]);
				bars(
					places.reduce((a, b) => (far(b) < far(a) ? b : a)),
					own,
				);
			}
			add("rails", natural("steel"), rails);
		}

		// (Rails along a circle may go further down than the letters before them.)
		const under = Math.min(
			...boxes.map(({ box: { position } }) =>
				position.reduce((a, b, i) => (i % 3 === 1 ? Math.min(a, b) : a), 0),
			),
		);
		const parts: Part[] = boxes.map(({ name, stuff, box }) => {
			box.position = box.position.map((v, i) => (i % 3 === 1 ? v - under : v));
			return { name, stuff, shape: meshOf(box) };
		});

		/** The outermost place to either side, where a hand has it. */
		const palm = (way: 1 | -1) => {
			if (isBoard)
				return [
					(way * span) / 2,
					((high - low + 2 * ROUND) * each) / 2,
					-thick / 2 - (PLATE * each) / 2,
				] as const;
			if (on === "block")
				return [(way * span) / 2, (BLOCK * each) / 2, 0] as const;
			const [x, y] = all
				.flat(2)
				.reduce((a, b) => (b[0] * way > a[0] * way ? b : a));
			return [x, y - under, back] as const;
		};
		return {
			parts,
			grips: {
				both: {
					left: { palm: palm(1), into: [-1, 0, 0] },
					right: { palm: palm(-1), into: [1, 0, 0] },
				},
			},
		};
	},
});
