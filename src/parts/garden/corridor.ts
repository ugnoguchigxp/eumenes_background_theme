import { randomOf } from "../random";
import { add, dot, length, mix, scale, sub, unit, type V } from "../vector";
import { beam, slab, tube, works, type Works } from "../works/shape";
import { veranda } from "./kinds";

/**
 * An open corridor from one hall to the next: as wide as a veranda, under a roof of cypress bark of its own. Metres
 * over its floor: the undersides of its roof's boards at the ridge and at the eaves, the latter `over` from its middle.
 */
export const corridor = {
	half: veranda.wide / 2,
	ridge: 3.32,
	eaves: 2.52,
	over: 2.1,
	/** Its posts stand so far from the middle, and so far apart at the most. */
	posts: 1.4,
	bay: 2.7,
} as const;
/** The thickness of its bark. */
const BARK = 0.14;

/** Where a corridor bends: its corners' places on the middle of its floor. */
type Line = readonly V[];
/** Which way right of it is at each of `line`'s corners, long enough that what lies along it keeps its width through a bend. */
function sidesOf(line: Line) {
	const rights = line.slice(1).map((b, i): V => {
		const d = unit(sub(b, line[i]!));
		return [-d[2], 0, d[0]];
	});
	return line.map((_, i): V => {
		const [a, b] = [rights[i - 1] ?? rights[i]!, rights[i] ?? rights[i - 1]!];
		return scale(add(a, b), 1 / (1 + dot(a, b)));
	});
}

/** Where its posts stand: how far along `line`'s piece `piece`, 0 to 1. None at its very ends, where halls stand. */
export function baysOf(line: Line) {
	const all: { piece: number; t: number }[] = [];
	line.slice(1).forEach((b, piece) => {
		const long = length(sub(b, line[piece]!));
		const many = Math.max(1, Math.ceil(long / corridor.bay));
		for (let k = piece ? 0 : 1; k < many; k++) all.push({ piece, t: k / many });
	});
	return all;
}

/** The feet of the lanterns that hang under the ridge of one that goes over water, between every other two posts. */
export const LAMP = 2.36;
export const lampsOf = (line: Line) =>
	baysOf(line)
		.filter((_, k) => k % 2 === 1)
		.map(({ piece, t }) => {
			const way = sub(line[piece + 1]!, line[piece]!);
			const many = Math.max(1, Math.ceil(length(way) / corridor.bay));
			return {
				at: add(add(line[piece]!, way, t + 0.5 / many), [0, 1, 0], LAMP),
				along: unit(way),
			};
		});

/** The corridor along `line`, whose floor lies `up` over the ground; `fine`: with lattice in its rails, paper under its beams and lanterns. */
export function corridorOf(
	line: Line,
	up: number,
	seed: number,
	fine = false,
): Works {
	const out = works();
	const random = randomOf(seed, 431);
	const sides = sidesOf(line);
	const { half, ridge, eaves, over, posts } = corridor;
	const last = line.length - 1;
	/** At corner `k`, `u` to the right of the middle and `h` over the floor; at the corridor's ends so far `short` of it. */
	const at = (k: number, u: number, h: number, short = 0): V => {
		const p = add(add(line[k]!, sides[k]!, u), [0, 1, 0], h);
		if (!short || (k && k < last)) return p;
		return add(p, unit(sub(line[k ? last - 1 : 1]!, line[k]!)), short);
	};
	const between = (piece: number, t: number, u: number, h: number): V => {
		const [a, b] = [at(piece, u, h), at(piece + 1, u, h)];
		return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
	};
	const rise = (ridge - eaves) / over;
	/** The underside of the roof's boards. */
	const under = (u: number) => ridge - rise * Math.abs(u);
	const wood = (shade: number, own = 0) =>
		({ stuff: "polished", shade, seed: own }) as const;

	/** What lies side by side ends a little before what was laid earlier: so no two ends are in one plane. */
	let laid = 0;
	const shorter = () => 0.002 * ++laid;
	/** A beam along piece `i`, `u` right of its middle and `h` over the floor: cut to meet the next one in the corner. */
	const mitred = (
		i: number,
		u: number,
		h: number,
		[tall, wide]: readonly [number, number],
		of: Omit<Parameters<typeof slab>[3], "along">,
	) => {
		const short = shorter();
		slab(
			out,
			(
				[
					[i, -1],
					[i, 1],
					[i + 1, 1],
					[i + 1, -1],
				] as const
			).map(([k, w]) => at(k, u + (w * wide) / 2, h + tall / 2, short)),
			tall,
			{ ...of, along: sub(line[i + 1]!, line[i]!) },
		);
	};
	for (let i = 0; i < last; i++) {
		laid = 0;
		const d = unit(sub(line[i + 1]!, line[i]!));
		const right: V = [-d[2], 0, d[0]];
		slab(
			out,
			[
				at(i, -half, 0),
				at(i, half, 0),
				at(i + 1, half, 0),
				at(i + 1, -half, 0),
			],
			0.04,
			{ stuff: "floor", along: d },
		);
		for (const side of [-1, 1]) {
			const rail = (
				u: number,
				h: number,
				size: readonly [number, number],
				shade: number,
			) => mitred(i, side * u, h, size, wood(shade, 4 + i));
			rail(half - 0.06, -0.145, [0.2, 0.1], 0.8);
			rail(posts, under(posts) - 0.17, [0.2, 0.12], 0.95);
			rail(posts, 0.1, [0.07, 0.07], 0.95);
			rail(posts, 0.3, [0.05, 0.05], 0.9);
			tube(
				out,
				[
					[at(i, side * posts, 0.52), 0.034],
					[at(i + 1, side * posts, 0.52), 0.034],
				],
				{ ...wood(1.1, 7), sides: 8 },
			);
			/** One face of the roof, its underside `lift` over the boards' and so far out, `thick` through. */
			const face = (
				lift: number,
				thick: number,
				past: number,
				stuff: "polished" | "shingle",
				shade: number,
			) => {
				const [low, high] = [under(over + past), ridge].map(
					(h) => h + lift + thick,
				) as [number, number];
				const [a, b] = side > 0 ? [i, i + 1] : [i + 1, i];
				const short = shorter();
				slab(
					out,
					[
						at(a, 0, high, short),
						at(a, side * (over + past), low, short),
						at(b, side * (over + past), low, short),
						at(b, 0, high, short),
					],
					thick,
					{ stuff, shade, seed: i * 3 + side, along: d },
				);
			};
			face(0, 0.02, 0, "polished", 0.85);
			face(0.024, 0.045, 0.03, "polished", 0.75);
			face(0.074, BARK, 0.09, "shingle", 1);
			// (Rafters square to the ridge; the last ones before a bend give way to the corner's own.)
			const long = length(sub(line[i + 1]!, line[i]!));
			const many = Math.floor(long / 0.45);
			for (let k = 0; k <= many; k++) {
				const from = add(line[i]!, d, (long - many * 0.45) / 2 + k * 0.45);
				const ends = [0.02, over - 0.04].map((u) =>
					add(add(from, right, side * u), [0, 1, 0], under(u) - 0.034),
				) as [V, V];
				const past = [i, i + 1].some((corner) => {
					if (corner === 0 || corner === last) return false;
					const off = sub(ends[1], line[corner]!);
					// (Beyond the line that the two faces meet in.)
					const m = sides[corner]!;
					const across: V = [m[2], 0, -m[0]];
					return (
						dot(off, across) * dot(d, across) * (corner === i ? 1 : -1) < 0
					);
				});
				if (!past)
					beam(out, ...ends, [0.07, 0.055], {
						...wood(1, Math.floor(random() * 40)),
					});
			}
		}
		mitred(i, 0, ridge - 0.12, [0.18, 0.12], wood(0.92, 21));
		const top = ridge + 0.074 + BARK;
		mitred(i, 0, top + 0.03, [0.13, 0.3], {
			stuff: "shingle",
			shade: 0.85,
			seed: 11 + i,
		});
		tube(
			out,
			[
				[at(i, 0, top + 0.12, -0.02), 0.07],
				[at(i + 1, 0, top + 0.12, -0.02), 0.07],
			],
			{ stuff: "tile", seed: 5, sides: 9 },
		);
	}
	for (const { piece, t } of baysOf(line)) {
		const d = unit(sub(line[piece + 1]!, line[piece]!));
		const seen = Math.floor(random() * 90);
		for (const side of [-1, 1]) {
			const place = (h: number) => between(piece, t, side * posts, h);
			beam(out, place(-up - 0.09), place(under(posts) - 0.2), [0.13, 0.13], {
				...wood(1.02, seen + side),
				up: d,
			});
			const foot = place(-up + 0.02);
			beam(out, add(foot, d, -0.16), add(foot, d, 0.16), [0.14, 0.32], {
				stuff: "dressed",
				shade: 0.9,
				seed: 3,
			});
		}
		beam(
			out,
			between(piece, t, -posts, under(posts) - 0.35),
			between(piece, t, posts, under(posts) - 0.35),
			[0.17, 0.11],
			{ ...wood(0.96, seen + 4) },
		);
		beam(
			out,
			between(piece, t, 0, under(posts) - 0.28),
			between(piece, t, 0, ridge - 0.16),
			[0.1, 0.1],
			{ ...wood(1, seen + 9), up: d },
		);
	}
	if (!fine) return out;
	for (const { at: foot } of lampsOf(line))
		tube(
			out,
			[
				[add(foot, [0, 1, 0], 0.33), 0.007],
				[add(foot, [0, 1, 0], ridge - 0.17 - LAMP), 0.007],
			],
			{ stuff: "iron", seed: 2, sides: 5 },
		);
	const bays = baysOf(line);
	// (From post to post, and at its ends from the halls to the first and the last.)
	for (let piece = 0; piece < last; piece++) {
		const stands = bays.filter((bay) => bay.piece === piece).map(({ t }) => t);
		const stops = [...(piece ? [] : [0]), ...stands, 1];
		const long = length(sub(line[piece + 1]!, line[piece]!));
		const d = unit(sub(line[piece + 1]!, line[piece]!));
		for (const [k, begin] of stops.slice(0, -1).entries())
			for (const side of [-1, 1])
				lattice(piece, side, begin, stops[k + 1]!, long, d);
	}
	/** Between two posts: short uprights by turns over and under the middle rail, and up under the beam panes of paper. */
	function lattice(
		piece: number,
		side: number,
		begin: number,
		end: number,
		long: number,
		d: V,
	) {
		const [a, b] = [begin + 0.055 / long, end - 0.055 / long];
		const place = (t: number, h: number) =>
			between(piece, mix(a, b, t), side * posts, h);
		const wide = (b - a) * long;
		const many = Math.max(2, Math.round(wide / 0.25));
		for (let k = 1; k < many; k++) {
			const [low, high] = k % 2 ? [0.13, 0.28] : [0.32, 0.492];
			beam(out, place(k / many, low), place(k / many, high), [0.032, 0.032], {
				...wood(0.95, k),
				up: d,
			});
		}
		const [foot, top] = [under(posts) - 0.62, under(posts) - 0.275];
		beam(out, place(0, foot), place(1, foot), [0.05, 0.075], wood(0.95, 31));
		const panes = Math.max(2, Math.round(wide / 0.34));
		for (let k = 1; k < panes; k++)
			beam(
				out,
				place(k / panes, foot + 0.027),
				place(k / panes, top),
				[0.018, 0.03],
				{ ...wood(1, k + 3), up: d },
			);
		const middle = (foot + top) / 2 + 0.012;
		beam(out, place(0, middle), place(1, middle), [0.016, 0.026], wood(1, 17));
		beam(
			out,
			// (Let into the posts, and not in one plane with the bars' ends.)
			place(0.005, middle + 0.004),
			place(0.995, middle + 0.004),
			[top - foot - 0.04, 0.006],
			{ stuff: "paper", shade: 1, seed: 3 },
		);
	}
	return out;
}
