import {
	bent,
	line,
	meshOf,
	plate,
	post,
	solid,
	swept,
	type Flat,
} from "../algorithms/solid";
import { clamp } from "../algorithms/vector";
import { thing } from "./kit/thing";
import { woods } from "./kit/woods";

/** How thick its blade is drawn, and its handle. */
const BLADE = 0.003;
const HANDLE = [0.021, 0.029] as const;

/** The blade from its heel to its tip, as shares of how long it is and how high: the edge first, then the back. */
const blades: Record<"broad" | "narrow", readonly Flat[]> = {
	broad: [
		[0, 0],
		[0.55, 0],
		[0.8, 0.06],
		[0.95, 0.3],
		[1, 0.52],
		[0.93, 0.78],
		[0.78, 0.94],
		[0.6, 1],
		[0, 1],
	],
	narrow: [
		[0, 0],
		[0.6, 0.02],
		[0.82, 0.2],
		[0.94, 0.52],
		[1, 0.96],
		[0.7, 1],
		[0, 1],
	],
};

export const knife = thing({
	means: "A kitchen knife: a broad one for all that is cooked, or a narrow one",
	values: {
		long: {
			means: "how long all of it is, with its handle",
			usual: 0.31,
			least: 0.2,
			most: 0.42,
		},
		blade: {
			means: "what its blade is like",
			usual: "broad",
			of: ["broad", "narrow"],
		},
		wood: { means: "what wood its handle is of", usual: "beech", of: woods },
	},
	make({ long, blade, wood }) {
		// It lies on its side, on its handle and on its tip: that is to the left of whoever stands before it, its edge away from them.
		const [tip, end] = [-long / 2, long / 2];
		const heel = end - clamp(long * 0.42, 0.095, 0.135);
		const high = long * (blade === "broad" ? 0.165 : 0.09);
		const from = HANDLE[0] / 2;
		const up = (x: number) =>
			from - ((from - BLADE / 2) * (heel - x)) / (heel - tip);
		/** The edge is as far out as the fingers of whoever holds it leave room for. */
		const edge = -high * 0.62;
		const steel = solid();
		plate(
			steel,
			[
				...blades[blade].map(([on, over]): Flat => [
					heel - on * (heel - tip),
					edge + over * high,
				]),
				// (And into the handle.)
				[heel + 0.012, edge + high * 0.86],
				[heel + 0.012, edge + high * 0.4],
			],
			"y",
			[-BLADE / 2, BLADE / 2],
		);
		bent(steel, ([x, y, z]) => [x, y + up(Math.min(x, heel)), z]);
		const [grip, ring] = [solid(), solid()];
		const middle = (heel + end) / 2;
		swept(
			grip,
			line([
				[heel, from, 0],
				[end, from, 0],
			]),
			[
				(t) => HANDLE[0] * Math.min(1, 0.72 + 8 * t, 0.72 + 8 * (1 - t)),
				(t) => HANDLE[1] * Math.min(1, 0.78 + 8 * t, 0.78 + 8 * (1 - t)),
			],
			{ rows: 6, sides: 12, even: 0.6 },
		);
		post(
			ring,
			[heel - 0.001, from, 0],
			[heel + 0.012, from, 0],
			[0.0205, 0.0205],
			{
				sides: 12,
				bevel: 0.0008,
			},
		);
		return {
			parts: [
				{ name: "blade", stuff: "polished", shape: meshOf(steel) },
				{ name: "handle", stuff: wood, shape: meshOf(grip) },
				{ name: "ring", stuff: "dark-plastic", shape: meshOf(ring) },
			],
			grips: {
				one: {
					palm: [middle, HANDLE[0], 0],
					into: [0, -1, 0],
					about: 0.024,
					hangs: true,
				},
			},
			uses: {
				cut: {
					at: [
						heel - (heel - tip) * 0.42,
						up(heel - (heel - tip) * 0.42),
						edge,
					],
				},
			},
		};
	},
});
