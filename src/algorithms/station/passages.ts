/** What leads under the rails: passages, and the wells that one goes down into them by. */
import { board, frame, type Of, quad, type Rgb } from "../house/pieces";
import { oblong, rounded, swept } from "../house/swept";
import type { V } from "../vector";
import { concrete, parted, styleOf } from "./crossing-looks";
import { type Crossing, type Lane, RIM } from "./exits";
import type { Made } from "./roofs";
import type { Era, Land } from "./values";

/** Walls that one goes by down there, and round the hole that one goes down through. */
const under = (
	land: Land,
	seen: Era,
): { wall: Of; floor: Of; above: "wall" | "glass" | "iron" } =>
	seen === "1900"
		? {
				wall: {
					stuff: "brick",
					tint: land === "west" ? [0.6, 0.59, 0.54] : [0.47, 0.37, 0.32],
					seed: 95,
				},
				floor: { ...concrete, seed: 96 },
				above: land === "west" ? "iron" : "wall",
			}
		: seen === "1950"
			? {
					wall: { stuff: "plaster", tint: [0.57, 0.555, 0.51], seed: 95 },
					floor: { ...concrete, seed: 96 },
					above: "wall",
				}
			: seen === "1980"
				? {
						wall: { stuff: "paving", tint: [0.59, 0.575, 0.54], seed: 95 },
						floor: { stuff: "paving", tint: [0.48, 0.475, 0.46], seed: 96 },
						above: "wall",
					}
				: {
						wall: { stuff: "paint", tint: [0.64, 0.64, 0.62], seed: 95 },
						floor: { stuff: "paving", tint: [0.52, 0.52, 0.505], seed: 96 },
						above: "glass",
					};
/** How high a passage is inside. */
const CEILING = 2.6;

export function passage(made: Made, it: Crossing, land: Land, seen: Era) {
	const { shape } = made;
	const { x, half, z, level, left, right } = it;
	const { wall, floor } = under(land, seen);
	const f = frame([x, level, 0]);
	const rim = half + RIM;
	const dim = [0.7, 0.7, 0.7, 0.7];
	quad(
		shape,
		f,
		[
			[-rim, 0, z[1]],
			[rim, 0, z[1]],
			[rim, 0, z[0]],
			[-rim, 0, z[0]],
		],
		floor,
		{ open: dim },
	);
	const plaster: Of = { stuff: "plaster", tint: [0.63, 0.625, 0.6], seed: 97 };
	quad(
		shape,
		f,
		[
			[-rim, CEILING, z[0]],
			[rim, CEILING, z[0]],
			[rim, CEILING, z[1]],
			[-rim, CEILING, z[1]],
		],
		plaster,
		{ open: dim },
	);
	for (const [s, gaps] of [
		[-1, left],
		[1, right],
	] as const) {
		const cuts = [z[0], ...gaps.flat().toSorted((a, b) => a - b), z[1]];
		const face = (a: number, b: number, low: number, up: number) => {
			const at = s * rim;
			const four: readonly [V, V, V, V] = [
				[at, low, a],
				[at, low, b],
				[at, up, b],
				[at, up, a],
			];
			quad(
				shape,
				f,
				s < 0 ? [four[1], four[0], four[3], four[2]] : four,
				wall,
				{ from: [a, low], open: dim },
			);
		};
		for (let i = 1; i < cuts.length; i++)
			if (i % 2) face(cuts[i - 1]!, cuts[i]!, 0, CEILING);
	}
	for (const [at, turn] of [
		[z[0], 0],
		[z[1], Math.PI],
	] as const)
		quad(
			shape,
			frame([x, level, at], turn),
			[
				[-rim, 0, 0],
				[rim, 0, 0],
				[rim, CEILING, 0],
				[-rim, CEILING, 0],
			],
			wall,
			{ open: dim },
		);
	for (let at = z[0] + 1.5; at < z[1] - 1; at += 3)
		board(
			shape,
			f,
			[-0.09, CEILING - 0.07, at],
			[0.09, CEILING - 0.01, at + 1.3],
			{ stuff: "lamp", tint: [0.7, 0.7, 0.66], seed: 252 },
		);
}
/** The well that a lane goes down in: its walls from the platform to the passage, and what keeps one from falling into it. */
export function descending(
	made: Made,
	lane: Lane,
	land: Land,
	seen: Era,
	paint: Rgb,
) {
	const { shape, panes } = made;
	const { x, y, z, turn, wide, long, rise, line, parts } = lane;
	const f = frame([x, y, z], turn);
	const { wall, floor, above } = under(land, seen);
	const side = wide / 2 - 0.08;
	const edge = wide / 2;
	const [low, high] = [0, rise];
	const deep = [0.55, 0.8, 1, 1];
	for (const s of [-1, 1] as const) {
		const at = s * side;
		const four: readonly [V, V, V, V] = [
			[at, low, 0],
			[at, low, -long],
			[at, high, -long],
			[at, high, 0],
		];
		quad(
			shape,
			f,
			s < 0
				? [four[0], four[1], four[2], four[3]]
				: [four[1], four[0], four[3], four[2]],
			wall,
			{ from: [s < 0 ? 0 : -long, 0], open: s < 0 ? deep : [0.8, 0.55, 1, 1] },
		);
	}
	// Over the passage's mouth, looking up the stairs.
	quad(
		shape,
		f,
		[
			[side, CEILING, 0],
			[-side, CEILING, 0],
			[-side, high, 0],
			[side, high, 0],
		],
		wall,
		{ open: [0.7, 0.7, 1, 1] },
	);
	// (Below, before the first step, the passage's floor goes on.)
	quad(
		shape,
		f,
		[
			[-side, 0.001, 0],
			[side, 0.001, 0],
			[side, 0.001, -Math.min(long, 3)],
			[-side, 0.001, -Math.min(long, 3)],
		],
		floor,
		{ open: [0.6, 0.6, 0.6, 0.6] },
	);
	parted(
		shape,
		f,
		parts,
		line,
		{ stuff: "paint", tint: paint, seed: 94 },
		styleOf(land, seen, paint),
	);
	const top = 1.12;
	const iron: Of = { stuff: "iron", tint: paint, seed: 99 };
	const pale: Of = { ...concrete, tint: [0.6, 0.595, 0.575], seed: 100 };
	if (above === "wall") {
		const body: Of = { ...wall, seed: 101 };
		for (const s of [-1, 1]) {
			const [a, b] = [
				Math.min(s * side, s * edge),
				Math.max(s * side, s * edge),
			];
			board(shape, f, [a, high, -long], [b, high + top, 0], body, {
				but: "d",
				laid: true,
			});
			board(
				shape,
				f,
				[a - 0.03, high + top, -long - 0.03],
				[b + 0.03, high + top + 0.06, 0.03],
				pale,
				{ laid: true },
			);
		}
		board(shape, f, [-side, high, -0.08], [side, high + top, 0], body, {
			but: "dlr",
			laid: true,
		});
		board(
			shape,
			f,
			[-side + 0.03, high + top, -0.11],
			[side - 0.03, high + top + 0.06, 0.03],
			pale,
			{ but: "lr", laid: true },
		);
		return;
	}
	const round: V[] = [
		[-edge + 0.04, high, -long + 0.05],
		[-edge + 0.04, high, -0.04],
		[edge - 0.04, high, -0.04],
		[edge - 0.04, high, -long + 0.05],
	];
	for (const s of [-1, 1]) {
		const [a, b] = [Math.min(s * side, s * edge), Math.max(s * side, s * edge)];
		board(shape, f, [a, high, -long], [b, high + 0.12, 0], pale, {
			but: "d",
			laid: true,
		});
	}
	board(shape, f, [-side, high, -0.08], [side, high + 0.12, 0], pale, {
		but: "dlr",
		laid: true,
	});
	const posts: V[] = [];
	for (let i = 1; i < round.length; i++) {
		const [a, b] = [round[i - 1]!, round[i]!];
		const size = Math.hypot(b[0] - a[0], b[2] - a[2]);
		const many = Math.max(
			1,
			Math.round(size / (above === "glass" ? 1.4 : 0.14)),
		);
		for (let k = i === 1 ? 0 : 1; k <= many; k++)
			posts.push([
				a[0] + ((b[0] - a[0]) * k) / many,
				0,
				a[2] + ((b[2] - a[2]) * k) / many,
			]);
		const inset = (p: V, q: V, t: number): V => [
			p[0] + ((q[0] - p[0]) * t) / size,
			p[1],
			p[2] + ((q[2] - p[2]) * t) / size,
		];
		if (above === "glass") {
			const [p, q] = [inset(a, b, 0.03), inset(b, a, 0.03)];
			quad(
				panes,
				f,
				[p, q, q, p].map(([u, v, w], n): V => [
					u,
					v + (n < 2 ? 0.16 : top - 0.03),
					w,
				]) as unknown as [V, V, V, V],
				{ stuff: "pane", tint: [0.62, 0.67, 0.67], seed: 0 },
			);
		}
	}
	for (const [px, , pz] of posts) {
		const r = above === "glass" ? 0.02 : 0.009;
		board(
			shape,
			f,
			[px - r, high + 0.12, pz - r],
			[px + r, high + top, pz + r],
			iron,
			{ but: "td" },
		);
	}
	for (let i = 1; i < round.length; i++)
		swept(
			shape,
			f,
			[round[i - 1]!, round[i]!].map(([u, v, w]): V => [u, v + top + 0.02, w]),
			above === "glass" ? rounded(0.045, 8) : oblong(0.05, 0.04),
			above === "glass"
				? { stuff: "iron", tint: [0.6, 0.61, 0.61], seed: 102 }
				: iron,
			{ ends: true, smooth: above === "glass" },
		);
}
