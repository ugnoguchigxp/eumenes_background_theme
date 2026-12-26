/** A way with walls, windows and a roof, level or up a slope: the inside of a footbridge, and the stairs that lead to it. */
import type { Along } from "../climbs/guard";
import {
	board,
	type Frame,
	type Of,
	type P,
	quad,
	type Rgb,
	toned,
} from "../house/pieces";
import { oblong, swept } from "../house/swept";
import type { V } from "../vector";
import type { Made } from "./roofs";
import { PANE } from "./roofs";

export type Walls = {
	/** What is under the windows: boards one over the other, sheets, or little, with glass almost from the floor. */
	of: "boards" | "sheets" | "glass";
	tint: Rgb;
	inner: Rgb;
	paint: Rgb;
	roof: { kind: "gable" | "flat"; of: Of; under: Of };
	/** From one post to the next. */
	bay: number;
};
/** How high its windows begin and end, and where its walls do. */
const HIGH = [2.2, 2.45] as const;
export const THICK = 0.07;

/** Along `line`, `half` metres to either side of its middle. `gaps`: places along it without a wall, on the left and on the right side. */
export function gallery(
	made: Made,
	f: Frame,
	line: readonly Along[],
	half: number,
	look: Walls,
	gaps: readonly [left: readonly P[], right: readonly P[]] = [[], []],
	{
		from = 0,
		ends = false,
		skirt = 0.3,
		into = 0,
		tall = 1,
	}: {
		from?: number;
		ends?: boolean;
		/** So far its walls go down below the line. */
		skirt?: number;
		/** So far its roof goes on, level, into another one. */
		into?: number;
		/** How much higher than usual it is. */
		tall?: number;
	} = {},
) {
	const [HEAD, TOP] = [HIGH[0] * tall, HIGH[1] * tall];
	const { shape, panes } = made;
	const sill = look.of === "glass" ? 0.28 : 1.02;
	const posts: Of = {
		stuff: look.of === "boards" ? "paint" : "iron",
		tint: look.paint,
		seed: 60,
	};
	const outer: Of = {
		stuff: look.of === "boards" ? "siding" : "paint",
		tint: look.tint,
		seed: 61,
	};
	const inner: Of = {
		stuff: look.of === "boards" ? "planks" : "paint",
		tint: look.inner,
		seed: 62,
	};
	const heightAt = (far: number) => {
		for (let i = 1; i < line.length; i++) {
			const [a, b] = [line[i - 1]!, line[i]!];
			if (far <= b[0] + 1e-6)
				return a[1] + ((b[1] - a[1]) * (far - a[0])) / (b[0] - a[0] || 1);
		}
		return line.at(-1)![1];
	};
	const stop = line.at(-1)![0];
	const knots = line
		.map(([far]) => far)
		.filter((far) => far > from + 0.05 && far < stop - 0.05);
	/** A face along the way at `x`, from one height over the floor to another; `out`: which way it looks. */
	const face = (
		x: number,
		out: -1 | 1,
		[a, b]: P,
		[low, up]: P,
		of: Of,
		into = shape,
		open = 1,
	) => {
		const [ya, yb] = [heightAt(a), heightAt(b)];
		const four: readonly [V, V, V, V] =
			out > 0
				? [
						[x, ya + low, -a],
						[x, yb + low, -b],
						[x, yb + up, -b],
						[x, ya + up, -a],
					]
				: [
						[x, yb + low, -b],
						[x, ya + low, -a],
						[x, ya + up, -a],
						[x, yb + up, -b],
					];
		quad(into, f, four, of, { from: [a, low], open: [open, open, open, open] });
	};
	for (const s of [-1, 1] as const) {
		const shut = gaps[s < 0 ? 0 : 1];
		const cuts = [
			from,
			...knots,
			stop,
			...shut.flat().filter((at) => at > from + 0.02 && at < stop - 0.02),
		].toSorted((a, b) => a - b);
		for (let i = 1; i < cuts.length; i++) {
			const [p, q] = [cuts[i - 1]!, cuts[i]!];
			if (q - p < 0.03) continue;
			const mid = (p + q) / 2;
			const free = shut.some(([a, b]) => mid > a && mid < b);
			const [x0, x1] = [s * half, s * (half + THICK)];
			// (Over a gap goes on what carries the roof.)
			face(x1, s, [p, q], [HEAD, TOP], outer);
			face(x0, -s as -1 | 1, [p, q], [HEAD, TOP], inner, shape, 0.8);
			if (free) continue;
			face(x1, s, [p, q], [-skirt, sill], outer);
			face(x0, -s as -1 | 1, [p, q], [-skirt, sill], inner, shape, 0.8);
			face(x1 - s * 0.03, s, [p, q], [sill, HEAD], PANE, panes);
			for (const y of [sill, HEAD])
				swept(
					shape,
					f,
					[p, q].map((far): V => [(x0 + x1) / 2, heightAt(far) + y, -far]),
					oblong(0.11, 0.055),
					posts,
				);
			const many = Math.max(1, Math.round((q - p) / look.bay));
			for (let k = 0; k <= many * 2; k++) {
				const far = Math.min(
					q - 0.03,
					Math.max(p + 0.03, p + ((q - p) * k) / (many * 2)),
				);
				const y = heightAt(far);
				const wide = k % 2 ? 0.018 : 0.045;
				if (k % 2 && look.of === "glass") continue;
				board(
					shape,
					f,
					[Math.min(x0, x1) + 0.012, y + (k % 2 ? sill : 0), -far - wide],
					[
						Math.max(x0, x1) - 0.012 + (k % 2 ? 0 : 0.03),
						y + HEAD,
						-far + wide,
					],
					posts,
					{ but: "td" },
				);
			}
			if (look.of === "boards")
				swept(
					shape,
					f,
					[p, q].map((far): V => [
						x1 - s * 0.03,
						heightAt(far) + (sill + HEAD) / 2,
						-far,
					]),
					oblong(0.03, 0.03),
					posts,
				);
		}
	}
	// Its roof, over all of it.
	const cuts = [
		from - 0.25,
		...knots,
		...(into ? [stop] : []),
		stop + (ends ? 0.25 : into),
	];
	const { kind, of, under } = look.roof;
	const wide = half + THICK + 0.28;
	const rise = kind === "gable" ? wide * 0.42 : 0.02;
	const t = 0.07;
	for (let i = 1; i < cuts.length; i++) {
		const [a, b] = [cuts[i - 1]!, cuts[i]!];
		const [ya, yb] = [
			heightAt(Math.max(from, a)) + TOP,
			heightAt(Math.min(stop, b)) + TOP,
		];
		const eaves = kind === "gable" ? -0.1 : 0;
		for (const s of [-1, 1] as const) {
			const [low, top] = [s * wide, 0];
			const four = (up: number): readonly [V, V, V, V] => {
				const own: readonly [V, V, V, V] = [
					[low, ya + eaves + up, -a],
					[low, yb + eaves + up, -b],
					[top, yb + rise + up, -b],
					[top, ya + rise + up, -a],
				];
				return s > 0 ? own : [own[1], own[0], own[3], own[2]];
			};
			quad(shape, f, four(t), of, { from: [a, 0] });
			const [p, q, r, u] = four(0);
			quad(shape, f, [q, p, u, r], under, { open: [0.8, 0.8, 0.8, 0.8] });
			swept(
				shape,
				f,
				[
					[low, ya + eaves + t / 2, -a],
					[low, yb + eaves + t / 2, -b],
				],
				oblong(0.05, kind === "flat" ? 0.26 : 0.13),
				posts,
				{ ends: true },
			);
		}
	}
	for (const [far, out] of [
		[from - 0.25, 1],
		...(ends ? [[stop + 0.25, -1]] : []),
	] as [number, 1 | -1][]) {
		const y = heightAt(Math.min(stop, Math.max(from, far))) + TOP;
		const [z, eaves] = [-far, kind === "gable" ? -0.1 : 0];
		for (const s of [-1, 1])
			swept(
				shape,
				f,
				[
					[s * wide, y + eaves + t / 2, z],
					[0, y + rise + t / 2, z],
				],
				oblong(0.05, 0.16),
				posts,
			);
		if (kind !== "gable") continue;
		// The three corners under the roof's end.
		const at = far + out * 0.25;
		const three: readonly [V, V, V, V] = [
			[-half - THICK, y, -at],
			[half + THICK, y, -at],
			[0, y + rise * 0.96, -at],
			[0, y + rise * 0.96, -at],
		];
		quad(
			shape,
			f,
			out > 0 ? three : [three[1], three[0], three[2], three[3]],
			outer,
		);
		quad(shape, f, out > 0 ? [three[1], three[0], three[2], three[3]] : three, {
			...inner,
			tint: toned(inner.tint, 0.9),
		});
	}
	if (!ends) return;
	// Shut at its far end by a wall with a window in it, and at its near one too.
	for (const [far, out] of [
		[from, 1],
		[stop, -1],
	] as const) {
		const y = heightAt(far);
		const wall = (
			x: P,
			up: P,
			own: Of,
			into: typeof shape,
			way: 1 | -1,
			off = 0,
		) => {
			const z = -far + off;
			const four: readonly [V, V, V, V] = [
				[x[0], y + up[0], z],
				[x[1], y + up[0], z],
				[x[1], y + up[1], z],
				[x[0], y + up[1], z],
			];
			quad(
				into,
				f,
				way > 0 ? four : [four[1], four[0], four[3], four[2]],
				own,
				{ from: [x[0], up[0]] },
			);
		};
		const w: P = [-half - THICK, half + THICK];
		wall(w, [-skirt, sill], outer, shape, out);
		wall(w, [HEAD, TOP], outer, shape, out);
		wall([-half, half], [0, sill], inner, shape, -out as 1 | -1, -out * THICK);
		wall(
			[-half, half],
			[HEAD, TOP],
			inner,
			shape,
			-out as 1 | -1,
			-out * THICK,
		);
		wall([-half, half], [sill, HEAD], PANE, panes, out, -out * 0.03);
		for (const x of [-half, 0, half])
			board(
				shape,
				f,
				[x - 0.04, y + sill, -far - 0.05],
				[x + 0.04, y + HEAD, -far + 0.05],
				posts,
				{ but: "td" },
			);
		for (const up of [sill, HEAD])
			board(
				shape,
				f,
				[-half, y + up - 0.03, -far - 0.052],
				[half, y + up + 0.03, -far + 0.052],
				posts,
				{ but: "lr" },
			);
	}
}
