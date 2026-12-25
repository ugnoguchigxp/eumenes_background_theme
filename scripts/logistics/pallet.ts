/**
 * A wooden pallet that a fork gets into from every side, and cartons stacked on it. Metres, +y up, from the
 * middle of its underside.
 */
import { randomOf } from "../../src/algorithms/random";
import { stuffs } from "../../src/algorithms/works";
import { Stuff } from "../../src/parts/models/read";
import type { V } from "../../src/parts/vector";
import type { Joint } from "../models/standard";
import { cornersOf, side, type Block, type Parted } from "./blocks";

export const pallet = {
	wide: 1.1,
	high: 0.144,
	/** Boards are so thick, */
	board: 0.022,
	/** and the blocks between them so wide, as are the boards they are nailed to. */
	block: 0.14,
	/** What lies on it, before a program draws it out: as wide, and as high. */
	goods: { wide: 1.05, high: 1, layers: 3 },
} as const;
/** How far over its underside the forks take hold of it, coming along z: there the boards across lie on them. */
export const held = pallet.high - 2 * pallet.board;

export const joints: readonly Joint[] = [
	{ name: "pallet", at: [0, 0, 0] },
	// (Drawn out from here, the goods still stand on the boards.)
	{ name: "goods", at: [0, pallet.high, 0], on: "pallet" },
];

/** The wood: boards along z, three across under them, nine blocks, and three boards along z on the floor. */
export function wood(): Parted {
	const { wide, high, board, block } = pallet;
	const [half, random] = [wide / 2, randomOf(4, 0)];
	const blocks: (Block & { grain: 0 | 2 })[] = [];
	/** `x` and `z`: its middle. A saw is no closer than a few millimetres. */
	const put = (
		grain: 0 | 2,
		[x, z]: readonly [number, number],
		[w, d]: readonly [number, number],
		[from, to]: readonly [number, number],
		hidden: readonly number[] = [],
	) =>
		blocks.push({
			low: [x - w / 2, from, z - d / 2],
			high: [x + w / 2, to, z + d / 2],
			edge: 0,
			hidden,
			grain,
		});
	const [broad, many] = [0.1, 8];
	for (let i = 0; i < many; i++) {
		const x = -half + broad / 2 + ((wide - broad) * i) / (many - 1);
		const short = random() * 0.004;
		put(2, [x, 0], [broad, wide - short], [high - board, high]);
	}
	const rows = [-half + block / 2, 0, half - block / 2];
	const ends = [side(1, false), side(1, true)];
	const long = wide - 0.003;
	const post = block - 0.004;
	for (const at of rows) {
		put(0, [0, at], [long, block], [high - 2 * board, high - board]);
		put(2, [at, 0], [block, long], [0, board]);
		for (const z of rows)
			put(2, [at, z], [post, post], [board, high - 2 * board], ends);
	}
	const { of, open, ...shape } = cornersOf(blocks, 0.4);
	const seeds = blocks.map(() => Math.floor(random() * 90));
	const shades = blocks.map(() => 1.2 + 0.2 * random());
	const [look, grain]: [number[], number[]] = [[], []];
	for (const [i, nth] of of.entries()) {
		const at = shape.position.subarray(i * 3, i * 3 + 3);
		const { grain: along, low } = blocks[nth]!;
		const facing = shape.normal.subarray(i * 3, i * 3 + 3);
		look.push(stuffs.indexOf("plank"), shades[nth]!, seeds[nth]!, open[i]!);
		// (Where it was sawn across one sees the ends of the grain, and no lines.)
		const [up, across] = [at[1]! - low[1], at[2 - along]! - low[2 - along]!];
		if (facing[along]) grain.push(up, across);
		else grain.push(at[along]!, facing[1] ? across : up);
	}
	return {
		...shape,
		extra: {
			look: { size: 4, data: Float32Array.from(look) },
			grain: { size: 2, data: Float32Array.from(grain) },
		},
	};
}

/** Cartons, six to a layer, each layer laid across the one under it, taped along the middle. (Card is as dull as rubber.) */
export function cartons(): Parted {
	const { goods, high } = pallet;
	const random = randomOf(9, 0);
	const [tall, gap] = [goods.high / goods.layers, 0.004];
	const blocks: Block[] = [];
	const paints: V[] = [];
	const stuff: number[] = [];
	const put = (block: Block, paint: V, of: number) => {
		blocks.push(block);
		paints.push(paint);
		stuff.push(of);
	};
	for (let layer = 0; layer < goods.layers; layer++)
		for (let i = 0; i < 3; i++)
			for (let j = 0; j < 2; j++) {
				/** The axes its short and its long side lie along. */
				const [a, b] = layer % 2 ? [2, 0] : [0, 2];
				const [short, long] = [goods.wide / 3, goods.wide / 2];
				const off = () => (random() - 0.5) * 0.006;
				const low: [number, number, number] = [0, high + tall * layer, 0];
				low[a] = -goods.wide / 2 + short * i + gap / 2 + off();
				low[b] = -goods.wide / 2 + long * j + gap / 2 + off();
				const top: [number, number, number] = [0, low[1] + tall - 0.002, 0];
				top[a] = low[a]! + short - gap;
				top[b] = low[b]! + long - gap;
				const inner = [side(b, j === 0)];
				if (i > 0) inner.push(side(a, false));
				if (i < 2) inner.push(side(a, true));
				if (layer) inner.push(side(1, false));
				if (layer < goods.layers - 1) inner.push(side(1, true));
				const pale = 0.94 + 0.1 * random();
				put(
					{ low, high: top, edge: 0.005, hidden: inner },
					[0.58 * pale, 0.51 * pale, 0.43 * pale],
					Stuff.rubber,
				);
				// The tape: over the lid where one sees it, and a hand down the end that looks out.
				const middle = (low[a]! + top[a]!) / 2;
				const strip = (
					shown: number,
					from: number,
					to: number,
					y0: number,
					y1: number,
				) => {
					const [p, q]: [number[], number[]] = [
						[0, y0, 0],
						[0, y1, 0],
					];
					[p[a], q[a]] = [middle - 0.025, middle + 0.025];
					[p[b], q[b]] = [from, to];
					put(
						{
							low: p as never,
							high: q as never,
							edge: 0,
							// (So thin that only its outside shows.)
							hidden: [0, 1, 2, 3, 4, 5].filter((face) => face !== shown),
						},
						[0.5, 0.45, 0.38],
						Stuff.plastic,
					);
				};
				const out = j ? top[b]! : low[b]!;
				const thin = 0.0012;
				if (layer === goods.layers - 1)
					strip(side(1, true), low[b]!, top[b]!, top[1] - 0.001, top[1] + thin);
				strip(
					side(b, j === 1),
					j ? out - 0.001 : out - thin,
					j ? out + thin : out + 0.001,
					top[1] - 0.075,
					top[1] - 0.004,
				);
			}
	// (What one would see between them if there were only their outsides.)
	const [deep, foot] = [goods.wide / 2 - 0.012, high + 0.004];
	put(
		{
			low: [-deep, foot, -deep],
			high: [deep, high + goods.high - 0.012, deep],
			edge: 0,
			hidden: [side(1, false)],
		},
		[0.16, 0.135, 0.11],
		Stuff.rubber,
	);
	const { of, open, ...shape } = cornersOf(blocks, 0.4);
	const [paint, look]: [number[], number[]] = [[], []];
	for (const [i, nth] of of.entries()) {
		paint.push(...paints[nth]!, 0);
		look.push(stuff[nth]!, open[i]!, 0, 0);
	}
	return {
		...shape,
		extra: {
			aPaint: { size: 4, data: Float32Array.from(paint) },
			aLook: { size: 4, data: Float32Array.from(look) },
		},
	};
}
