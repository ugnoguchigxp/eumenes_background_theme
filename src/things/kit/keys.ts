/** Keyboards such as computers have, and what is moved about beside them. */
import {
	block,
	boxed,
	cornered,
	plate,
	rounds,
	type V,
} from "../../algorithms/solid";
import type { StuffName } from "../../parts/household/kinds";
import { cord, type Heap, patch } from "./heap";
import { inOrder, moved, type To } from "./soft";

/** The rows from the far one on: how broad each key is, in those that have a letter. The last has room at both its ends. */
const ROWS = [
	[...Array.from({ length: 13 }, () => 1), 1.5],
	[1.5, ...Array.from({ length: 13 }, () => 1)],
	[1.75, ...Array.from({ length: 11 }, () => 1), 1.75],
	[2.25, ...Array.from({ length: 10 }, () => 1), 2.25],
	[1, 1.5, 7, 1.5, 1],
] as const;
const ACROSS = 14.5;
const PAD = 3;
/** Between those and the numbers beside them. */
const GAP = 0.4;
/** Metres from one key to the next, as fingers have it. */
const EACH = 0.019;
const HIGH = 0.0085;

/** So broad is a key, if all of them have to go into so much. */
export const keyOf = (room: number, pad = false) =>
	Math.min(EACH, room / (ACROSS + (pad ? GAP + PAD : 0)));
/** How much room all the keys take, each so broad: from side to side, and from the far row to the near one. */
export const keysOf = (each: number, pad = false) =>
	[each * (ACROSS + (pad ? GAP + PAD : 0)), each * ROWS.length] as const;

/** The keys, about the middle of what they lie on, which is at y = 0: whoever writes sits ahead of them. */
export function keys(
	into: Heap,
	{
		stuff,
		others = stuff,
		each,
		pad = false,
	}: {
		stuff: StuffName;
		/** What those are of that have no letter. */
		others?: StuffName;
		each: number;
		/** Whether there are numbers beside them. */
		pad?: boolean;
	},
	to: To,
) {
	const [wide, deep] = keysOf(each, pad);
	const [x, z] = [-wide / 2, -deep / 2];
	/** A key is a little smaller at its top. */
	const key = (own: StuffName, from: number, broad: number, row: number) => {
		const half = [(broad * each) / 2 - 0.0009, each / 2 - 0.0009] as const;
		into.moved(
			() =>
				block(
					into.of(own, `${own}-keys`),
					[-half[0], 0, -half[1]],
					[half[0], HIGH, half[1]],
					0,
					["-y"],
				),
			inOrder(
				([a, b, c]) => {
					const less = (0.0024 * b) / HIGH;
					return [
						a * (1 - less / half[0]),
						b,
						c * (1 - less / half[1]) - less * 0.3,
					];
				},
				moved(x + (from + broad / 2) * each, 0, z + (row + 0.5) * each),
				to,
			),
		);
	};
	for (const [row, all] of ROWS.entries()) {
		let from = (ACROSS - all.reduce((sum, broad) => sum + broad, 0)) / 2;
		for (const broad of all) {
			key(broad === 1 || broad === 7 ? stuff : others, from, broad, row);
			from += broad;
		}
	}
	if (!pad) return;
	const from = ACROSS + GAP;
	for (let row = 0; row < 4; row++)
		for (let i = 0; i < PAD; i++) key(stuff, from + i, 1, row);
	key(stuff, from, 2, 4);
	key(others, from + 2, 1, 4);
}

/** The slope of a board of keys, from its near edge to its far one. */
const [NEAR, FAR] = [0.016, 0.034];
/** A keyboard of its own, about its middle, on the desk. Gives how wide and how deep it is. */
export function keyboard(
	into: Heap,
	{
		stuff,
		well,
		pad = false,
		...own
	}: {
		stuff: StuffName;
		/** What is between its keys. */
		well: StuffName;
		keys: StuffName;
		others?: StuffName;
		pad?: boolean;
	},
	to: To,
) {
	const [across, along] = keysOf(EACH, pad);
	const [wide, deep] = [across + 0.034, along + 0.03];
	const z = deep / 2;
	into.moved(
		() =>
			plate(
				into.of(stuff),
				[
					[-z, 0],
					[z, 0],
					[z, NEAR - 0.003],
					[z - 0.003, NEAR],
					[-z + 0.004, FAR],
					[-z, FAR - 0.004],
				],
				"x",
				[-wide / 2, wide / 2],
				10,
			),
		to,
	);
	const lies = inOrder(sloped([z, NEAR], [-z, FAR]), to);
	dark(into, well, [across, along], lies);
	keys(
		into,
		{
			stuff: own.keys,
			...(own.others && { others: own.others }),
			each: EACH,
			pad,
		},
		lies,
	);
	return [wide, deep] as const;
}
/** The dark between keys: what they lie on is seen no more. */
export const dark = (
	into: Heap,
	stuff: StuffName,
	[wide, deep]: readonly [number, number],
	to: To,
) => {
	const [x, z] = [wide / 2 + 0.002, deep / 2 + 0.002];
	into.moved(
		() => patch(into.of(stuff), [-x, -z], [x, z], 0.0008),
		inOrder(([a, b, c]) => [a, c, -b], to),
	);
};
/** What lies about the middle of a floor lies about that of a slope, from its near edge, as [z, y], to its far one. */
export const sloped = (
	[z, y]: readonly [number, number],
	[far, up]: readonly [number, number],
): To => {
	const long = Math.hypot(z - far, up - y);
	const [c, s] = [(z - far) / long, (up - y) / long];
	return ([p, q, r]) => [
		p,
		(y + up) / 2 + q * c - r * s,
		(z + far) / 2 + q * s + r * c,
	];
};

/** What an arrow on the screen goes along with: a block with one button, or round as a coin; and its cord, from place to place on the desk. */
export function mouse(
	into: Heap,
	{
		stuff,
		other,
		isRound,
		to: [x, z],
		tail,
	}: {
		stuff: StuffName;
		other: StuffName;
		isRound: boolean;
		to: readonly [x: number, z: number];
		tail: readonly V[];
	},
) {
	const [wide, long, high] = isRound
		? [0.076, 0.08, 0.026]
		: [0.06, 0.092, 0.03];
	into.moved(
		() =>
			boxed(
				into.of(stuff),
				cornered(wide, long, isRound ? 0.036 : 0.007, isRound ? 3 : 1),
				rounds(
					isRound
						? [
								[-0.004, 0],
								[0, 0.008, 0.006],
								[-0.006, high * 0.86, 0.02],
								[-0.024, high],
							]
						: [
								[-0.002, 0],
								[0, 0.003],
								[-0.003, high, 0.004],
								[-0.012, high],
							],
					isRound ? 2 : 1,
				),
			),
		moved(x, 0, z),
	);
	// Its button, at the end that is away from the hand.
	const half = isRound ? 0.017 : 0.019;
	block(
		into.of(other),
		[x - half, high - 0.004, z - long * (isRound ? 0.32 : 0.38)],
		[x + half, high + 0.0014, z - long * (isRound ? 0.04 : 0.06)],
		0.001,
		["-y"],
	);
	cord(
		into.of(other, "cords"),
		[[x, 0.008, z - long / 2 + 0.004], ...tail],
		0.004,
	);
}
