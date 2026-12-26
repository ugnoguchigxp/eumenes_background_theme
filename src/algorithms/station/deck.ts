/** A platform itself: its walls, the stones along its edge, its floor with the holes of the stairs in it, and what fences it. */
import {
	bar,
	board,
	type Built,
	type Frame,
	frame,
	type Of,
	type P,
	quad,
	type Rgb,
	toned,
	within,
} from "../house/pieces";
import { oblong, rounded, swept } from "../house/swept";
import type { V } from "../vector";
import type { Made } from "./roofs";
import { PANE } from "./roofs";
import type { Lasting, Renewed } from "./styles";

/** A part of the ground: from one x to another, and from one z to another. */
export type Rect = { x: P; z: P };
export type Platform = {
	x: P;
	/** Its edge nearer to who watches, and the other one. */
	front: number;
	back: number;
	rails: { front: boolean; back: boolean };
	high: number;
	/** How high it was when it was built, if it has been raised since. */
	was: number;
};
/** How far down its walls go: to the ground that the rails lie on. */
export const GROUND = -0.28;

/** What is left of a rectangle once others are cut out of it. */
export function without(own: Rect, holes: readonly Rect[]): Rect[] {
	const inside = (at: number, [a, b]: P) => at > a + 1e-6 && at < b - 1e-6;
	const hit = holes.filter(
		({ x, z }) =>
			x[0] < own.x[1] - 1e-6 &&
			x[1] > own.x[0] + 1e-6 &&
			z[0] < own.z[1] - 1e-6 &&
			z[1] > own.z[0] + 1e-6,
	);
	if (!hit.length) return [own];
	const cuts = [
		own.x[0],
		...new Set(hit.flatMap(({ x }) => x.filter((at) => inside(at, own.x)))),
		own.x[1],
	].toSorted((a, b) => a - b);
	return cuts.slice(1).flatMap((to, i) => {
		const from = cuts[i]!;
		const mid = (from + to) / 2;
		let free: P[] = [own.z];
		for (const { x, z } of hit)
			if (inside(mid, x))
				free = free.flatMap(([a, b]): P[] =>
					z[1] <= a || z[0] >= b
						? [[a, b]]
						: ([
								[a, z[0]],
								[z[1], b],
							].filter(([p, q]) => q! - p! > 1e-4) as unknown as P[]),
				);
		return free.map((z): Rect => ({ x: [from, to], z }));
	});
}
/** A level piece of floor. */
export function laid(out: Built, { x, z }: Rect, y: number, of: Of) {
	quad(
		out,
		frame([0, 0, 0]),
		[
			[x[0], y, z[1]],
			[x[1], y, z[1]],
			[x[1], y, z[0]],
			[x[0], y, z[0]],
		],
		of,
		{ from: [x[0], -z[1]] },
	);
}

/** Its floor: strips along the edges that have rails, and what is left between them. */
function floored(
	out: Built,
	{ x, front, back, rails, high }: Platform,
	{ lip }: Lasting,
	{ floor, strips }: Renewed,
	holes: readonly Rect[],
) {
	const put = (z: P, of: Of) => {
		if (z[1] - z[0] < 1e-3) return;
		for (const piece of without({ x, z }, holes)) laid(out, piece, high, of);
	};
	let [near, far] = [front, back];
	for (const [there, side] of [
		[rails.front, -1],
		[rails.back, 1],
	] as const) {
		if (!there) continue;
		const edge = side < 0 ? front : back;
		const band = (a: number, b: number): P =>
			side < 0 ? [edge - b, edge - a] : [edge + a, edge + b];
		let gone = lip.wide;
		for (const { from, wide, of } of strips) {
			if (from + wide > (front - back) * 0.42) break;
			put(band(gone, from), floor);
			put(band(from, from + wide), of);
			gone = from + wide;
		}
		if (side < 0) near = edge - gone;
		else far = edge + gone;
	}
	put([far, near], floor);
}
/** The stones along an edge, one by one. */
function lipped(
	out: Built,
	{ x, high }: Platform,
	{ lip }: Lasting,
	edge: number,
	side: -1 | 1,
	holes: readonly Rect[],
) {
	const f = within(frame([0, 0, 0]), [0, 0, edge], side > 0 ? 0 : Math.PI);
	const [from, to] = side > 0 ? x : [-x[1], -x[0]];
	const many = Math.max(1, Math.round((to - from) / lip.each));
	const w = (to - from) / many;
	for (let k = 0; k < many; k++) {
		const [a, b] = [from + k * w, from + (k + 1) * w];
		const mid = side > 0 ? (a + b) / 2 : -(a + b) / 2;
		if (
			holes.some(
				(it) =>
					mid > it.x[0] && mid < it.x[1] && edge >= it.z[0] && edge <= it.z[1],
			)
		)
			continue;
		const of: Of = {
			...lip,
			tint: toned(lip.tint, 0.94 + 0.035 * ((k * 7) % 4)),
			seed: ((lip.seed ?? 0) + k * 37) % 256,
		};
		board(
			out,
			f,
			[a + 0.004, high - lip.thick, -lip.wide],
			[b - 0.004, high, 0],
			of,
			{ but: "blr", laid: true },
		);
	}
	// (Between two of them one sees no further than this.)
	board(
		out,
		f,
		[from, high - lip.thick + 0.01, -lip.wide],
		[to, high - 0.012, -0.012],
		{ ...lip, tint: toned(lip.tint, 0.6) },
		{ but: "bdlr" },
	);
}
/** The wall under an edge: as it was built, and over that what it was raised with. */
function walls(
	out: Built,
	{ x, front, back, rails, high, was }: Platform,
	{ wall, lip }: Lasting,
	{ raised }: Renewed,
) {
	const top = high - lip.thick;
	const old = was < high - 0.03 ? was : top;
	const faces: [Frame, P, boolean][] = [
		[frame([0, 0, front - (rails.front ? lip.out : 0)]), x, rails.front],
		[
			frame([0, 0, back + (rails.back ? lip.out : 0)], Math.PI),
			[-x[1], -x[0]],
			rails.back,
		],
		[
			frame([x[1], 0, 0], Math.PI / 2),
			[
				-front + (rails.front ? lip.out : 0),
				-back - (rails.back ? lip.out : 0),
			],
			false,
		],
		[
			frame([x[0], 0, 0], -Math.PI / 2),
			[back + (rails.back ? lip.out : 0), front - (rails.front ? lip.out : 0)],
			false,
		],
	];
	for (const [f, [a, b], edge] of faces) {
		const upright = (low: number, up: number, of: Of, z = 0) =>
			quad(
				out,
				f,
				[
					[a, low, z],
					[b, low, z],
					[b, up, z],
					[a, up, z],
				],
				of,
				{ from: [a, low] },
			);
		const end = edge ? top : high;
		upright(GROUND, Math.min(old, end), wall);
		if (old < end - 0.01) {
			upright(old, end, raised, -0.03);
			// The old edge stands out below it.
			quad(
				out,
				f,
				[
					[a, old, 0],
					[b, old, 0],
					[b, old, -0.03],
					[a, old, -0.03],
				],
				{ ...wall, tint: toned(wall.tint, 1.06) },
			);
		}
	}
}

const wood = (k: number, tint: Rgb = [0.42, 0.365, 0.3]): Of => ({
	stuff: "timber",
	tint: toned(tint, 0.9 + 0.045 * (k % 5)),
	seed: (k * 43) % 256,
});
/** What stands along a side without rails, from one place to another in that frame's x; it looks along its +z. */
export function fenced(
	{ shape, panes }: Made,
	f: Frame,
	[from, to]: P,
	kind: Lasting["fence"],
	paint: Rgb,
) {
	const long = to - from;
	if (long < 0.3) return;
	const each = {
		boards: 1.8,
		posts: 1.8,
		slabs: 1.9,
		steel: 2,
		panes: 2,
		paling: 2.4,
		brick: 3,
		mesh: 2.5,
	}[kind];
	const many = Math.max(1, Math.round(long / each));
	const w = long / many;
	const steel: Of = { stuff: "iron", tint: toned(paint, 0.97), seed: 30 };
	const grey: Of = { stuff: "concrete", tint: [0.55, 0.545, 0.525], seed: 31 };
	if (kind === "brick") {
		board(
			shape,
			f,
			[from, 0, -0.12],
			[to, 1.5, 0.12],
			{ stuff: "brick", tint: [0.47, 0.36, 0.31], seed: 33 },
			{ but: "d", laid: true },
		);
		board(
			shape,
			f,
			[from, 1.5, -0.17],
			[to, 1.58, 0.17],
			{ stuff: "plaster", tint: [0.55, 0.54, 0.5], seed: 34 },
			{ laid: true },
		);
		return;
	}
	for (let k = 0; k <= many; k++) {
		const x = from + k * w;
		const stand = (half: number, high: number, of: Of, z = 0) =>
			board(shape, f, [x - half, 0, z - half], [x + half, high, z + half], of, {
				but: "d",
			});
		if (kind === "boards") stand(0.05, 1.32, wood(k), -0.05);
		else if (kind === "posts") stand(0.055, 1.18, { ...grey, seed: 40 + k });
		else if (kind === "slabs") stand(0.075, 1.62, { ...grey, seed: 40 + k });
		else if (kind === "steel" || kind === "mesh")
			stand(0.03, kind === "steel" ? 1.25 : 1.9, steel);
		else if (kind === "panes") stand(0.035, 1.5, steel);
		else stand(0.05, 1.25, wood(k, paint), -0.065);
	}
	if (kind === "boards") {
		for (const [k, y] of [0.12, 0.42, 0.72, 1.02].entries())
			for (let i = 0; i < many; i += 2)
				board(
					shape,
					f,
					[from + i * w + 0.004, y, 0],
					[Math.min(to, from + (i + 2) * w) - 0.004, y + 0.2, 0.022],
					wood(i + k * 3),
					{ but: "" },
				);
	} else if (kind === "paling") {
		for (const y of [0.3, 0.95])
			board(shape, f, [from, y, -0.03], [to, y + 0.08, 0], wood(3, paint));
		const some = Math.round(long / 0.16);
		// (They lean, as those of some lines do.)
		for (let i = 1; i < some - 1; i++) {
			const x = from + (long * i) / some;
			bar(
				shape,
				f,
				[x - 0.18, 0.1, 0.014],
				[x + 0.18, 1.2, 0.014],
				0.024,
				0.075,
				wood(i, paint),
				[1, 0, 0],
			);
		}
	} else if (kind === "posts") {
		for (const y of [0.35, 0.7, 1.05])
			board(
				shape,
				f,
				[from, y, 0.055],
				[to, y + 0.075, 0.1],
				wood(Math.round(y * 9), [0.47, 0.43, 0.37]),
			);
	} else if (kind === "slabs") {
		for (let i = 0; i < many; i++)
			for (let k = 0; k < 5; k++)
				board(
					shape,
					f,
					[from + i * w + 0.07, 0.02 + k * 0.31, -0.03],
					[from + (i + 1) * w - 0.07, 0.02 + k * 0.31 + 0.3, 0.03],
					{
						...grey,
						tint: toned(grey.tint, 0.96 + 0.04 * ((i * 3 + k) % 3)),
						seed: 50 + i + k,
					},
					{ but: "lr", laid: true },
				);
	} else if (kind === "steel") {
		for (const y of [0.12, 1.16]) {
			const at = (x: number): V => [x, y, 0];
			swept(shape, f, [at(from), at(to)], oblong(0.045, 0.045), steel);
		}
		const some = Math.round(long / 0.125);
		for (let i = 1; i < some; i++) {
			const x = from + (long * i) / some;
			board(
				shape,
				f,
				[x - 0.009, 0.14, -0.009],
				[x + 0.009, 1.15, 0.009],
				steel,
				{ but: "td" },
			);
		}
	} else if (kind === "mesh") {
		for (const y of [0.1, 1.8])
			swept(
				shape,
				f,
				[
					[from, y, 0],
					[to, y, 0],
				],
				rounded(0.04, 6),
				steel,
				{ smooth: true },
			);
		quad(
			shape,
			f,
			[
				[from, 0.12, 0],
				[to, 0.12, 0],
				[to, 1.8, 0],
				[from, 1.8, 0],
			],
			{ stuff: "mesh", tint: toned(paint, 0.95), seed: 1 },
			{ from: [from, 0] },
		);
		quad(
			shape,
			f,
			[
				[to, 0.12, 0],
				[from, 0.12, 0],
				[from, 1.8, 0],
				[to, 1.8, 0],
			],
			{ stuff: "mesh", tint: toned(paint, 0.95), seed: 1 },
			{ from: [-to, 0] },
		);
	} else {
		board(
			shape,
			f,
			[from, 0, -0.05],
			[to, 0.38, 0.05],
			{ ...grey, tint: [0.6, 0.6, 0.58] },
			{ but: "d", laid: true },
		);
		for (let i = 0; i < many; i++) {
			const [a, b] = [from + i * w + 0.05, from + (i + 1) * w - 0.05];
			quad(
				panes,
				f,
				[
					[a, 0.44, 0],
					[b, 0.44, 0],
					[b, 1.45, 0],
					[a, 1.45, 0],
				],
				PANE,
				{ from: [a, 0] },
			);
		}
		swept(
			shape,
			f,
			[
				[from, 1.49, 0],
				[to, 1.49, 0],
			],
			oblong(0.06, 0.05),
			steel,
		);
	}
}

/** All of it. `open`: places along its ends and its back where one goes in and out. */
export function deck(
	made: Made,
	platform: Platform,
	look: Lasting,
	fresh: Renewed,
	holes: readonly Rect[],
) {
	const { front, back, rails } = platform;
	walls(made.shape, platform, look, fresh);
	floored(made.shape, platform, look, fresh, holes);
	if (rails.front) lipped(made.shape, platform, look, front, 1, holes);
	if (rails.back) lipped(made.shape, platform, look, back, -1, holes);
}
