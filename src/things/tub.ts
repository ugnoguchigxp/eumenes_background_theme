import {
	boxed,
	line,
	meshOf,
	rounds,
	solid,
	swept,
	type Solid,
	type V,
} from "../algorithms/solid";
import { mix } from "../algorithms/vector";
import { hoops, hoopStuff, hooped, staved } from "./kit/staves";
import { alike, thing, type Part } from "./kit/thing";
import { grains, woods } from "./kit/woods";

/** How thick its boards are, and its bottom. */
const WALL = 0.014;
const FLOOR = 0.022;
/** How much farther out its brim is than its foot, as a share of that. */
const FLARE = 0.09;

/** Wet cloths, wrung out and laid in: each a roll from one side to the other; `up` is how high in the heap. */
const cloths = [
	{ stuff: "cotton-blue", turn: 0.3, off: -0.5, up: 0 },
	{ stuff: "sheet", turn: 0.2, off: 0, up: 0 },
	{ stuff: "linen", turn: 0.35, off: 0.5, up: 0 },
	{ stuff: "sheet", turn: 1.9, off: -0.44, up: 0.55 },
	{ stuff: "cotton-blue", turn: 1.7, off: 0.04, up: 0.6 },
	{ stuff: "cotton", turn: 1.8, off: 0.48, up: 0.5 },
	{ stuff: "sheet", turn: 0.7, off: 0.1, up: 1 },
] as const;

export const tub = thing({
	means:
		"A low round tub of wooden boards with hoops round it, to wash clothes in",
	values: {
		wide: {
			means: "how wide it is at its brim",
			usual: 0.5,
			least: 0.28,
			most: 0.8,
		},
		side: {
			means: "how high its side is",
			usual: 0.19,
			least: 0.12,
			most: 0.32,
		},
		holds: {
			means: "what lies in it: washing is a heap of wet cloths",
			usual: "nothing",
			of: ["nothing", "washing"],
		},
		hoops: {
			means: "what the hoops round it are of",
			usual: "bamboo",
			of: hoops,
		},
		wood: { means: "what wood it is of", usual: "beech", of: woods },
	},
	make({ wide, side, holds, hoops: hoop, wood }, chance) {
		const brim = wide / 2;
		const foot = brim * (1 - FLARE);
		const far = (up: number) => mix(foot, brim, up / side);
		const own = solid();
		// (Its bottom is let in between the boards, a finger's breadth over the ground.)
		boxed(
			own,
			staved(brim),
			rounds(
				[
					[-brim * 0.98, FLOOR * 0.45],
					[foot - brim - WALL, FLOOR * 0.45],
					[foot - brim - WALL, 0],
					[foot - brim, 0, 0.002],
					[0, side, 0.003],
					[-WALL, side, 0.003],
					[far(FLOOR) - brim - WALL, FLOOR],
					[-brim * 0.98, FLOOR],
				],
				2,
			),
		);
		const round = solid();
		for (const at of [0.2, 0.72]) hooped(round, far, side * at, hoop);
		const parts: Part[] = [
			{ name: "staves", stuff: grains[wood].up, shape: meshOf(own) },
			{ name: "hoops", stuff: hoopStuff[hoop], shape: meshOf(round) },
		];
		if (holds === "washing") {
			const heaps = new Map<(typeof cloths)[number]["stuff"], Solid>();
			const room = brim - WALL;
			const deep = side - FLOOR;
			const thick = Math.min(room * 0.46, deep * 0.62 + 0.03);
			for (const { stuff, turn, off, up } of cloths) {
				const heap = heaps.get(stuff) ?? solid();
				heaps.set(stuff, heap);
				rolled(heap, {
					turn: turn + (chance() - 0.5) * 0.3,
					off: off * room,
					room: room * 0.93,
					thick,
					// (The uppermost lies a little higher than the brim.)
					up: mix(FLOOR + thick * 0.4, side - thick * 0.05, up),
					chance,
				});
			}
			const over = heaps.get("sheet")!;
			hung(over, far, side, room * 0.5);
			for (const [stuff, heap] of heaps)
				parts.push({ name: `cloth-${stuff}`, stuff, shape: meshOf(heap) });
		}
		const held = side * 0.72 + 0.016;
		return {
			parts,
			grips: { both: alike({ palm: [far(held), held, 0], into: [-1, 0, 0] }) },
			...(holds === "nothing" && {
				spots: {
					inside: {
						at: [0, FLOOR, 0],
						wide: foot * 1.2,
						deep: foot * 1.2,
						high: side - FLOOR,
					},
				},
			}),
		};
	},
});

/** One cloth, wrung: a soft roll that is thicker here and thinner there, and sinks towards its ends. */
function rolled(
	out: Solid,
	{
		turn,
		off,
		room,
		thick,
		up,
		chance,
	}: {
		turn: number;
		off: number;
		room: number;
		thick: number;
		up: number;
		chance: () => number;
	},
) {
	// (As long as there is room for it so far from the middle.)
	const half = Math.sqrt(Math.max(0, room ** 2 - off ** 2)) - thick * 0.3;
	const [c, s] = [Math.cos(turn), Math.sin(turn)];
	const at = (along: number, aside: number, high: number): V => [
		c * along - s * (off + aside),
		high,
		s * along + c * (off + aside),
	];
	const sway = (chance() - 0.5) * thick * 0.6;
	const beat = chance() * 6;
	swept(
		out,
		line([
			at(-half, 0, up - thick * 0.12),
			at(-half * 0.5, sway, up + thick * 0.05),
			at(0, 0, up + thick * 0.1),
			at(half * 0.5, -sway, up + thick * 0.04),
			at(half, 0, up - thick * 0.14),
		]),
		[
			(t) => thick * swell(t) * (0.86 + 0.1 * Math.sin(t * 11 + beat)),
			(t) => thick * swell(t) * (1.02 + 0.12 * Math.sin(t * 9 + beat)),
		],
		{ rows: 16, sides: 10 },
	);
}
/** Round at its ends. */
const swell = (t: number) =>
	Math.max(0.24, Math.sqrt(Math.sin(Math.PI * mix(0.03, 0.97, t))));

/** A cloth that hangs over the brim at the back, half in and half out. */
function hung(
	out: Solid,
	far: (up: number) => number,
	side: number,
	wide: number,
) {
	const thick = 0.012;
	const low = side * 0.42;
	const at = (up: number, more: number): V => [0, up, -(far(up) + more)];
	swept(
		out,
		line([
			at(side * 0.8, -wide * 0.5),
			at(side - 0.002, -WALL * 1.8),
			at(side + thick * 0.45, -WALL * 0.5),
			at(side - 0.012, 0.011),
			at(mix(low, side, 0.5), 0.014),
			at(low, 0.013),
		]),
		[thick, (t) => wide * (0.9 + 0.1 * Math.sin(t * 7))],
		{ up: [0, 1, 0], rows: 16, sides: 12 },
	);
}
