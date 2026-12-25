/**
 * The shape of a newborn that sleeps, wrapped in a cloth up to its chin, in numbers alone. Metres from its middle: it
 * lies on its back along x, its head on the side of +x and its face up, a little turned to the front, +z.
 */
import type { Mesh } from "../../algorithms/mesh";
import {
	add,
	cross,
	mix,
	smooth,
	sub,
	unit,
	type V,
} from "../../algorithms/vector";
import { sheet } from "../sheet";

const HEAD: V = [0.088, 0.02, 0.004];
const R = 0.054;
/** Along the bundle from the feet to the hood: x, how high its middle is, half its height and half its width. */
const bundle = [
	[-0.15, -0.024, 0.002, 0.002],
	[-0.147, -0.022, 0.018, 0.024],
	[-0.132, -0.018, 0.033, 0.042],
	[-0.1, -0.012, 0.045, 0.054],
	[-0.05, -0.006, 0.053, 0.065],
	[0, -0.004, 0.056, 0.072],
	[0.035, -0.005, 0.055, 0.07],
	[0.062, -0.007, 0.055, 0.064],
	[0.09, -0.008, 0.056, 0.063],
	[0.118, -0.006, 0.049, 0.055],
	[0.138, -0.002, 0.034, 0.038],
	[0.148, 0.001, 0.016, 0.018],
	[0.151, 0.002, 0.001, 0.001],
] as const;
const LAST = bundle.length - 1;

/** Smoothly through the rows above: `t` counts them. */
function along(t: number) {
	const i = Math.min(LAST - 1, Math.max(0, Math.floor(t)));
	const at = (k: number) => bundle[Math.min(LAST, Math.max(0, k))]!;
	const u = t - i;
	return [0, 1, 2, 3].map((k) => {
		const [p, a, b, q] = [-1, 0, 1, 2].map((by) => at(i + by)[k]!) as [
			number,
			number,
			number,
			number,
		];
		const bend = 2 * p - 5 * a + 4 * b - q + u * (3 * (a - b) + q - p);
		return a + (u * (b - p + u * bend)) / 2;
	}) as [number, number, number, number];
}
/** A place on the cloth: `round` is in radians from the way up towards the front, `off` how far out from the cloth. */
export function cloth(t: number, round: number, off = 0): V {
	const [x, y, high, wide] = along(t);
	const [h, w] = [Math.max(1e-4, high) + off, Math.max(1e-4, wide) + off];
	// Flatter where it lies.
	const down = Math.cos(round) < 0 ? 0.82 : 1;
	return [x, y + h * down * Math.cos(round), w * Math.sin(round)];
}
/** The way a surface faces that goes along with `a` and round with `b`. */
function faced(at: (a: number, b: number) => V, a: number, b: number): V {
	const e = 1e-3;
	return unit(
		cross(sub(at(a, b + e), at(a, b - e)), sub(at(a + e, b), at(a - e, b))),
	);
}
/** The cloth all round; `much` is where one end of it lies over the other. */
export function wrapped(rows = 40, around = 36): Mesh {
	return sheet(
		Array.from({ length: rows + 1 }, (_, i) => {
			const t = Math.min(LAST - 1e-3, Math.max(1e-3, (i / rows) * LAST));
			return Array.from({ length: around + 1 }, (_, j) => {
				const round = -(j / around) * 2 * Math.PI;
				return {
					at: cloth(t, round),
					out: faced(cloth, t, round),
					much: smooth(0, 1, 0.5 + 0.5 * Math.cos(round)),
				};
			});
		}),
	);
}

/** A narrow strip laid on a surface: `at` goes along it, from 0 to 1, a little over `out`. */
function strip(
	at: (t: number) => V,
	out: (t: number) => V,
	half: (t: number) => number,
	many: number,
	lean: number,
	much: (s: number) => number,
): Mesh {
	return sheet(
		Array.from({ length: many + 1 }, (_, i) => {
			const t = i / many;
			const ahead = unit(
				sub(at(Math.min(1, t + 0.01)), at(Math.max(0, t - 0.01))),
			);
			const up = out(t);
			const side = unit(cross(up, ahead));
			return [-1, 0, 1].map((s) => ({
				at: add(at(t), side, s * half(t)),
				out: unit(add(up, side, lean * s)),
				much: much(s),
			}));
		}),
	);
}
/** The hem of the cloth, from beside the chin over the breast and down to the feet; and a band that holds it together. */
export function hems(): Mesh[] {
	const on = (
		way: (t: number) => readonly [number, number],
		half: (t: number) => number,
	) =>
		strip(
			(t) => cloth(...way(t), 0.0016),
			(t) => faced(cloth, ...way(t)),
			half,
			40,
			0.5,
			(s) => 1 - Math.abs(s) * 0.4,
		);
	return [
		on(
			(t) => [mix(6.7, 1.6, t), mix(-0.75, 0.75, smooth(0, 1, t))],
			(t) => 0.0032 * Math.sin(Math.PI * Math.min(1, t * 1.02 + 0.02)) ** 0.4,
		),
		on(
			(t) => [3.75, mix(-Math.PI, Math.PI, t)],
			() => 0.0085,
		),
	];
}

/** A place on the head: `up` goes to the crown, `side` to the front, from the middle of the face, in radians. */
function face(up: number, side: number, off = 0): V {
	const r = R + off;
	// A baby's cheeks are fuller than its brow.
	const full =
		1 +
		0.07 *
			Math.exp(-(((up + 0.42) / 0.45) ** 2)) *
			smooth(0.1, 0.75, Math.abs(side));
	const [y, z] = [Math.cos(up) * Math.cos(side), Math.cos(up) * Math.sin(side)];
	return add(HEAD, [
		r * 1.03 * Math.sin(up),
		r * 0.97 * y * full,
		r * z * full,
	]);
}
const outOfHead = (at: V) => unit(sub(at, HEAD));
/** The head; `much` is how rosy it is. */
export function head(rows = 28, around = 40): Mesh {
	const rosy = (up: number, side: number) =>
		Math.exp(-(((up + 0.36) / 0.2) ** 2) - (side / 0.22) ** 2);
	return sheet(
		Array.from({ length: rows + 1 }, (_, i) => {
			const up = mix(-Math.PI / 2 + 1e-3, Math.PI / 2 - 1e-3, i / rows);
			return Array.from({ length: around + 1 }, (_, j) => {
				const side = -(j / around) * 2 * Math.PI;
				// (One cheek is half a turn either way from where the face begins.)
				const cheeks =
					rosy(up, side + 0.62) +
					rosy(up, side + 2 * Math.PI - 0.62) +
					rosy(up, side + 2 * Math.PI + 0.62);
				const at = face(up, side);
				return { at, out: outOfHead(at), much: 0.85 * cheeks };
			});
		}),
	);
}
/** Thin lines drawn on the face: two shut eyes, two brows, a nose and a mouth. */
export function lines(): Mesh[] {
	const bow =
		(up: number, side: number, wide: number, deep: number) => (t: number) =>
			face(
				up - deep * (1 - (2 * t - 1) ** 2),
				side + wide * (2 * t - 1),
				0.0007,
			);
	const line = (at: (t: number) => V, wide: number, many = 14) =>
		strip(
			at,
			(t) => outOfHead(at(t)),
			(t) => (wide / 2) * (0.35 + 0.65 * Math.sin(Math.PI * t)),
			many,
			0,
			() => 0,
		);
	return [
		line(bow(-0.1, 0.42, 0.23, 0.13), 0.0046),
		line(bow(-0.1, -0.42, 0.23, 0.13), 0.0046),
		line(bow(0.17, 0.42, 0.14, -0.06), 0.0026),
		line(bow(0.17, -0.42, 0.14, -0.06), 0.0026),
		line(bow(-0.33, 0, 0.055, 0.035), 0.002, 6),
		line(bow(-0.54, 0, 0.15, 0.07), 0.0034),
	];
}
/** Its hair: a cap down to the brow, thinner at the temples, and a lock or three that stand up. */
export function hair(rows = 12, around = 40): Mesh[] {
	const hem = (side: number) =>
		0.62 -
		0.16 * Math.cos(side) ** 2 +
		0.05 * Math.sin(side * 7) +
		0.04 * Math.sin(side * 11 + 1);
	const cap = sheet(
		Array.from({ length: rows + 1 }, (_, i) =>
			Array.from({ length: around + 1 }, (_, j) => {
				const side = -(j / around) * 2 * Math.PI;
				const up = mix(hem(side), Math.PI / 2 - 1e-3, i / rows);
				const at = face(up, side, 0.0004 + 0.0032 * smooth(0, 0.35, i / rows));
				return {
					at,
					out: outOfHead(at),
					much: 0.5 + 0.5 * Math.sin(side * 5),
				};
			}),
		),
	);
	const lock = (from: number, to: number, long: number) => {
		const at = (t: number) =>
			face(
				mix(1.05, 0.42, t) + 0.12 * long,
				mix(from, to, t),
				0.002 + 0.012 * Math.sin(Math.PI * t * 0.85),
			);
		return strip(
			at,
			(t) => outOfHead(at(t)),
			(t) =>
				0.0085 * (1 - t) ** 0.7 * (0.6 + 0.4 * Math.sin(Math.PI * t)) + 0.0004,
			12,
			0.6,
			(s) => (s ? 0 : 1),
		);
	};
	return [cap, lock(0.1, 0.42, 0), lock(-0.12, -0.3, 0.3), lock(0, 0.04, -0.4)];
}

/** How far below its middle the cloth ends. */
export const BELOW = Math.max(
	...Array.from(
		{ length: 60 },
		(_, i) => -cloth((i / 59) * (LAST - 0.01), Math.PI)[1],
	),
);

/** Where the hands hold it: under it, one beneath its back and one beneath its legs. */
export const grips = {
	left: gripAt(8, 1),
	right: gripAt(3.6, -1),
};
/** `t` counts the rows of the cloth, `g` is 1 for the side of the head. */
function gripAt(t: number, g: 1 | -1) {
	// A little towards whoever holds it, who is behind it.
	const round = Math.PI + 0.4;
	const palm = cloth(t, round);
	const out = faced(cloth, t, round);
	return { palm, into: unit([-out[0] - g * 0.25, -out[1], -out[2]]) };
}
