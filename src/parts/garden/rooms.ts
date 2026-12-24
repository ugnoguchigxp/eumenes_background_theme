import { randomOf } from "../random";
import type { V } from "../vector";
import type { Works } from "../works/shape";
import { joiner } from "./joiner";
import { type Place, veranda } from "./kinds";
import type { Flame } from "./lamps";
import { boardIn } from "./roofs";

/** The rooms behind a veranda: here and there the doors have been slid apart, and one looks in. */

/** Metres: how far a room goes back from its doors, and how high its lamp is. */
const DEEP = 3.9;
const LAMP = 0.62;

/** Which of a veranda's `many` bays stand open, by chance; never two in a row, or one would see behind the wall between. */
export function openBays(many: number, seed: number): boolean[] {
	const random = randomOf(seed, 733);
	const share = [0, 0.3, 0.5, 0.75][Math.floor(4 * random())]!;
	let last = false;
	return Array.from({ length: many }, () => {
		const chance = random();
		return (last = !last && chance < share);
	});
}
/** Where a room's lamp stands, from its middle and its doors: to one side, for one who comes along to see its light first. */
const lampIn = (from: number, to: number, away: number): V => [
	from + 0.3 * (to - from),
	veranda.up + LAMP / 2,
	away - 0.62 * DEEP,
];
/** What light comes out at the doors by night: the lamps in the open rooms, and what shines through the others' paper. */
export const roomLamps = (
	place: Place,
	bays: readonly { from: number; to: number; open: boolean }[],
	away: number,
): Flame[] =>
	bays.map(({ from, to, open }) =>
		open
			? { at: place(...lampIn(from, to, away)), bright: 3 }
			: {
					at: place((from + to) / 2, veranda.up + 1.1, away + 0.25),
					bright: 0.6,
				},
	);

/** A range of hills as one stroke of a wide brush leaves it: `aside` from the room's middle, 0 to 1 up its wall. */
const hills = [
	[
		[
			[-1, 0.2],
			[-0.62, 0.66],
			[-0.5, 0.7],
			[-0.12, 0.2],
		],
		0.76,
	],
	[
		[
			[-0.42, 0.2],
			[0.1, 0.5],
			[0.26, 0.52],
			[0.94, 0.2],
		],
		0.6,
	],
	[
		[
			[0.3, 0.2],
			[0.62, 0.36],
			[0.74, 0.35],
			[1, 0.2],
		],
		0.42,
	],
] as const;

/**
 * The room behind the doors from post to post (`from` and `to`), which stand at `away` and are `high` up to their rail:
 * its floor and ceiling, sliding screens with hills in ink at its back, and a lamp of paper.
 */
export function roomOf(
	out: Works,
	place: Place,
	{ from, to }: { from: number; to: number },
	{ away, high, seed }: { away: number; high: number; seed: number },
) {
	const { put } = joiner(out, place);
	const { up } = veranda;
	const [near, far] = [away - 0.34, away - DEEP];
	const middle = (from + to) / 2;
	const half = (to - from) / 2;
	const dark = (shade: number, own: number) =>
		({ stuff: "polished", shade, seed: own }) as const;
	put(
		[from + 0.02, up - 0.045, (near + far) / 2],
		[to - 0.02, up - 0.045, (near + far) / 2],
		[0.06, near - far],
		{
			stuff: "floor",
			shade: 0.92,
		},
	);
	put(
		[from + 0.012, high + 0.14, (away + far) / 2],
		[to - 0.012, high + 0.14, (away + far) / 2],
		[0.04, away - far - 0.07],
		dark(0.45, 31),
	);
	for (const side of [-1, 1])
		boardIn(
			out,
			place,
			[
				[middle + side * (half - 0.03), up - 0.03, away - 0.05],
				[middle + side * (half - 0.03), high + 0.127, away - 0.05],
				[middle + side * (half - 0.03), high + 0.127, far - 0.01],
				[middle + side * (half - 0.03), up - 0.03, far - 0.01],
			],
			[-side, 0, 0],
			0.05,
			{ stuff: "plaster", shade: 0.78, seed: 1, along: [0, 0, 1] },
		);
	boardIn(
		out,
		place,
		[
			[from + 0.006, up - 0.035, far + 0.02],
			[to - 0.006, up - 0.035, far + 0.02],
			[to - 0.006, high + 0.133, far + 0.02],
			[from + 0.006, high + 0.133, far + 0.02],
		],
		[0, 0, 1],
		0.05,
		{ stuff: "plaster", shade: 0.86, seed: 2, along: [1, 0, 0] },
	);
	const turned = seed % 2 ? 1 : -1;
	const [low, tall] = [up + 0.05, high - up - 0.1];
	for (const [k, [shape, shade]] of hills.entries())
		boardIn(
			out,
			place,
			shape.map(([aside, h]): V => [
				middle + turned * aside * (half - 0.12),
				low + h * tall - 0.003 * k,
				far + 0.05 + 0.004 * k,
			]),
			[0, 0, 1],
			0.006,
			{ stuff: "plaster", shade, seed: 3 + k, along: [1, 0, 0] },
		);
	// Four screens, black-lacquered round their edges.
	for (let k = 0; k <= 4; k++)
		put(
			[from + 0.06 + ((to - from - 0.12) * k) / 4, up - 0.01, far + 0.06],
			[from + 0.06 + ((to - from - 0.12) * k) / 4, high + 0.02, far + 0.06],
			[0.05, 0.05],
			dark(0.4, 40 + k),
			[0, 0, 1],
		);
	for (const [h, size] of [
		[up + 0.01, 0.06],
		[high - 0.02, 0.09],
	] as const)
		put(
			[from + 0.05, h, far + 0.063],
			[to - 0.05, h, far + 0.063],
			[size, 0.05],
			dark(0.5, 45),
		);
	// The lamp: paper round a flame, on four thin legs.
	const [x, h, z] = lampIn(from, to, away);
	const wide = 0.15;
	/** (The paper ends within the legs.) */
	const pane = wide - 0.0115;
	for (const [dx, dz] of [
		[1, 0],
		[-1, 0],
		[0, 1],
		[0, -1],
	] as const) {
		const side = (l: number, v: number): V => [
			x + dx * (wide - 0.001) + dz * l,
			h + v,
			z + dz * (wide - 0.001) + dx * l,
		];
		boardIn(
			out,
			place,
			[
				side(-pane, -0.16),
				side(pane, -0.16),
				side(pane, 0.3),
				side(-pane, 0.3),
			],
			[dx, 0, dz],
			0.008,
			{ stuff: "paper", shade: 1.1, seed: 6, along: [dz, 0, dx] },
		);
	}
	for (const dx of [-1, 1])
		for (const dz of [-1, 1])
			put(
				[x + dx * wide, up - 0.02, z + dz * wide],
				[x + dx * wide, h + 0.32, z + dz * wide],
				[0.03, 0.03],
				dark(0.5, 50),
				[0, 0, 1],
			);
}
