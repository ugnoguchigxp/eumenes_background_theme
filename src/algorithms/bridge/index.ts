/**
 * A bridge from a few values: of cut stone, of brick, of iron, a red one of wood, a white one of steps, one of today, or one
 * that goes up for ships. It goes along x about its middle, its ends lie at y = 0, and +z is a side of it. Numbers alone.
 */
import {
	type Built,
	built,
	board,
	type Of,
	type P,
	type Rgb,
} from "../house/pieces";
import { seeded } from "../limits";
import type { V } from "../vector";
import { type Deck, deckOf, HALF, LANDS } from "./deck";
import { band, face, own, places, post, rod } from "./pieces";
import { painted, railed } from "./rails";
import {
	type BridgeName,
	type BridgeStyle,
	bridgeStyles,
	type Paint,
	type Rail,
	type Stuff,
} from "./styles";

export { type Deck, deckOf, HALF, LANDS, roomUnder } from "./deck";
export {
	type BridgeName,
	bridgeNames,
	bridgeStyles,
	opens,
	type Paint,
	paints,
	type Rail,
	rails,
} from "./styles";

export type BridgeAsked = {
	style: BridgeName;
	/** Metres of water under it, from bank to bank. */
	span: number;
	/** How round it is: from 0, flat, to 1, as round as one can still walk over. */
	round: number;
	/** What it has as such bridges do, if it is not said. */
	rail?: Rail;
	paint?: Paint;
	/** Metres from its ends down to the water, and to the bed under that. */
	water: number;
	bed: number;
};
/** Metres past the water at which something may stand right beside its end, the best first: on the right bank, one that is drawn up has its gate there, and arms that reach back over it. */
export const besides = (style: BridgeName, side: -1 | 1) =>
	bridgeStyles[style].carried === "draw" && side > 0
		? [2.9, 3.1, 3.3]
		: [0.9, 0.7, 1.1, 0.5, 1.3, 0.3, 1.5];
/** A piece that goes up: turned about a line across the bridge through `at`, so many radians to the left at the most as seen from +z. `hangs`: it is taken along and stays upright, as what hangs from a place that is `at` from such a line. */
export type Moves = {
	shape: Built;
	at: P;
	most: number;
	hangs?: true;
};
export type Bridge = {
	deck: Deck;
	/** All that stays where it is, and what goes up, if it opens. */
	shape: Built;
	moves: readonly Moves[];
	/** What stands beside it higher than its rail: a gate's posts. */
	posts: readonly { at: P; round: number; high: number }[];
};

/** So far from the edge is the middle line of what one holds on to. */
const EDGE = 0.14;
/** How far a leaf goes up, in radians. */
const UP = 1.22;

type Making = {
	out: Built;
	deck: Deck;
	style: BridgeStyle;
	paint: Paint;
	water: number;
	bed: number;
	of(stuff: Stuff, k?: number): Of;
};
/** How high it is without its steps. */
const smoothOf = ({ high, long, at }: Deck) => {
	const foot = at(long);
	return (x: number) =>
		foot + high * (1 - Math.min(1, Math.abs(x) / long) ** 2);
};

type Ring = Record<"in" | "out", P>;
/** Of stone: a round opening from bank to bank, its stones round it, and what is over them filled up. */
function vault(it: Making) {
	const { out, deck, style, water, bed, of } = it;
	const top = smoothOf(deck);
	const { long, bank, edges, high } = deck;
	const across = bank - 0.12;
	// (It springs a little over the water, and its crown is as high as the way over it lets it be.)
	const spring = -water + 0.12;
	const rise = deck.under - spring;
	const arch = (x: number) =>
		spring + rise * Math.sqrt(Math.max(0, 1 - (x / across) ** 2));
	const body = of(style.body, 1);
	const angles = Array.from({ length: 25 }, (_, k) => (Math.PI * k) / 24);
	const inner = angles.map((a) => -across * Math.cos(a));
	for (const side of [-1, 1]) {
		const z = side * HALF;
		const seen = (a: number, b: number, low: (x: number) => number) => {
			const four: [V, V, V, V] = [
				[a, low(a), z],
				[b, low(b), z],
				[b, top(b), z],
				[a, top(a), z],
			];
			const [p, q, r, s] = four;
			face(out, side > 0 ? four : [q, p, s, r], body);
		};
		for (let i = 1; i < inner.length; i++) seen(inner[i - 1]!, inner[i]!, arch);
		for (const [from, to] of [
			[-long, -across],
			[across, long],
		] as const) {
			const xs = places(from, to, 0.5);
			for (let i = 1; i < xs.length; i++) seen(xs[i - 1]!, xs[i]!, () => -bed);
		}
		// The stones of its ring, each a little out of the wall.
		const many = 2 * Math.round((across + rise) * 1.7) + 1;
		const thick = 0.34;
		const [near, out_] = [z, z + side * 0.05];
		for (let k = 0; k < many; k++) {
			const [p, q] = [k, k + 1].map((n) => {
				const a = (Math.PI * (n + (n === k ? 0.02 : -0.02))) / many;
				const [c, s] = [-Math.cos(a), Math.sin(a)];
				const far = Math.hypot(c / across, s / rise);
				const [nx, ny] = [c / across / far, s / rise / far];
				const [x, y] = [across * c, spring + rise * s];
				return {
					in: [x, y] as P,
					out: [x + nx * thick, y + ny * thick] as P,
				};
			}) as [Ring, Ring];
			const at = ([x, y]: P, z: number): V => [x, y, z];
			const own = of(style.ring ?? style.body, 3 + k * 5);
			const lit: Of = {
				...own,
				tint: own.tint.map((c) => c * (0.94 + 0.03 * ((k * 5) % 5))) as never,
			};
			const quad = (four: [V, V, V, V]) => {
				const [a, b, c, d] = four;
				face(out, side > 0 ? four : [b, a, d, c], lit);
			};
			quad([at(p.in, out_), at(q.in, out_), at(q.out, out_), at(p.out, out_)]);
			quad([
				at(p.out, out_),
				at(q.out, out_),
				at(q.out, near),
				at(p.out, near),
			]);
			quad([at(p.in, near), at(q.in, near), at(q.in, out_), at(p.in, out_)]);
		}
	}
	// Under it: the vault itself, and the walls that it springs from.
	const soffit = [
		[-across, -bed] as P,
		...inner.map((x): P => [x, arch(x)]),
		[across, -bed] as P,
	];
	for (let i = 1; i < soffit.length; i++) {
		const [[a, p], [b, q]] = [soffit[i - 1]!, soffit[i]!];
		face(
			out,
			[
				[a, p, -HALF],
				[b, q, -HALF],
				[b, q, HALF],
				[a, p, HALF],
			],
			body,
		);
	}
	// What one walks on.
	const deckOwn = of(style.deck, 60);
	if (!edges.length)
		band(
			out,
			places(-long, long),
			(x) => top(x) - 0.05,
			top,
			[-HALF, HALF],
			deckOwn,
			"fbd",
		);
	for (const [k, edge] of edges.entries()) {
		const rise = high / edges.length;
		const lit = 0.95 + 0.04 * (k % 3);
		const next = edges[k + 1];
		// (A step goes on a little under the one above it, and no further: under that is the opening.)
		for (const [from, to] of next === undefined
			? [[-edge, edge]]
			: [
					[-edge, 0.06 - next],
					[next - 0.06, edge],
				])
			board(
				out,
				own,
				[from!, k * rise - 0.09, 0.02 - HALF],
				[to!, (k + 1) * rise + top(long), HALF - 0.02],
				{
					...deckOwn,
					tint: deckOwn.tint.map((c) => c * lit) as never,
					seed: k * 9,
				},
				{ but: "d", laid: true },
			);
	}
	// A band of stone at the foot of the rail hides where the one goes over into the other.
	for (const side of [-1, 1])
		band(
			out,
			places(-long, long),
			(x) => top(x) - 0.2,
			(x) => top(x) + 0.06,
			side > 0 ? [HALF - 0.2, HALF + 0.07] : [-HALF - 0.07, -HALF + 0.2],
			of(style.ring ?? style.body, 90),
			"d",
		);
}

/** The ends of a bridge that is not of stone: a block on either bank that it lies on. */
function ends({ out, deck, bed, of }: Making, stuff: Stuff, far = LANDS) {
	for (const side of [-1, 1]) {
		const [a, b] = [side * deck.bank, side * (deck.bank + far)];
		band(
			out,
			places(Math.min(a, b), Math.max(a, b), 0.5),
			() => -bed,
			(x) => deck.at(x) - 0.12,
			[-HALF - 0.05, HALF + 0.05],
			of(stuff, 70 + side),
			"d",
		);
	}
}
/** Boards or a slab to walk on, over the edge by a little. */
function decking(
	{ out, deck, style, of }: Making,
	[from, to]: P,
	thick: number,
	into = out,
) {
	band(
		into,
		places(from, to),
		(x) => deck.at(x) - thick,
		deck.at,
		[-HALF, HALF],
		of(style.deck, 60),
	);
}

const cutStone: Stuff = { stuff: "ashlar", tint: [0.52, 0.5, 0.45] };
/** Iron bows from bank to bank, and upright bars from them to the deck. */
function ribs(it: Making) {
	const { out, deck, style, paint, water, of } = it;
	ends(it, cutStone);
	decking(it, [-deck.long, deck.long], 0.09);
	const { stuff, tint } = painted(style.body, paint);
	const iron = of({ stuff, tint }, 5);
	const across = deck.bank;
	const spring = -water + 0.3;
	const rise = deck.under + 0.08 - spring;
	const arch = (x: number) =>
		spring + rise * Math.sqrt(Math.max(0, 1 - (x / across) ** 2)) ** 1.3;
	for (const z of [-HALF + 0.12, 0, HALF - 0.12]) {
		const xs = Array.from(
			{ length: 21 },
			(_, k) => -across * Math.cos((Math.PI * k) / 20),
		);
		band(
			out,
			xs,
			(x) => arch(x) - 0.09,
			(x) => arch(x) + 0.09,
			[z - 0.04, z + 0.04],
			iron,
			"e",
		);
		band(
			out,
			places(-across, across),
			(x) => deck.at(x) - 0.27,
			(x) => deck.at(x) - 0.09,
			[z - 0.05, z + 0.05],
			iron,
			"te",
		);
		const many = Math.round((2 * across) / 0.42);
		for (let k = 1; k < many; k++) {
			const x = -across + (2 * across * k) / many;
			const [low, top] = [arch(x) + 0.05, deck.at(x) - 0.25];
			if (top - low > 0.08) post(out, [x, z], low, top, 0.035, iron, "td");
		}
	}
}
/** Posts in the water with beams over them, bent as the way over it is. */
function beams(it: Making) {
	const { out, deck, style, paint, water, bed, of } = it;
	ends(it, cutStone, LANDS - 0.5);
	decking(it, [-deck.long, deck.long], 0.07);
	const { stuff, tint } = painted(style.body, paint);
	const wood = (k: number) => of({ stuff, tint }, k);
	const from = places(-deck.bank - 0.4, deck.bank + 0.4);
	for (const [k, z] of [-HALF + 0.14, 0, HALF - 0.14].entries())
		band(
			out,
			from,
			(x) => deck.at(x) - 0.3,
			(x) => deck.at(x) - 0.07,
			[z - 0.09, z + 0.09],
			wood(k),
			"te",
		);
	// (A ship has room between the two rows of them.)
	const away = Math.max(1.15, deck.bank * 0.62);
	for (const side of [-1, 1]) {
		const x = side * away;
		const top = deck.at(x) - 0.3;
		board(
			out,
			own,
			[x - 0.11, top - 0.2, -HALF - 0.16],
			[x + 0.11, top, HALF + 0.16],
			wood(9 + side),
		);
		const tie = (top - water) / 2;
		board(
			out,
			own,
			[x - 0.045, tie - 0.08, -HALF - 0.05],
			[x + 0.045, tie + 0.08, HALF + 0.05],
			wood(12 + side),
		);
		for (const z of [-HALF + 0.2, HALF - 0.2])
			rod(
				out,
				[x + side * 0.12, -bed, z * 1.08],
				[x, top - 0.1, z],
				0.19,
				0.19,
				wood(15 + side),
			);
	}
}
/** One slab from bank to bank, thicker along its edges. */
function girder(it: Making) {
	const { out, deck, style, of } = it;
	const { long } = deck;
	ends(it, style.body);
	decking(it, [-long, long], 0.2);
	for (const side of [-1, 1])
		band(
			out,
			places(-long, long),
			(x) => deck.at(x) - 0.34,
			(x) => deck.at(x) + 0.1,
			side > 0 ? [HALF - 0.04, HALF + 0.1] : [-HALF - 0.1, -HALF + 0.04],
			of(style.body, 6),
		);
}
/** A leaf of steel or of boards, with beams under it, from where it is hung to its end. */
function leaf(it: Making, out: Built, [from, to]: P) {
	const { deck, style, paint, of } = it;
	decking(it, [from, to], 0.1, out);
	const { stuff, tint } = painted(style.body, paint);
	for (const z of [-HALF + 0.05, 0, HALF - 0.05])
		band(
			out,
			places(from + 0.02, to - 0.02),
			(x) => deck.at(x) - (style.carried === "leaves" ? 0.34 : 0.28),
			(x) => deck.at(x) - 0.1,
			[z - 0.05, z + 0.05],
			of({ stuff, tint }, 7),
			"t",
		);
}

/** A bridge. The same values and seed make the same. */
export function bridge(asked: BridgeAsked, seed: number): Bridge {
	seeded(seed);
	const { style: name, span, water, bed } = asked;
	const style: BridgeStyle = bridgeStyles[name];
	const rail = asked.rail ?? style.rail;
	const paint = asked.paint ?? style.paint;
	const deck = deckOf(name, span, asked.round);
	const out = built();
	const it: Making = {
		out,
		deck,
		style,
		paint,
		water,
		bed,
		of: ({ stuff, tint }, k = 0) => ({
			stuff,
			tint: tint as Rgb,
			seed: (seed * 31 + k * 17) % 256,
		}),
	};
	const { long, bank } = deck;
	const top = smoothOf(deck);
	const [line, whole] = [HALF - EDGE, [true, true] as const];
	const rails = (
		into: Built,
		range: P,
		closed: readonly [boolean, boolean] = whole,
	) => {
		for (const side of [-1, 1])
			railed(
				into,
				rail,
				style,
				paint,
				range,
				top,
				side * line,
				closed,
				seed + side,
			);
	};
	const moves: Moves[] = [];
	const posts: { at: P; round: number; high: number }[] = [];
	const { carried } = style;
	const end = long - 0.12;
	if (carried === "leaves") {
		ends(it, { stuff: "concrete", tint: [0.54, 0.54, 0.52] });
		const hung = bank + 0.02;
		for (const side of [-1, 1]) {
			const shape = built();
			const range = ([a, b]: P): P => (side < 0 ? [a, b] : [-b, -a]);
			leaf(it, shape, range([-hung, -0.012]));
			rails(shape, range([-hung + 0.08, -0.05]), [false, false]);
			moves.push({
				shape,
				at: [side * hung, top(hung) - 0.16],
				most: -side * UP,
			});
			decking(it, range([-long, -hung - 0.02]), 0.2);
			rails(out, range([-end, -hung - 0.06]));
		}
	} else if (carried === "draw") {
		ends(it, cutStone);
		// It is hung on the right bank, under a gate, and drawn up by two arms over that.
		const hung = bank + 0.06;
		const shape = built();
		leaf(it, shape, [-bank - 0.08, hung]);
		rails(shape, [-bank, hung - 0.1], [false, false]);
		moves.push({ shape, at: [hung, top(hung) - 0.12], most: -UP });
		decking(it, [hung + 0.02, long], 0.2);
		decking(it, [-long, -bank - 0.1], 0.2);
		rails(out, [hung + 0.62, end], [false, true]);
		rails(out, [-end, -bank - 0.14]);
		const wood = it.of(painted(style.body, paint), 4);
		const [gate, tall, side] = [hung + 0.34, 3.5, HALF + 0.13] as const;
		for (const z of [-side, side]) {
			post(out, [gate, z], -bed, tall, 0.24, wood);
			rod(out, [gate + 1.1, -0.2, z], [gate + 0.05, 2.3, z], 0.13, 0.13, wood);
			posts.push({ at: [gate, z], round: 0.14, high: tall });
		}
		board(
			out,
			own,
			[gate - 0.13, tall - 0.62, -side],
			[gate + 0.13, tall - 0.36, side],
			wood,
		);
		const reach = Math.min(0.8 * span, 3.6);
		const back = 2.1;
		const pivot: P = [gate, tall + 0.12];
		const [arms, chains] = [built(), built()];
		for (const z of [-side, side]) {
			rod(
				arms,
				[gate - reach - 0.1, pivot[1], z],
				[gate + back, pivot[1], z],
				0.16,
				0.22,
				wood,
			);
			const low = hung - reach;
			rod(
				chains,
				[low, top(low) - 0.05, z],
				[gate - reach, pivot[1] - 0.06, z],
				0.035,
				0.035,
				{ stuff: "iron", tint: [0.24, 0.24, 0.245] },
			);
		}
		for (const [x, w, h] of [
			[-reach, 0.13, 0.16],
			[-reach / 2, 0.1, 0.12],
			[back - 0.25, 0.5, 0.44],
		] as const)
			board(
				arms,
				own,
				[gate + x - w / 2, pivot[1] - h / 2, -side],
				[gate + x + w / 2, pivot[1] + h / 2, side],
				wood,
			);
		moves.push({ shape: arms, at: pivot, most: -UP });
		moves.push({ shape: chains, at: [-reach, 0], most: -UP, hangs: true });
	} else {
		({ vault, ribs, beams, girder })[carried](it);
		rails(out, [-end, end]);
	}
	return {
		deck,
		shape: out,
		moves,
		posts,
	};
}
