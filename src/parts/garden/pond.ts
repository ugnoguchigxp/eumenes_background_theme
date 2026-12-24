import { randomOf } from "../random";
import type { V } from "../vector";
import { beam, flag, works, type Works } from "../works/shape";
import type { GardenModel } from "./models";
import {
	crossing,
	island,
	shoreline,
	toIsland,
	toWater,
	WATER,
} from "./pond-shape";

/** Puts a place of the pond (`l`, `v` as in ./pond-shape.ts, and up from the path's face) into the land. */
export type InPond = (l: number, v: number, h: number) => V;

/** The bridge: slabs side by side, half so wide in all, and so thick; and about how long each is. */
const BRIDGE = { half: 0.94, thick: 0.24, long: 3 } as const;
/** Where its slabs end on either bank: on the land, over a stone let into it. */
export const bridge = [crossing[0] - 0.75, crossing[1] + 0.75] as const;

/** Slabs of cut stone, two abreast, on beams of stone across posts that stand in the water. No rail: it lies low. */
export function bridgeOf(place: InPond, seed: number): Works {
	const out = works();
	const random = randomOf(seed, 433);
	const [from, to] = bridge;
	const many = Math.round((to - from) / (BRIDGE.long / 2));
	const at = (k: number) => from + ((to - from) * k) / many;
	const stone = (shade: number) =>
		({
			stuff: "dressed",
			shade: shade * (0.86 + 0.24 * random()),
			seed: Math.floor(random() * 90),
		}) as const;
	const gap = 0.011;
	for (const side of [-1, 1])
		// Those on the one side end halfway along those on the other.
		for (let k = side > 0 ? -1 : 0; k < many; k += 2) {
			const [a, b] = [
				at(Math.max(0, k)) + gap,
				at(Math.min(many, k + 2)) - gap,
			];
			const [near, far] = [
				side * 0.013,
				side * (BRIDGE.half - 0.04 * random()),
			];
			// (None lies quite as high as the next.)
			const top = -0.009 * random();
			const of = stone(1);
			const face = [
				place(a, near, top),
				place(b, near, top),
				place(b, far, top),
				place(a, far, top),
			];
			const [p, q, r] = face as [V, V, V];
			const up = (q[2] - p[2]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[2] - p[2]);
			flag(out, up > 0 ? face : face.reverse(), 0.02, {
				...of,
				along: [1, 0, 0],
			});
			const middle = (near + far) / 2;
			const low = top - 0.02 - (BRIDGE.thick - 0.02) / 2;
			beam(
				out,
				place(a, middle, low),
				place(b, middle, low),
				[BRIDGE.thick - 0.02, Math.abs(far - near)],
				of,
			);
		}
	// Under each end of one, posts in the water with a beam across them.
	for (let k = 1; k < many; k++) {
		const l = at(k);
		const under = -BRIDGE.thick - 0.012;
		const reach = BRIDGE.half + 0.12;
		beam(
			out,
			place(l, -reach, under - 0.1),
			place(l, reach, under - 0.1),
			[0.2, 0.26],
			stone(0.85),
		);
		for (const side of [-1, 1])
			beam(
				out,
				place(l, side * 0.62, WATER - 1.1),
				place(l, side * 0.62, under - 0.2),
				[0.2, 0.21],
				{ ...stone(0.8), up: [1, 0, 0] },
			);
	}
	// On the banks it lies on a sill.
	for (const l of [from + 0.2, to - 0.2])
		beam(
			out,
			place(l, -BRIDGE.half - 0.1, -BRIDGE.thick - 0.16),
			place(l, BRIDGE.half + 0.1, -BRIDGE.thick - 0.16),
			[0.3, 0.44],
			stone(0.8),
		);
	return out;
}

/** A stone by the water: its model, the middle of its foot, how large it is, and how it is turned. */
export type ShoreStone = {
	model: GardenModel;
	l: number;
	v: number;
	h: number;
	size: V;
	turn: number;
	seed: number;
};
/** By turns of some metres the edge is laid with stones (more than -0.25), or moss and pebbles go down to the water. */
export const laidAt = (along: number, seed: number) =>
	Math.sin(along * 0.23 + (seed % 7)) + 0.5 * Math.sin(along * 0.61);
/** Where the edge is laid with stones and not a beach: by a chance of its own to every few metres. */
export function shoreStones(seed: number): ShoreStone[] {
	const random = randomOf(seed, 439);
	const all: ShoreStone[] = [];
	const put = (
		model: GardenModel,
		[l, v]: readonly [number, number],
		h: number,
		size: V,
	) =>
		all.push({
			model,
			l,
			v,
			h,
			size,
			turn: random() * Math.PI * 2,
			seed: Math.floor(random() * 60),
		});
	const lying = () =>
		(["stone-low-a", "stone-low-b", "stone-low-c", "stone-flat-a"] as const)[
			Math.floor(random() * 4)
		]!;
	// At the bridge's four corners stand those that hold it.
	for (const [k, l] of bridge.entries())
		for (const side of [-1, 1]) {
			const tall = (k === 0) === side > 0;
			put(
				tall ? "stone-tall-b" : lying(),
				[l + (k ? -0.35 : 0.35), side * 1.55],
				-0.42,
				tall ? [0.62, 1.12, 0.5] : [0.95, 0.72, 0.7],
			);
		}
	let next = 0;
	shoreline.forEach(({ l, v, out }, k) => {
		const along = k * 0.35;
		if (along < next || Math.abs(v) < 2.6) return;
		if (laidAt(along, seed) < -0.25) {
			next = along + 1;
			return;
		}
		const big = random() < 0.28;
		const long = big ? 1 + 0.6 * random() : 0.42 + 0.5 * random();
		const high = long * (0.5 + 0.2 * random());
		put(lying(), [l + out[0] * 0.12, v + out[1] * 0.12], WATER - 0.3 * high, [
			long,
			high,
			long * (0.6 + 0.2 * random()),
		]);
		next = along + long * (0.8 + 0.5 * random());
	});
	// On the island, one upright and two that lie by it, at the end away from its pine.
	const [il, iv] = island.at;
	const [c, s] = [Math.cos(island.turn), Math.sin(island.turn)];
	for (const [x, y, model, size] of [
		[-2.5, -0.35, "stone-tall-a", [0.85, 1.5, 0.6]],
		[-3.2, 0.45, "stone-low-b", [1.1, 0.6, 0.7]],
		[-2.2, -1.35, "stone-low-c", [0.8, 0.5, 0.6]],
		[3.2, -0.2, "stone-low-a", [1.3, 0.7, 0.8]],
		[1.2, -2.1, "stone-low-c", [0.9, 0.5, 0.6]],
		[0.2, 2.1, "stone-flat-a", [1, 0.5, 0.7]],
	] as const)
		put(model, [il + x * c - y * s, iv + x * s + y * c], WATER - 0.12, [
			...size,
		]);
	return all;
}
/** Where the island's pine stands. */
export const islandPine = [island.at[0] + 0.9, island.at[1] + 0.5] as const;
/** The land's side of the water's edge, 1 at it and 0 further off: it is strewn with pebbles, but for the stones' stretches. */
export function beachAt(l: number, v: number) {
	const off = Math.min(Math.abs(toWater(l, v)), Math.abs(toIsland(l, v)) + 0.3);
	return Math.max(0, 1 - off / 1.5);
}
