import {
	block,
	cornered,
	curve,
	boxed,
	meshOf,
	plate,
	post,
	rounds,
	solid,
	spun,
	type Flat,
} from "../algorithms/solid";
import { mix } from "../algorithms/vector";
import { thing } from "./kit/thing";

/** How thick its board is, and how much further its edge stands out to the front, so that it lies on that. */
const BOARD = 0.012;
const EDGE = 0.006;
/** How far off the board the bar is that one has it by: a fist goes between them, and the end of a sleeve. */
const ROOM = 0.072;
const BAR = 0.026;

export const shield = thing({
	means:
		"A shield to hold before oneself with one hand, by a bar behind it; it lies on its front",
	values: {
		wide: {
			means: "how wide it is",
			usual: 0.54,
			least: 0.34,
			most: 0.8,
		},
		shape: {
			means: "what it is like from the front: round, or drawn to a point below",
			usual: "round",
			of: ["round", "pointed"],
		},
		stuff: {
			means: "what its board is covered with",
			usual: "oak",
			of: ["oak", "walnut", "tan", "paint-blue", "steel"],
		},
		metal: {
			means: "what its edge and its middle are of",
			usual: "iron",
			of: ["iron", "brass", "steel"],
		},
	},
	make({ wide, shape, stuff, metal }) {
		const half = wide / 2;
		/** Its outline as [x, z], drawn in by so much: +x is up as it is held, and there it is broad. */
		const outline = (less: number): Flat[] => {
			const r = half - less;
			if (shape === "round")
				return Array.from({ length: 48 }, (_, k): Flat => {
					const turn = (k / 48) * Math.PI * 2;
					return [r * Math.cos(turn), r * Math.sin(turn)];
				});
			const side = Array.from({ length: 15 }, (_, k): Flat => {
				const t = k / 14;
				// (Straight down at first, and then ever more to the point.)
				return [
					mix(0.55 * wide - less, -0.62 * wide + 1.4 * less, t),
					r * (1 - Math.max(0, (t - 0.3) / 0.7) ** 1.9),
				];
			});
			return [
				...side,
				...side
					.slice(0, -1)
					.map(([x, z]): Flat => [x, -z])
					.toReversed(),
			];
		};
		const board = solid();
		plate(board, outline(0.006), "y", [EDGE, EDGE + BOARD], 40);
		const edge = solid();
		const [out, inside] = [outline(0), outline(0.02)];
		for (const [i, a] of out.entries()) {
			const k = (i + 1) % out.length;
			// (Of short pieces, each as wide as the edge is there.)
			plate(edge, [a, out[k]!, inside[k]!, inside[i]!], "y", [
				0,
				EDGE + BOARD + 0.004,
			]);
		}
		const boss = solid();
		const round = 0.2 * Math.min(wide, 0.6);
		spun(
			boss,
			curve(
				[
					[0, 0.0005],
					[0.5 * round, 0.0008],
					[0.86 * round, 0.003],
					[round, EDGE + 0.001],
				],
				10,
			),
			28,
		);
		const back = EDGE + BOARD;
		const [bar, feet] = [solid(), solid()];
		const long = 0.34 * wide;
		const up = back + ROOM;
		boxed(
			bar,
			cornered(2 * long, BAR, BAR * 0.45, 4),
			rounds([
				[-0.004, up],
				[0, up, 0.006],
				[0, up + BAR, 0.006],
				[-0.004, up + BAR],
			]),
		);
		for (const g of [-1, 1])
			block(
				feet,
				[g * long - 0.016, back - 0.002, -0.017],
				[g * long + 0.016, up + 0.004, 0.017],
				0.004,
			);
		// Bands across its front, from the middle to the edge, and what holds them.
		const [bands, nails] = [solid(), solid()];
		const reach = (way: Flat) => {
			const [far] = outline(0.012)
				.filter(([x, z]) => x * way[0] + z * way[1] > 0)
				.map(([x, z]): Flat => [
					Math.abs(x * way[1] - z * way[0]),
					x * way[0] + z * way[1],
				])
				.toSorted((a, b) => a[0] - b[0]);
			return far![1];
		};
		for (const way of [
			[1, 0],
			[-1, 0],
			[0, 1],
			[0, -1],
		] as const) {
			const far = reach(way);
			const [a, b] = [0.8 * round, far];
			const broad = 0.022;
			block(
				bands,
				[
					way[0] ? a * way[0] : -broad,
					EDGE - 0.004,
					way[1] ? a * way[1] : -broad,
				],
				[
					way[0] ? b * way[0] : broad,
					EDGE + 0.002,
					way[1] ? b * way[1] : broad,
				],
				0.001,
			);
			for (const share of [0.45, 0.85]) {
				const out = mix(a, b, share);
				post(
					nails,
					[out * way[0], EDGE, out * way[1]],
					[out * way[0], EDGE - 0.0055, out * way[1]],
					[0.018, 0.014],
					{ sides: 10 },
				);
			}
		}
		return {
			parts: [
				{ name: "board", stuff, shape: meshOf(board) },
				{ name: "edge", stuff: metal, shape: meshOf(edge) },
				{ name: "boss", stuff: metal, shape: meshOf(boss) },
				{ name: "bands", stuff: metal, shape: meshOf(bands) },
				{ name: "nails", stuff: metal, shape: meshOf(nails) },
				{ name: "bar", stuff: "beech", shape: meshOf(bar) },
				{ name: "feet", stuff: metal, shape: meshOf(feet) },
			],
			// The back of the hand is to the board: so that is before whoever holds it.
			grips: {
				one: {
					palm: [0, up, 0],
					into: [0, 1, 0],
					along: [0, 0, -1],
					about: BAR,
				},
			},
			uses: { guard: { at: [0, 0, 0] } },
		};
	},
});
