/** Beards that stand off the face. The lips stay free. */
import { randomOf } from "../../src/algorithms/random";
import { add, dirOf, type P, type Skull, smooth, sub, unit } from "./hair-head";
import { type Solids, solids } from "./hair-mesh";
import type { Art, Piece } from "./piece";

/** Those of the beards that are built and not only painted. */
export const fullBeards = [
	{ name: "full", label: "全体" },
	{ name: "longFull", label: "長いひげ" },
	{ name: "bigMoustache", label: "立派な口ひげ" },
	{ name: "longGoatee", label: "長いあごひげ" },
];

/** A place on the face by width and height; below the chin it hangs in front of the throat. */
function chinned(skull: Skull, x: number, y: number, off: number): P {
	const least = skull.chin + 0.014;
	const p = skull.front(x, Math.max(y, least), off);
	if (y >= least) return p;
	return [p[0], y, p[2] - (least - y) * 0.42];
}

/** Knots of an edge of a beard from the middle (0) to the ear (1), on the person's left. */
type Edge = [across: number, place: P][];
const along = (edge: Edge, s: number): P => {
	let i = 0;
	while (i + 2 < edge.length && edge[i + 1]![0] < s) i++;
	const [a, b] = [edge[i]!, edge[i + 1]!];
	const t = Math.min(1, Math.max(0, (s - a[0]) / (b[0] - a[0])));
	return add(a[1], sub(b[1], a[1]), t);
};
/** A knot on the face by millimetres across and a height, or by a direction from the skull's middle. */
const faced = (skull: Skull, x: number, y: number) =>
	chinned(skull, x / 1000, y, 0);
const sided = (skull: Skull, down: number, round: number) =>
	skull.at(dirOf(down, round), 0);

/**
 * On the skin, `off` above it. What is `free` of it is left where it hangs below the edge of the jaw, but
 * never within the skin.
 */
function laid(skull: Skull, p: P, off: number, proud: number, free: number): P {
	const edge = skull.jaw(p[0] - skull.c[0]);
	const hangs = free * smooth(edge + 0.01, edge - 0.002, p[1]);
	const own: P = [p[0], p[1], p[2] + off * hangs];
	// What hangs far below the chin lies before the breast.
	const deep = hangs * smooth(skull.chin - 0.01, skull.chin - 0.035, p[1]);
	const before = skull.clear(own, true, 0.008 + off);
	const rel = sub(add(own, sub(before, own), deep), skull.c);
	const d = unit(rel);
	// Proud of the jaw, which the head's radius falls a little short of.
	const least = skull.radius(d) + off + proud;
	const far = Math.hypot(...rel);
	return add(skull.c, d, least + Math.max(0, far - least) * hangs);
}

/** Ends of hair along `count` places, uneven in length, breadth and lean: 0 between them, 1 at the longest. */
function ends(count: number, seed: number, [least, most]: [number, number]) {
	const next = randomOf(seed);
	const out: number[] = [];
	while (out.length < count) {
		const wide = Math.round(least + (most - least) * next());
		const [long, lean] = [0.3 + 0.7 * next(), 0.3 + 0.4 * next()];
		for (let k = 0; k < wide; k++) {
			const t = k / wide;
			out.push(long * (t < lean ? t / lean : (1 - t) / (1 - lean)));
		}
	}
	return out;
}

/** The shell between an upper and a lower edge, both sides alike but for the ends of its hair. */
function shell(
	all: Solids,
	skull: Skull,
	upper: Edge,
	lower: Edge,
	thick: number,
	/** How far the ends of its hair stand out below, and to the side; and from where on it lies on the skin. */
	[deep, wild, till]: [number, number, number],
) {
	const columns = 96;
	const rows = 10;
	// Lined up to its upper edge: past the far cheek one looks into it.
	const inner = [rows - 1, rows - 4, rows - 7, 1];
	const points: P[] = [];
	const uvs: number[] = [];
	const lines: number[] = [];
	const [tips, tufts, cheek] = [
		ends(columns + 1, 5, [3, 8]),
		ends(columns + 1, 17, [3, 6]),
		ends(columns + 1, 29, [2, 5]),
	];
	for (let j = 0; j < rows + inner.length; j++)
		for (let i = 0; i <= columns; i++) {
			const k = (i / columns) * 2 - 1;
			const s = Math.abs(k);
			const t = (j < rows ? j : inner[j - rows]!) / (rows - 1);
			// The upper edge is ragged as well, where it crosses the cheek.
			const from = add(
				along(upper, s),
				[0, 1, 0],
				cheek[i]! * 0.002 * smooth(0.4, 0.52, s) * smooth(0.95, 0.8, s),
			);
			const to = add(
				along(lower, s),
				[0, -1, 0],
				tips[i]! * deep * smooth(0.95, 0.5, s),
			);
			const place = add(from, sub(to, from), t);
			// Close to the skin up beside the ear.
			const close = 0.12 + 0.88 * smooth(1, 0.62, s);
			// Beside the jaw single locks stand off it, and are seen against what lies behind.
			const stray =
				wild * tufts[(i + 5 * j) % columns]! * smooth(0.3, 0.8, t) * close;
			const off =
				j < rows
					? 0.0015 -
						0.003 * smooth(0.12, 0, t) +
						thick * close * Math.sin(Math.min(1, t * 0.85) * Math.PI) +
						stray
					: -0.001;
			const own = laid(
				skull,
				place,
				off,
				// It comes out of the painted one: with a gap one would look into it past the far cheek.
				0.005 * smooth(1.05, 0.7, s) * smooth(-0.05, 0.3, t),
				smooth(till + 0.12, till, s) * smooth(0, 0.35, t),
			);
			const p: P = k < 0 ? [2 * skull.c[0] - own[0], own[1], own[2]] : own;
			points.push(p);
			uvs.push(i / columns, 0.02 + 0.96 * t);
			// On the cheek and at the ear it begins without a line.
			lines.push(
				j < rows
					? Math.min(1, Math.max(0, (j - 2) / 3)) * smooth(0.97, 0.88, s)
					: 0,
			);
		}
	const faces: number[] = [];
	const wide = columns + 1;
	for (let j = 0; j + 1 < rows + inner.length; j++)
		for (let i = 0; i < columns; i++) {
			const a = j * wide + i;
			faces.push(a, a + wide, a + 1, a + 1, a + wide, a + wide + 1);
		}
	all.plain(points, faces, uvs, lines);
}

/** A lock to either side from under the nose to the corner of the mouth and past it. */
function moustache(
	all: Solids,
	skull: Skull,
	{
		wide,
		reach,
		droop,
		line = 0.45,
		blunt = 2,
		deep = 0.5,
	}: {
		wide: number;
		reach: number;
		droop: number;
		line?: number;
		blunt?: number;
		/** How thick it is, as a part of how wide. */
		deep?: number;
	},
) {
	const at = (skull.nose + skull.mouth) / 2;
	for (const s of [1, -1]) {
		const path = [
			[-0.0015, at + 0.001, -0.004],
			[0.006, at + 0.0025, -0.001],
			[0.014, at + 0.002, 0.001],
			[0.022, at - 0.002, 0.003],
			[0.029 + reach * 0.4, at - 0.007 - droop * 0.4, 0.005],
			[0.033 + reach, at - 0.013 - droop, 0.005],
		].map(([x, y, off]) => chinned(skull, s * x!, y!, off!));
		all.lock(path, {
			wide,
			thick: wide * deep,
			root: 0.82,
			full: blunt,
			strip: s + 1,
			line,
		});
	}
}

/** Below the edge of the jaw, so far to the side and so high: hair that hangs from beside it. */
function hung(skull: Skull, x: number, y: number): P {
	const near = Math.min(x, 30) / 1000;
	const [, , z] = skull.front(near, skull.jaw(near) + 0.004, 0);
	const aside = x / 1000 - near;
	return [
		skull.c[0] + x / 1000,
		y,
		z + 0.004 - 0.9 * aside - 0.2 * Math.max(0, skull.chin - y),
	];
}

/** `art` is the hair's own picture, `mass` that of what is built as a whole. */
export function bearded(
	skull: Skull,
	name: string,
	art: Art,
	mass: Art,
): Piece[] {
	if (!fullBeards.some((b) => b.name === name)) return [];
	// A beard goes with the head alone, however low it hangs.
	const own = { ...skull, held: () => skull.held(skull.crown) };
	const [locks, all] = [solids(own), solids(own)];
	const { chin, mouth } = skull;
	if (name === "bigMoustache") {
		moustache(locks, skull, {
			wide: 0.026,
			reach: 0.012,
			droop: -0.004,
			blunt: 4,
			deep: 0.32,
		});
	} else if (name === "longGoatee") {
		const upper: Edge = [
			[0, faced(skull, 0, mouth - 0.017)],
			[0.6, faced(skull, 17, mouth - 0.016)],
			[1, faced(skull, 27, mouth - 0.012)],
		];
		const lower: Edge = [
			[0, hung(skull, 0, chin - 0.065)],
			[0.3, hung(skull, 7, chin - 0.054)],
			[0.6, hung(skull, 14, chin - 0.032)],
			[1, faced(skull, 25, chin + 0.012)],
		];
		shell(all, skull, upper, lower, 0.012, [0.016, 0, 1]);
		moustache(locks, skull, { wide: 0.011, reach: 0.006, droop: 0.008 });
	} else {
		const hangs = name === "longFull";
		// It begins under the mouth, whose corners go where a smile takes them; on the cheek it lies low, and narrows
		// to the ear.
		const upper: Edge = [
			[0, faced(skull, 0, mouth - 0.0125)],
			[0.18, faced(skull, 11, mouth - 0.0135)],
			[0.29, faced(skull, 22, mouth - 0.013)],
			[0.37, faced(skull, 31, mouth - 0.012)],
			[0.5, faced(skull, 38, mouth - 0.011)],
			[0.63, faced(skull, 48, mouth - 0.008)],
			[0.77, faced(skull, 58, mouth + 0.007)],
			[0.89, sided(skull, 104, 76)],
			[1, sided(skull, 90, 83)],
		];
		const under = (x: number, drop: number) =>
			hung(skull, x, skull.jaw(x / 1000) - drop);
		const lower: Edge = [
			...(hangs
				? ([
						[0, hung(skull, 0, chin - 0.086)],
						[0.14, hung(skull, 14, chin - 0.079)],
						[0.28, hung(skull, 32, chin - 0.074)],
						[0.42, hung(skull, 49, chin - 0.053)],
						[0.56, hung(skull, 61, chin - 0.018)],
						[0.68, hung(skull, 64, chin + 0.02)],
					] as Edge)
				: ([
						[0, under(0, 0.003)],
						[0.14, under(12, 0.003)],
						[0.28, under(23, 0.003)],
						[0.42, under(34, 0.003)],
						[0.56, under(44, 0.002)],
					] as Edge)),
			[0.8, sided(skull, 150, 56)],
			[0.92, sided(skull, 139, 74)],
			[1, sided(skull, 99, 83)],
		];
		if (hangs) {
			shell(all, skull, upper, lower, 0.018, [0.024, 0.007, 0.74]);
			moustache(locks, skull, { wide: 0.029, reach: 0.017, droop: 0.018 });
		}
		// Cut short its moustache is painted alone: it leaves the mouth its smile.
		else shell(all, skull, upper, lower, 0.0045, [0.006, 0.0052, 0.56]);
	}
	return [...all.piece("beard", mass), ...locks.piece("moustache", art)];
}
