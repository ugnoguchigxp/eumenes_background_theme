/** The collar and the lapels of a jacket or a coat: two clean leaves on either side that meet in a notch. */
import {
	add,
	along,
	clamp,
	type Fit,
	mix,
	sub,
	unit,
	type V3,
} from "./wear-body";
import type { Collar, TopCut } from "./wear-kind";
import type { Cloth } from "./wear-mesh";
import type { Torso } from "./wear-torso";

interface Leaves {
	/** How broad the lapel is at its point. */
	wide: number;
	/** How far the collar comes over the shoulder, and how high it stands behind. */
	broad: number;
	stand: number;
	/** Where on the seam between the two the collar's point is: 1 at the lapel's. */
	tip: number;
}
const kinds: Partial<Record<Collar, Leaves>> = {
	lapel: { wide: 0.078, broad: 0.034, stand: 0.016, tip: 0.62 },
	trench: { wide: 0.108, broad: 0.054, stand: 0.02, tip: 0.78 },
	leather: { wide: 0.106, broad: 0.042, stand: 0.014, tip: 0.68 },
};
export const hasLapels = (cut: TopCut) => !!cut.open && !!kinds[cut.collar];

/** The seam between collar and lapel: from the edge of the front so far down to the lapel's point. */
const seam = { from: 1.432, down: 0.044 };
/** How broad a lapel is on its way from its point (0) to where the front closes (1). */
const taper: [number, number][] = [
	[0, 1],
	[0.45, 0.72],
	[0.75, 0.4],
	[1, 0.04],
];

function drawnOf({ open = [], collar }: TopCut) {
	const leaves = kinds[collar]!;
	const least = Math.max(0, Math.min(...open.map(([, gap]) => gap)));
	const to = open.findLast(([, gap]) => gap <= least)![0] + 0.005;
	const point = seam.from - seam.down;
	const wide = (y: number) =>
		leaves.wide *
		(y > point
			? (seam.from - y) / seam.down
			: along(taper, (point - y) / (point - to)));
	const heights = [
		...[0, 0.4, 0.75, 1].map((t) => seam.from - seam.down * t),
		...[0.12, 0.25, 0.4, 0.55, 0.7, 0.85, 1].map(
			(t) => point + (to - point) * t,
		),
	];
	const { tip } = leaves;
	return {
		...leaves,
		heights,
		wideAt: wide,
		openAt: (y: number) => along(open, y),
		/** The collar's point, above the seam: between the two is the notch. */
		corner: [
			along(open, seam.from) + leaves.wide * tip,
			seam.from - seam.down * tip + 0.019,
		] as [x: number, y: number],
	};
}

/** A smooth line through a few places, met at even steps. */
function curved(knots: V3[], count: number): V3[] {
	const last = knots.length - 1;
	return Array.from({ length: count }, (_, i) => {
		const at = (i / (count - 1)) * last;
		const k = Math.min(last - 1, Math.floor(at));
		const t = at - k;
		const [b, c] = [knots[k]!, knots[k + 1]!];
		const a = knots[k - 1] ?? add(b, sub(c, b), -1);
		const d = knots[k + 2] ?? add(c, sub(c, b));
		return [0, 1, 2].map(
			(n) =>
				b[n]! +
				0.5 *
					t *
					(c[n]! -
						a[n]! +
						t *
							(2 * a[n]! -
								5 * b[n]! +
								4 * c[n]! -
								d[n]! +
								t * (3 * (b[n]! - c[n]!) + d[n]! - a[n]!))),
		) as V3;
	});
}
/** The same line in steps of even length. */
function evenly(line: V3[], count: number): V3[] {
	const far = [0];
	for (let i = 1; i < line.length; i++)
		far.push(far[i - 1]! + Math.hypot(...sub(line[i]!, line[i - 1]!)));
	return Array.from({ length: count }, (_, k) => {
		const to = (far.at(-1)! * k) / (count - 1);
		const i = Math.max(
			1,
			far.findIndex((f) => f >= to - 1e-9),
		);
		const step = far[i]! - far[i - 1]!;
		return mix(line[i - 1]!, line[i]!, step ? (to - far[i - 1]!) / step : 0);
	});
}

/** The collar: one sheet from the seam on the left over the shoulder, round behind the neck and back. */
function turned(
	cloth: Cloth,
	fit: Fit,
	torso: Torso,
	own: ReturnType<typeof drawnOf>,
) {
	const loop = torso.neck.map((v) => cloth.point(v));
	const half = 13;
	const middle = Math.floor(loop.length / 2);
	const zs = loop.map((p) => p[2]);
	const zc = (Math.min(...zs) + Math.max(...zs)) / 2;
	/** Out of the body, whichever way is the shorter. */
	const lifted = (p: V3, off: number): V3 => {
		const top = torso.above(p[0], p[2]);
		const up = top === undefined ? 0 : top + off - p[1];
		const ahead = p[2] > zc;
		const on = (ahead ? torso.front : torso.back)(p[0], p[1], off);
		const out = ahead ? on[2] - p[2] : p[2] - on[2];
		if (up <= 0 || out <= 0) return p;
		return up < out ? [p[0], p[1] + up, p[2]] : [p[0], p[1], on[2]];
	};
	const sides = [1, -1].map((side) => {
		const run = side > 0 ? loop.slice(0, middle + 1) : loop.slice(middle);
		if (side < 0) run.reverse();
		const start = torso.front(
			side * own.openAt(seam.from),
			fit.collar(seam.from),
			0.006,
		);
		const root = evenly([start, ...run.slice(2)], half);
		const beside = root.reduce((a, b) =>
			Math.abs(b[0]) > Math.abs(a[0]) ? b : a,
		);
		const behind = root.at(-1)!;
		const quarter = mix(beside, behind, 0.5);
		const { broad } = own;
		const [cx, cy] = own.corner;
		const corner = torso.front(
			side * (cx - own.openAt(seam.from)) * fit.broad +
				side * own.openAt(seam.from),
			fit.collar(cy),
			0.013,
		);
		const over: V3 = [
			beside[0] + side * broad,
			beside[1] - broad * 0.3,
			beside[2] + 0.012,
		];
		const edge = curved(
			[
				corner,
				lifted(over, 0.008),
				lifted(
					[
						quarter[0] + side * broad * 1.1,
						quarter[1] - broad * 0.45,
						behind[2] - broad * 0.25,
					],
					0.007,
				),
				torso.back(0, behind[1] - broad * 0.8, 0.007),
			],
			half,
		);
		return root.map((p, i) => {
			const s = i / (half - 1);
			edge[i] = lifted(edge[i]!, s < 0.4 ? 0.01 : 0.012);
			const rises = clamp((s - 0.05) / 0.45);
			const crest = add(
				p,
				[side * 0.004 * rises, own.stand * rises * rises * (3 - 2 * rises), 0],
				1,
			);
			crest[2] += 0.004 * (1 - 2 * s);
			const between = (t: number) => {
				// It rolls over from its crest and lies flat from there on.
				const on = mix(crest, edge[i]!, t);
				on[1] += 0.012 * rises * t * (1 - t);
				return lifted(on, 0.007 + 0.006 * (1 - rises));
			};
			return [
				add(p, [0, -0.004, 0]),
				crest,
				between(0.3),
				between(0.65),
				edge[i]!,
				mix(edge[i]!, p, 0.3),
			];
		});
	});
	const places = [...sides[0]!, ...sides[1]!.reverse().slice(1)];
	const last = places.length - 1;
	const across = [0, 0.05, 0.3, 0.65, 1, 1];
	const made = across.map((c, r) =>
		places.map((cut, i) => cloth.strip(cut[r]!, "collar", c, i / last, "neck")),
	);
	/** Which way the sheet looks at a place round the neck. */
	const looks = (i: number): V3 => {
		const [x, , z] = places[i]![4]!;
		return unit([x * 0.6, 0.07, z - zc]);
	};
	const from = (r: number, i: number, much: number) =>
		add(cloth.point(made[r]![i]!), looks(i), much);
	cloth.band(made[0]!, made[1]!, (i) => from(0, i, 1));
	for (const r of [1, 2, 3])
		cloth.band(made[r]!, made[r + 1]!, (i) => from(r, i, -1));
	cloth.band(made[4]!, made[5]!, (i) => from(4, i, 1));
	for (const [end, next] of [
		[0, 1],
		[last, last - 1],
	] as const) {
		const [root, crest, upper, low, edge, under] = made.map(
			(row) => row[end]!,
		) as [number, number, number, number, number, number];
		cloth.band([root, crest, upper, low], [under, under, under, edge], () =>
			mix(places[next]![1]!, places[next]![4]!, 0.5),
		);
	}
}

/** The lapels: the edges of the front turned back, from the seam down to where it closes. */
function lapels(
	cloth: Cloth,
	fit: Fit,
	torso: Torso,
	own: ReturnType<typeof drawnOf>,
) {
	const { heights, wideAt, openAt } = own;
	const [top, low] = [heights[0]!, heights.at(-1)!];
	for (const sign of [1, -1]) {
		const rows = (
			[
				[0, 0, 0.004],
				[0.5, 0.5, 0.013],
				[1, 1, 0.012],
				[1, 0.95, 0.004],
			] as const
		).map(([across, much, out]) =>
			heights.map((y) =>
				cloth.strip(
					torso.front(
						sign * (openAt(y) + wideAt(y) * much * fit.broad),
						fit.collar(y),
						out,
					),
					"lapel",
					across,
					(top - y) / (top - low),
					"torso",
				),
			),
		);
		for (let r = 0; r + 1 < rows.length; r++)
			cloth.band(rows[r]!, rows[r + 1]!, (i) =>
				add(cloth.point(rows[r]![i]!), [0, 0, -0.05]),
			);
	}
}

export function lapelled(cloth: Cloth, fit: Fit, cut: TopCut, torso: Torso) {
	const own = drawnOf(cut);
	turned(cloth, fit, torso, own);
	lapels(cloth, fit, torso, own);
}
