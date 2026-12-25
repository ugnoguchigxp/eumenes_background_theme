/** All that is built on a square and round it, as one shape: houses, steps, walls, a quay, a far town, and the things that stand there. */
import {
	type GroundPlan,
	type Land,
	type Layout,
	layouts,
} from "../../algorithms/grounds";
import { house } from "../../algorithms/house";
import {
	board,
	type Built,
	built,
	frame,
	type Of,
	point,
	type Rgb,
} from "../../algorithms/house/pieces";
import { randomOf } from "../../algorithms/random";
import { furnish } from "./furnished";
import { bridgeOf, waterside } from "./waterside";

const stone: Rgb = [0.6, 0.58, 0.53];
/** What a step, a wall's foot or a quay is of: `k` tells it from the next. */
const cut = (k: number, tint = stone): Of => ({
	stuff: "plaster",
	tint: tint.map((c) => c * (0.96 + 0.03 * ((k * 7) % 4))) as unknown as Rgb,
	seed: (k * 53) % 256,
});
/** One block of a step is so long; and it reaches so far under the next one. */
const [BLOCK, UNDER] = [1.6, 0.06] as const;

function stairs(out: Built, { steps, layout }: GroundPlan) {
	const { stairs: own }: Layout = layouts[layout];
	if (!own) return;
	const f = frame([0, 0, 0]);
	for (const [k, { z, high }] of steps.entries()) {
		const low = steps[k - 1]?.high ?? 0;
		const next = steps[k + 1];
		// (Before a landing the last step is as deep as any other: behind it the paving goes on.)
		const deep =
			next && z - next.z < own.tread * 1.5 ? z - next.z + UNDER : own.tread;
		const many = Math.ceil((2 * own.half) / BLOCK);
		for (let i = 0; i < many; i++) {
			const x = -own.half + i * BLOCK - (k % 2 ? BLOCK / 2 : 0);
			const [from, to] = [
				Math.max(-own.half, x),
				Math.min(own.half, x + BLOCK - 0.006),
			];
			if (to - from < 0.05) continue;
			board(
				out,
				f,
				[from, low - 0.03, z - deep],
				[to, high, z],
				cut(k * 3 + i),
				{
					but: "bd",
				},
			);
		}
		// Its ends, closed by a cheek of stone that goes up with it.
		for (const side of [-1, 1])
			board(
				out,
				f,
				[side * own.half - 0.16, Math.max(0, low - 0.1), z - own.tread],
				[side * own.half + 0.16, high + 0.14, z + 0.02],
				cut(k + 40),
				{ but: "d" },
			);
	}
}

/** The wall of a quay, down into the water, with a coping along its edge. */
function quayWall(out: Built, plan: GroundPlan) {
	const { quay }: Layout = layouts[plan.layout];
	if (!quay) return;
	const lines = [
		{ at: frame([0, 0, quay.z], Math.PI), from: -90, to: -quay.from },
		{ at: frame([quay.from, 0, quay.z], Math.PI / 2), from: 0, to: 62 },
	];
	for (const [n, { at, from, to }] of lines.entries()) {
		board(
			out,
			at,
			[from, -3.4, -0.5],
			[to, -0.02, 0],
			{ stuff: "ashlar", tint: [0.5, 0.49, 0.45], seed: 9 + n },
			{ but: "b", laid: true },
		);
		for (let x = from, k = 0; x < to; x += BLOCK, k++)
			board(
				out,
				at,
				[x, -0.24, -0.46],
				[Math.min(to, x + BLOCK - 0.008), 0.035, 0.05],
				cut(k + n * 5),
				{ but: "b" },
			);
	}
}

/** Along each edge a wall, a fence, a hedge or a balustrade. */
function edges(out: Built, { scenery, edges, seed }: GroundPlan, land: Land) {
	const { border } = scenery;
	for (const [n, { from, to }] of edges.entries()) {
		const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
		const turn = Math.atan2(-(to[1] - from[1]), to[0] - from[0]);
		const one = border === "wall" || border === "hedge" ? 2.4 : 2;
		const many = Math.max(1, Math.round(long / one));
		const wide = long / many;
		for (let k = 0; k < many; k++) {
			const t = (k + 0.5) / many;
			const [x, z] = [
				from[0] + (to[0] - from[0]) * t,
				from[1] + (to[1] - from[1]) * t,
			];
			const f = frame([x, land.at(x, z), z], turn);
			const half = wide / 2;
			if (border === "fence" || border === "balustrade")
				furnish(
					out,
					f,
					"fence",
					border === "fence"
						? {
								wide,
								high: 0.95,
								kind: ["none", "log", "adobe"].includes(scenery.town)
									? "rails"
									: "iron",
							}
						: { wide, high: 0.95, kind: "stone" },
					seed + k,
				);
			else if (border === "wall") {
				board(
					out,
					f,
					[-half, -0.1, -0.2],
					[half, 0.78, 0.2],
					{ stuff: "rubble", tint: [0.56, 0.54, 0.48], seed: 31 + n },
					{ but: "bd", laid: true },
				);
				board(out, f, [-half, 0.77, -0.25], [half - 0.008, 0.88, 0.25], cut(k));
			} else
				board(
					out,
					f,
					[-half, -0.05, -0.32],
					[half, 0.94 + 0.05 * ((k * 5) % 3), 0.32],
					{ stuff: "leaves", tint: [0.33, 0.4, 0.26], seed: 40 + 2 * (k % 60) },
					{ but: "d", laid: true },
				);
		}
	}
}

/** The towers and blocks of a large town beyond: one sees no more of them than their fronts. */
function city(out: Built, land: Land, seed: number) {
	const chance = randomOf(seed, 23);
	const tints: readonly Rgb[] = [
		[0.56, 0.55, 0.53],
		[0.62, 0.6, 0.55],
		[0.48, 0.5, 0.53],
		[0.55, 0.49, 0.44],
		[0.44, 0.46, 0.48],
	];
	for (let k = 0; k < 130; k++) {
		const turn = (chance() - 0.5) * 2.5;
		const far = 150 + 560 * chance() ** 1.3;
		const [x, z] = [far * Math.sin(turn), -far * Math.cos(turn)];
		if (land.dry(x, z) < 12) continue;
		const wide = 14 + 20 * chance();
		const deep = 12 + 14 * chance();
		// (The highest of them stand together, a little to one side.)
		const middle = Math.exp(-(((turn - 0.24) / 0.34) ** 2));
		const high =
			(9 + 16 * chance() + 82 * middle * chance() ** 1.6) *
			Math.min(1, far / 240);
		const f = frame([x, land.at(x, z) - 3, z], -turn * 0.6);
		const of: Of = {
			stuff: "facade",
			tint: tints[Math.floor(chance() * tints.length)]!,
			seed: Math.floor(chance() * 256),
		};
		board(out, f, [-wide / 2, 0, -deep], [wide / 2, high, 0], of, {
			but: "bd",
			laid: true,
		});
		if (chance() < 0.5)
			board(
				out,
				f,
				[-wide * 0.2, high, -deep * 0.7],
				[wide * 0.16, high + 2 + 3 * chance(), -deep * 0.3],
				{ stuff: "concrete", tint: of.tint, seed: 4 },
				{ but: "d" },
			);
	}
}

/** Where the ground lies lower on one side of a house, as beside a step, stone goes down to it. */
function plinth(
	out: Built,
	land: Land,
	{ x, z, turn, asked: { wide, deep }, seed }: GroundPlan["houses"][number],
) {
	const foot = land.at(x, z);
	const f = frame([x, foot, z], turn);
	const lowest = Math.min(
		...[-0.5, -0.25, 0.25, 0.5].flatMap((side) =>
			[0, -deep].map((back) => {
				const [at, , behind] = point(f, [side * wide, 0, back]);
				return land.at(at, behind);
			}),
		),
	);
	if (foot - lowest > 0.04)
		board(
			out,
			f,
			[-wide / 2, lowest - foot - 0.1, -deep],
			[wide / 2, 0, 0.04],
			{ stuff: "rubble", tint: [0.52, 0.5, 0.45], seed: seed % 97 },
			{ but: "", laid: true },
		);
}

/** All of it, each piece where it stands. */
export function townOf(plan: GroundPlan, land: Land) {
	const small = built();
	stairs(small, plan);
	quayWall(small, plan);
	edges(small, plan, land);
	waterside(small, plan, land);
	for (const { name, asked, x, z, turn, seed, up } of plan.things)
		furnish(small, frame([x, up ?? land.at(x, z), z], turn), name, asked, seed);
	const over = bridgeOf(plan);
	for (const it of plan.houses) plinth(small, land, it);
	if (plan.scenery.beyond === "city") city(small, land, plan.seed);
	return [
		{ shape: small, x: 0, y: 0, z: 0, turn: 0 },
		...(over
			? [
					{
						shape: over.shape,
						x: plan.bridge!.x,
						y: 0,
						z: plan.bridge!.z,
						turn: 0,
					},
				]
			: []),
		...plan.houses.map(({ x, z, turn, asked, seed }) => ({
			shape: house(asked, seed).shape,
			x,
			// (Its foot is a little in the ground, that no light comes through under it.)
			y: land.at(x, z) - 0.03,
			z,
			turn,
		})),
	];
}
export type Placed = ReturnType<typeof townOf>[number];
