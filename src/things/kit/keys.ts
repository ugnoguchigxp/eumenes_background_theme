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

/** A key: how far from the left and from the far side it begins, how broad and how deep it is, all in keys, and whether it has no letter. */
export type Key = readonly [
	from: number,
	far: number,
	broad: number,
	deep: number,
	isOther?: boolean,
];
/** Rows of keys from the far one on, by how broad each key is: those with a letter are 1. They begin at `from`, and `far`. */
export const rowsOf = (
	rows: readonly (readonly number[])[],
	[from, far]: readonly [number, number] = [0, 0],
): Key[] =>
	rows.flatMap((row, i) => {
		let at = from;
		return row.map((broad): Key => {
			at += broad;
			// (The one that is as broad as a hand is what is between two words.)
			return [at - broad, far + i, broad, 1, broad !== 1 && broad < 5];
		});
	});
const ones = (many: number) => Array.from({ length: many }, () => 1);
/** Those of the first computers. The last row has room at both its ends. */
const OLD = [
	...rowsOf([
		[...ones(13), 1.5],
		[1.5, ...ones(13)],
		[1.75, ...ones(11), 1.75],
		[2.25, ...ones(10), 2.25],
	]),
	...rowsOf([[1, 1.5, 7, 1.5, 1]], [1.25, 4]),
];
const ACROSS = 14.5;
const PAD = 3;
/** Between those and the numbers beside them. */
const GAP = 0.4;
const BESIDE: readonly Key[] = [
	...rowsOf(
		Array.from({ length: 4 }, () => ones(PAD)),
		[ACROSS + GAP, 0],
	),
	[ACROSS + GAP, 4, 2, 1],
	[ACROSS + GAP + 2, 4, 1, 1, true],
];
/** Those of a computer that is folded up: one row more at the far side, so deep, and at the near one the four that lead up, down and aside. */
export const foldedKeys = (least = 1): Key[] => [
	...ones(14).map((_, i): Key => [(i * ACROSS) / 14, 0, ACROSS / 14, least]),
	...rowsOf(
		[
			[...ones(13), 1.5],
			[1.5, ...ones(13)],
			[1.75, ...ones(11), 1.75],
			[2.25, ...ones(10), 2.25],
			[1, 1, 1, 1.25, 5, 1.25, 1],
		],
		[0, least],
	),
	...[0, 1, 2].map((i): Key => [ACROSS - 3 + i, 4.5 + least, 1, 0.5]),
	[ACROSS - 2, 4 + least, 1, 0.5],
];
/** Metres from one key to the next, as fingers have it. */
export const EACH = 0.019;
const HIGH = 0.0085;

/** So broad is a key, if all of them have to go into so much. */
export const keyOf = (room: number, pad = false) =>
	Math.min(EACH, room / (ACROSS + (pad ? GAP + PAD : 0)));
/** How much room keys take, each so broad: from side to side, and from the far row to the near one. */
export const roomOf = (all: readonly Key[], each: number) =>
	[
		each * Math.max(...all.map(([from, , broad]) => from + broad)),
		each * Math.max(...all.map(([, far, , deep]) => far + deep)),
	] as const;
const oldKeys = (pad: boolean) => (pad ? [...OLD, ...BESIDE] : OLD);
export const keysOf = (each: number, pad = false) => roomOf(oldKeys(pad), each);

/** Keys, about the middle of what they lie on, which is at y = 0: whoever writes sits ahead of them. */
export function caps(
	into: Heap,
	all: readonly Key[],
	{
		stuff,
		others = stuff,
		each,
		high,
		room,
		less = 0,
	}: {
		stuff: StuffName;
		/** What those are of that have no letter. */
		others?: StuffName;
		each: number;
		high: number;
		/** Metres that are free at its foot, at its left and right, and before and behind it. Where there are none, it has that in common with the next: a file takes less. */
		room: readonly [number, number];
		/** Metres by which its top is smaller on every side. */
		less?: number;
	},
	to: To,
) {
	const [wide, deep] = roomOf(all, each);
	for (const [from, far, broad, long, isOther] of all) {
		const own = isOther ? others : stuff;
		const half = [
			(broad * each) / 2 - room[0],
			(long * each) / 2 - room[1],
		] as const;
		into.moved(
			() =>
				block(
					into.of(own, `${own}-keys`),
					[-half[0], 0, -half[1]],
					[half[0], high, half[1]],
					0,
					["-y"],
				),
			inOrder(
				([a, b, c]) => {
					const by = (less * b) / high;
					return [a * (1 - by / half[0]), b, c * (1 - by / half[1]) - by * 0.3];
				},
				moved(
					(from + broad / 2) * each - wide / 2,
					0,
					(far + long / 2) * each - deep / 2,
				),
				to,
			),
		);
	}
}
/** Those of the first computers. */
export const keys = (
	into: Heap,
	{
		pad = false,
		...own
	}: {
		stuff: StuffName;
		others?: StuffName;
		each: number;
		/** Whether there are numbers beside them. */
		pad?: boolean;
	},
	to: To,
) =>
	caps(
		into,
		oldKeys(pad),
		{ ...own, high: HIGH, room: [0.0009, 0.0009], less: 0.0024 },
		to,
	);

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
		/** Where its cord goes on to, if it has one. */
		tail?: readonly V[];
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
								[0, 0],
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
	if (tail)
		cord(
			into.of(other, "cords"),
			[[x, 0.008, z - long / 2 + 0.004], ...tail],
			0.004,
		);
	return [wide, high, long] as const;
}

/** A cord that lies on the floor behind a thing, from where it leaves that back to its plug, so long. */
export function lead(
	into: Heap,
	stuff: StuffName,
	[x, y, z]: V,
	long: number,
	thick: number,
	/** What the end of its plug is of. */
	tip: StuffName = "steel",
) {
	const low = thick * 0.62;
	const end = [x + long * 0.1, z - long] as const;
	cord(
		into.of(stuff, "cords"),
		[
			[x, Math.max(low, y), z],
			[x + long * 0.02, low, z - long * 0.24],
			[x - long * 0.08, low, z - long * 0.55],
			[x + long * 0.05, low, z - long * 0.84],
			[end[0], low, end[1]],
		],
		thick,
	);
	block(
		into.of(stuff, "cords"),
		[end[0] - 0.006, 0, end[1] - 0.02],
		[end[0] + 0.006, 0.0065, end[1] + 0.002],
		0,
		["-y"],
	);
	block(
		into.of(tip, "cords-tip"),
		[end[0] - 0.0045, 0.0012, end[1] - 0.031],
		[end[0] + 0.0045, 0.0055, end[1] - 0.02],
		0,
		["-y", "+z"],
	);
}
