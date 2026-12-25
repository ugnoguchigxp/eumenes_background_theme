/** Beards that stand off the face. The lips stay free. */
import { add, dirOf, type P, type Skull, smooth, sub, unit } from "./hair-head";
import { fallen, type Solids, solids } from "./hair-mesh";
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

/** Laid on the skin, `off` above it; below the chin it is left where it hangs. */
function laid(skull: Skull, p: P, off: number, jaw = 0.005): P {
	const rel = sub(p, skull.c);
	const hung = smooth(skull.chin + 0.02, skull.chin - 0.005, p[1]);
	const d = unit(rel);
	// Proud of the jaw, which the head's radius falls a little short of.
	const on = add(skull.c, d, skull.radius(d) + off + jaw);
	// What hangs below the chin lies before the breast.
	const own = skull.clear([p[0], p[1], p[2] + off], true, 0.008 + off);
	return add(on, sub(own, on), hung);
}

/** The shell between an upper and a lower edge, both sides alike. */
function shell(
	all: Solids,
	skull: Skull,
	upper: Edge,
	lower: Edge,
	thick: number,
) {
	const columns = 36;
	const rows = 10;
	const inner = [rows - 1, rows - 3];
	const points: P[] = [];
	const uvs: number[] = [];
	const lines: number[] = [];
	for (let j = 0; j < rows + inner.length; j++)
		for (let i = 0; i <= columns; i++) {
			const k = (i / columns) * 2 - 1;
			const s = Math.abs(k);
			const t = (j < rows ? j : inner[j - rows]!) / (rows - 1);
			const tuft = Math.abs(((i * 0.29) % 1) * 2 - 1) ** 1.6;
			// The upper edge is ragged as well, where it crosses the cheek.
			const from = add(
				along(upper, s),
				[0, 1, 0],
				tuft * 0.0045 * smooth(0.36, 0.5, s) * smooth(0.95, 0.8, s),
			);
			const to = add(
				along(lower, s),
				[0, -1, 0],
				tuft * 0.0065 * smooth(1, 0.8, s),
			);
			const place = add(from, sub(to, from), t);
			// Close to the skin up beside the ear.
			const close = 0.12 + 0.88 * smooth(1, 0.62, s);
			const off =
				j < rows
					? 0.0015 + thick * close * Math.sin(Math.min(1, t * 0.85) * Math.PI)
					: -0.001;
			const own = laid(skull, place, off, 0.005 * smooth(1.05, 0.7, s));
			const p: P = k < 0 ? [2 * skull.c[0] - own[0], own[1], own[2]] : own;
			points.push(p);
			uvs.push(0.265 + (0.73 * i) / columns, fallen(skull, p));
			lines.push(j === 0 ? 0.35 : j < rows ? 1 : 0);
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
	wide: number,
	reach: number,
	droop: number,
) {
	const at = (skull.nose + skull.mouth) / 2;
	for (const s of [1, -1]) {
		const path = [
			[0.0005, at + 0.001, -0.005],
			[0.011, at + 0.002, -0.001],
			[0.022, at - 0.002, 0.003],
			[0.03 + reach * 0.3, at - 0.009 - droop * 0.4, 0.007],
			[0.033 + reach, at - 0.014 - droop, 0.008],
		].map(([x, y, off]) => chinned(skull, s * x!, y!, off!));
		all.lock(path, {
			wide,
			thick: wide * 0.55,
			root: 0.75,
			full: 2,
			strip: s + 1,
			line: 0.45,
		});
	}
}

/** Points of hair standing down from the lower edge. */
function tufts(
	all: Solids,
	skull: Skull,
	lower: Edge,
	count: number,
	wide: number,
) {
	for (let k = 0; k < count; k++) {
		const across = (k / (count - 1)) * 2 - 1;
		const own = along(lower, Math.abs(across) * 0.34);
		const x = (own[0] - skull.c[0]) * Math.sign(across);
		const path = [
			laid(skull, [x * 0.86, own[1] + 0.024, own[2]], 0.009),
			laid(skull, [x * 0.95, own[1] + 0.006, own[2]], 0.009),
			laid(
				skull,
				[x * 0.9, own[1] - 0.012 + Math.abs(across) * 0.004, own[2]],
				0.004,
			),
		];
		all.lock(path, { wide, thick: wide * 0.4, root: 0.7, strip: k, line: 0.3 });
	}
}

export function bearded(skull: Skull, name: string, art: Art): Piece[] {
	if (!fullBeards.some((b) => b.name === name)) return [];
	// A beard goes with the head alone, however low it hangs.
	const all = solids({ ...skull, held: () => skull.held(skull.crown) });
	const { chin, mouth } = skull;
	if (name === "bigMoustache") {
		moustache(all, skull, 0.025, 0.008, 0.002);
	} else if (name === "longGoatee") {
		const upper: Edge = [
			[0, faced(skull, 0, mouth - 0.017)],
			[0.6, faced(skull, 17, mouth - 0.016)],
			[1, faced(skull, 27, mouth - 0.012)],
		];
		const lower: Edge = [
			[0, faced(skull, 0, chin - 0.065)],
			[0.6, faced(skull, 9, chin - 0.034)],
			[1, faced(skull, 25, chin + 0.012)],
		];
		shell(all, skull, upper, lower, 0.012);
		tufts(all, skull, lower, 3, 0.016);
		moustache(all, skull, 0.011, 0.006, 0.008);
	} else {
		const long = name === "longFull" ? 0.088 : 0.006;
		const upper: Edge = [
			[0, faced(skull, 0, mouth - 0.0125)],
			[0.22, faced(skull, 11, mouth - 0.0105)],
			[0.34, faced(skull, 21, mouth + 0.004)],
			[0.52, faced(skull, 40, mouth + 0.001)],
			[0.66, faced(skull, 50, mouth - 0.001)],
			[0.8, faced(skull, 60, mouth + 0.008)],
			[0.9, sided(skull, 104, 74)],
			[1, sided(skull, 90, 82)],
		];
		const lower: Edge = [
			[0, faced(skull, 0, chin - long)],
			[0.14, faced(skull, 12, chin - long * 0.93)],
			[0.28, faced(skull, 23, chin - long * 0.68)],
			[0.42, faced(skull, 34, chin - long * 0.28)],
			[0.56, faced(skull, 44, chin + 0.006)],
			[0.8, sided(skull, 150, 56)],
			[0.92, sided(skull, 139, 74)],
			[1, sided(skull, 99, 83)],
		];
		shell(all, skull, upper, lower, long > 0.05 ? 0.016 : 0.0055);
		if (long > 0.05) tufts(all, skull, lower, 9, 0.026);
		// Cut short it leaves the corners of the mouth free, and their smile.
		if (long > 0.05) moustache(all, skull, 0.019, 0.008, 0.012);
		else moustache(all, skull, 0.016, 0.004, -0.005);
	}
	return all.piece("beard", art);
}
