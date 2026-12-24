import { type V } from "../vector";
import { tube, works, type Works } from "../works/shape";
import { wallOf } from "./built";
import { joiner } from "./joiner";
import { boardIn, ridgeEnd, ridgeOf, tiledFace } from "./roofs";
import type { Place } from "./kinds";
import type { Thing } from "./models";

/**
 * Gates that a garden's path goes through, and what shuts the garden off on either side of them. Their axes: `right` of
 * the path's middle, up from its stones, and `away` along it. What they join reaches out to `out` on either side.
 */
export type Gate = { works: Works; things: Thing[] };
const upright: V = [0, 0, 1];
const dark = (shade: number, seed: number) =>
	({ stuff: "polished", shade, seed }) as const;

/** Under a roof of tiles, in a wall of rammed earth. */
export function tiledGate(place: Place, out_: number, seed: number): Gate {
	const out = works();
	const { put } = joiner(out, place);
	const [post, back] = [1.5, 1.55];
	const [ridge, middle] = [4.35, 0.55];
	const [eaves, reach, half] = [3.36, 1.85, 2.75];
	const stone = { stuff: "dressed", shade: 0.9, seed: 3 } as const;
	for (const side of [-1, 1]) {
		const right = side * post;
		put(
			[right, -0.1, 0],
			[right, 3.3, 0],
			[0.3, 0.3],
			dark(1, 3 + side),
			upright,
		);
		put(
			[side * 1.42, -0.1, back],
			[side * 1.42, 3.0, back],
			[0.19, 0.19],
			dark(1, 13 + side),
			upright,
		);
		put([right - 0.26, 0.01, 0], [right + 0.26, 0.01, 0], [0.16, 0.5], stone);
		put(
			[side * 1.42 - 0.18, 0.0, back],
			[side * 1.42 + 0.18, 0.0, back],
			[0.14, 0.36],
			stone,
		);
		put(
			[side * 1.45, 2.2, 0],
			[side * 1.45, 2.2, back],
			[0.16, 0.1],
			dark(0.9, 5),
		);
		put(
			[side * 1.45, 3.02, -0.95],
			[side * 1.45, 3.02, 2.05],
			[0.2, 0.15],
			dark(0.92, 6),
		);
		// A leaf of its door, thrown open: boards between two rails.
		const leaf = side * 1.27;
		put([leaf, 1.22, 0.2], [leaf, 1.22, 1.46], [2.2, 0.05], {
			stuff: "plank",
			shade: 0.68,
			seed: 12 + side,
		});
		for (const up of [0.22, 1.2, 2.2])
			put([leaf, up, 0.19], [leaf, up, 1.47], [0.13, 0.085], dark(0.95, 8));
		wallOf(out, place, [side * 1.72, 0], [side * out_, 0], seed + side, {
			ends: true,
		});
	}
	put([-2.35, 2.78, 0], [2.35, 2.78, 0], [0.34, 0.26], dark(0.95, 9));
	put([-2.2, 3.17, back], [2.2, 3.17, back], [0.16, 0.13], dark(0.95, 10));
	put([-2.2, 3.17, -0.9], [2.2, 3.17, -0.9], [0.16, 0.13], dark(0.95, 11));
	put([0, 2.96, 0], [0, 3.95, middle], [0.16, 0.2], dark(0.95, 12), upright);
	const rise = (ridge - eaves) / reach;
	for (const way of [-1, 1]) {
		// (Under the ridge the two slopes run into each other: at their ends one lies within the other.)
		const wide = way < 0 ? half : half - 0.006;
		const line = (up: number, along: number, aside: number): [V, V] => [
			[-aside, up, along],
			[aside, up, along],
		];
		const low = middle + way * reach;
		tiledFace(
			out,
			place,
			line(eaves + 0.2, low, wide),
			line(ridge + 0.2, middle, wide),
			{ rows: 0.27, seed: 11 + way },
		);
		boardIn(
			out,
			place,
			[
				...line(eaves + 0.12, low - way * 0.04, wide - 0.035),
				...line(ridge + 0.12, middle, wide - 0.035).reverse(),
			],
			[0, 1, 0],
			0.04,
			{ ...dark(0.75, 4), along: [1, 0, 0] },
		);
		for (let k = 0; k <= 17; k++) {
			const right = (k - 8.5) * 0.31;
			put(
				[right, eaves + 0.045 + rise * 0.05, low - way * 0.05],
				[right, ridge + 0.045 - rise * 0.05, middle + way * 0.05],
				[0.07, 0.055],
				dark(1, k),
			);
		}
	}
	const top: [V, V] = [
		[-half + 0.08, ridge + 0.17, middle],
		[half - 0.08, ridge + 0.17, middle],
	];
	ridgeOf(out, place, ...top, { layers: 5, wide: 0.3 });
	return {
		works: out,
		things: top.map((at, k) =>
			ridgeEnd(
				place,
				[at[0], at[1] - 0.04, at[2]],
				[k ? 1 : -1, 0, 0],
				[0.62, 0.44, 0.15],
				3 + k,
			),
		),
	};
}

/** A fence of split bamboo from `a` to `b`, each `right` and `away`: rails before and behind it, and posts. */
export function bambooFence(
	out: Works,
	place: Place,
	a: readonly [number, number],
	b: readonly [number, number],
	seed: number,
) {
	const { put } = joiner(out, place);
	const high = 1.72;
	const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
	const [dx, dy] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
	const at = (l: number, h: number, w: number): V => [
		a[0] + dx * l - dy * w,
		h,
		a[1] + dy * l + dx * w,
	];
	// (Its foot is in the moss.)
	put(
		at(0, high / 2 - 0.06, 0),
		at(long, high / 2 - 0.06, 0),
		[high + 0.12, 0.024],
		{
			stuff: "slats",
			seed,
		},
	);
	const cane = (from: V, to: V, radius: number, own: number) =>
		tube(
			out,
			[
				[place(...from), radius],
				[place(...to), radius],
			],
			{ stuff: "bamboo", seed: own, sides: 8 },
		);
	for (const w of [-0.034, 0.034])
		for (let k = 0; k < 5; k++)
			cane(
				at(0, 0.18 + k * 0.35, w),
				at(long, 0.18 + k * 0.35, w),
				0.021,
				seed + k + (w > 0 ? 9 : 0),
			);
	cane(
		at(-0.03, high + 0.035, 0),
		at(long + 0.03, high + 0.035, 0),
		0.055,
		seed + 21,
	);
	const many = Math.ceil(long / 1.8);
	for (let k = 0; k <= many; k++)
		put(
			at((long * k) / many, -0.3, 0.075),
			at((long * k) / many, high - 0.03, 0.075),
			[0.09, 0.09],
			{ stuff: "bark", shade: 0.8, seed: seed + k },
			upright,
		);
}

/** A small one under a roof of bark, in a fence of split bamboo. */
export function bambooGate(place: Place, out_: number, seed: number): Gate {
	const out = works();
	const { put } = joiner(out, place);
	const [post, ridge, eaves, reach, half] = [1.18, 2.98, 2.46, 0.95, 1.62];
	for (const side of [-1, 1]) {
		const right = side * post;
		tube(
			out,
			[
				[place(right, -0.3, 0), 0.085],
				[place(right, 2.75, 0), 0.075],
			],
			{ stuff: "bark", shade: 0.9, seed: 5 + side, sides: 10 },
		);
		put([right, 2.5, -0.72], [right, 2.5, 0.72], [0.09, 0.08], dark(1.05, 7));
		// Its door, folded back: a lattice of thin canes in a frame.
		const leaf = side * 1.05;
		for (const [low, high, from, to] of [
			[0.12, 0.12, 0.12, 1.02],
			[1.86, 1.86, 0.12, 1.02],
			[0.12, 1.86, 0.12, 0.12],
			[0.12, 1.86, 1.02, 1.02],
		] as const)
			tube(
				out,
				[
					[place(leaf, low, from), 0.024],
					[place(leaf, high, to), 0.024],
				],
				{ stuff: "bamboo", seed: 3, sides: 7 },
			);
		for (let k = -5; k <= 11; k++)
			for (const way of [-1, 1]) {
				// (Aslant, cut off by the frame.)
				const rise = 0.9;
				const foot = 0.12 + k * 0.17 + (way < 0 ? rise : 0);
				const [a, b] = [0, 0.9].map((l) => [l, foot + way * l]) as [
					[number, number],
					[number, number],
				];
				const cut = ([l, h]: readonly [number, number]) => {
					const held = Math.min(1.86, Math.max(0.12, h));
					return [l + (held - h) * way, held] as const;
				};
				const [p, q] = [cut(a), cut(b)];
				if (q[0] - p[0] < 0.08 || p[0] > 0.9 || q[0] < 0) continue;
				tube(
					out,
					[
						[place(leaf + way * 0.007, p[1], 0.12 + p[0]), 0.007],
						[place(leaf + way * 0.007, q[1], 0.12 + q[0]), 0.007],
					],
					{ stuff: "bamboo", shade: 1.05, seed: k + 20, sides: 5 },
				);
			}
		bambooFence(out, place, [side * 1.3, 0], [side * out_, 0], seed * 3 + side);
	}
	put([-1.5, 2.36, 0], [1.5, 2.36, 0], [0.13, 0.11], dark(1.05, 2));
	put(
		[-half + 0.06, ridge - 0.06, 0],
		[half - 0.06, ridge - 0.06, 0],
		[0.1, 0.1],
		dark(1, 4),
	);
	for (const way of [-1, 1]) {
		const face = (
			lift: number,
			past: number,
			thick: number,
			of: Parameters<typeof boardIn>[5],
		) => {
			const drop = (ridge - eaves) / reach;
			const low = eaves - drop * past + lift + thick;
			const side = half + past - (way < 0 ? 0 : 0.006);
			boardIn(
				out,
				place,
				[
					[-side, low, way * (reach + past)],
					[side, low, way * (reach + past)],
					[side, ridge + lift + thick, 0],
					[-side, ridge + lift + thick, 0],
				],
				[0, 1, 0],
				thick,
				of,
			);
		};
		face(0, 0, 0.025, { ...dark(0.8, 5), along: [1, 0, 0] });
		face(0.03, 0.06, 0.13, {
			stuff: "shingle",
			seed: 9 + way,
			along: [1, 0, 0],
		});
		for (let k = 0; k <= 9; k++)
			put(
				[(k - 4.5) * 0.33, eaves - 0.022, way * (reach - 0.03)],
				[(k - 4.5) * 0.33, ridge - 0.028, way * 0.02],
				[0.045, 0.045],
				dark(1.05, k),
			);
	}
	for (const side of [-1, 1])
		tube(
			out,
			[
				[place(-half - 0.02, ridge + 0.18, side * 0.05), 0.045],
				[place(half + 0.02, ridge + 0.18, side * 0.05), 0.045],
			],
			{ stuff: "bamboo", seed: 31 + side, sides: 9 },
		);
	return { works: out, things: [] };
}
