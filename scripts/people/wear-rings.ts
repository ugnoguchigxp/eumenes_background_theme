/**
 * The columns a top is cut in, and its rings from the lower edge to the armpits: the body's outline
 * at each height, hanging as cloth does.
 */
import { clamp, type Fit, reach, section, type V3 } from "./wear-body";
import type { Neck, TopCut } from "./wear-kind";

/** Half the width of a panel on the middling body, and where the shoulder line meets the neck. */
export const half = 0.155;
export const sideNeck = 1.468;
export const backNeck = 1.475;
export const panel = 7;

const round = (t: number) => 1 - Math.sqrt(1 - t * t);
const straight = (t: number) => t;
export const necks: Record<
	Neck,
	{ half: number; front: number; shape: (t: number) => number }
> = {
	crew: { half: 0.074, front: 1.4, shape: round },
	wide: { half: 0.078, front: 1.4, shape: round },
	scoop: { half: 0.086, front: 1.365, shape: round },
	boat: { half: 0.108, front: 1.438, shape: round },
	square: { half: 0.078, front: 1.372, shape: (t) => t ** 8 },
	v: { half: 0.066, front: 1.33, shape: straight },
	deep: { half: 0.07, front: 1.31, shape: straight },
	shirt: { half: 0.062, front: 1.428, shape: round },
	unbuttoned: { half: 0.063, front: 1.382, shape: (t) => t ** 0.85 },
	open: { half: 0.064, front: 1.36, shape: straight },
	band: { half: 0.061, front: 1.43, shape: round },
	turtle: { half: 0.058, front: 1.44, shape: round },
	hood: { half: 0.074, front: 1.382, shape: (t) => t ** 1.25 },
	tailored: { half: 0.077, front: 1.45, shape: round },
	// Laid over each other below the hollow of the throat.
	crossed: { half: 0.07, front: 1.352, shape: straight },
	// Under a collar that lies open: low where the edges of the front are, and steep from there up.
	laid: {
		half: 0.074,
		front: 1.356,
		shape: (t) => Math.max(0, (t - 0.9) / 0.1),
	},
};

export interface Column {
	/** Front 1, back -1, side 0. */
	face: -1 | 0 | 1;
	/** On the middling body; the sign tells the side. */
	x: number;
	sign: 1 | -1;
	/** Across the picture, metres from the middle of the front. */
	c: number;
	/** How far round a side, back to front on the right, front to back on the left. */
	t: number;
}
/** All the way round, from the middle of the back past the right side, the front and the left. */
export function columns(neck: number, open: boolean) {
	const across = [0, 0.25, 0.5, 0.75, 1]
		.map((t) => t * neck)
		.concat([0.2, 0.4, 0.6, 0.8, 1].map((t) => neck + t * (half - neck)));
	const out: Column[] = [];
	const side = 8 * 0.022;
	const add_ = (face: -1 | 0 | 1, x: number, sign: 1 | -1, c: number, t = 0) =>
		out.push({ face, x, sign, c, t });
	for (const x of across) add_(-1, -x, -1, -(2 * half + side - x));
	for (let j = 1; j < 8; j++)
		add_(0, -half, -1, -half - (8 - j) * 0.022, j / 8);
	for (const x of across.toReversed())
		if (x || open) add_(1, -x, -1, -x);
		else add_(1, 0, 1, 0);
	for (const x of across) if (x || open) add_(1, x, 1, x);
	for (let j = 1; j < 8; j++) add_(0, half, 1, half + j * 0.022, j / 8);
	for (const x of across.toReversed()) add_(-1, x, 1, 2 * half + side - x);
	return out;
}

export interface Row {
	rest: number;
	y: number;
	zc: number;
	at: V3[];
}

/** The rings from the hem to the armpits. */
export function rings(
	fit: Fit,
	cut: TopCut,
	cols: Column[],
	xs: number[],
	top: number,
) {
	const levels = [cut.hem];
	const steps = Math.ceil((top - cut.hem) / 0.042);
	for (let k = 1; k <= steps; k++)
		levels.push(cut.hem + ((top - cut.hem) * k) / steps);
	if (cut.waist !== undefined) {
		const near = levels.reduce((a, b) =>
			Math.abs(b - cut.waist!) < Math.abs(a - cut.waist!) ? b : a,
		);
		levels[levels.indexOf(near)] = cut.waist;
	}
	const cuts = levels.map((rest) => {
		const y = fit.y(rest);
		const poly = section(
			fit.cloud.torso,
			[0, y, 0],
			[0, 1, 0],
			[1, 0, 0],
			[0, 0, 1],
			0.024,
		);
		const zs = poly.map((p) => p[1]);
		const zc = (Math.min(...zs) + Math.max(...zs)) / 2;
		return { rest, y, poly, zc };
	});
	for (let round_ = 0; round_ < 2; round_++)
		for (let i = 1; i < cuts.length - 1; i++)
			cuts[i]!.zc = (cuts[i - 1]!.zc + 2 * cuts[i]!.zc + cuts[i + 1]!.zc) / 4;
	for (const it of cuts)
		it.poly = it.poly.map(([x, z]) => [x, z - it.zc] as [number, number]);
	const turns = angles(cuts.at(-1)!.poly, cols, xs);
	const radii = draped(cuts, turns, cut);
	return cuts.map(({ rest, y, zc }, k): Row => ({
		rest,
		y,
		zc,
		at: turns.map((a, i) => {
			const r = radii[k]![i]!;
			const up =
				(cut.tail ?? 0) * Math.sin(a) ** 2 * clamp(1 - (rest - cut.hem) / 0.15);
			return [r * Math.sin(a), y + up, zc + r * Math.cos(a)];
		}),
	}));
}
/** Which way each column points, from where it stands on the ring under the arms. */
function angles(poly: [number, number][], cols: Column[], xs: number[]) {
	let minX = Infinity;
	let maxX = -Infinity;
	for (const [px] of poly) {
		if (px < minX) minX = px;
		if (px > maxX) maxX = px;
	}
	const hasBounds = poly.length > 0 && Number.isFinite(minX);
	const midX = hasBounds ? (minX + maxX) / 2 : 0;
	const halfW = hasBounds ? (maxX - minX) * 0.44 : 0;
	const toward = (x: number, face: number) => {
		const qx = hasBounds ? clamp(x, midX - halfW, midX + halfW) : x;
		let z = face > 0 ? -9 : 9;
		poly.forEach((a, i) => {
			const b = poly[(i + 1) % poly.length]!;
			if ((a[0] - qx) * (b[0] - qx) > 0 || a[0] === b[0]) return;
			const at = a[1] + ((b[1] - a[1]) * (qx - a[0])) / (b[0] - a[0]);
			z = face > 0 ? Math.max(z, at) : Math.min(z, at);
		});
		if (Math.abs(z) > 1 || face * z < 0.02) z = face * 0.06;
		return Math.atan2(x, z);
	};
	const turns = cols.map((col, i) => {
		if (!col.face) return 0;
		if (col.face < 0 && !col.x) return col.sign * Math.PI;
		return toward(xs[i]!, col.face);
	});
	cols.forEach((col, i) => {
		if (col.face) return;
		const width = Math.abs(xs[cols.findIndex((c) => c.face === 1)]!);
		const back = toward(col.sign * width, -1);
		const front = toward(col.sign * width, 1);
		const [from, to] = col.sign < 0 ? [back, front] : [front, back];
		turns[i] = from + (to - from) * col.t;
	});
	return turns;
}
/** Cloth hangs from what stands out furthest above it; `loose` says how much of that it keeps. */
function draped(
	cuts: { rest: number; y: number; poly: [number, number][] }[],
	turns: number[],
	cut: TopCut,
) {
	const out: number[][] = [];
	// Tied under the arms it is close down to the hips: whoever bends would else stand in a tent.
	const flare = (rest: number) =>
		(cut.flare ?? 0) *
		(cut.collar === "crossed" && cut.waist! > 1.14 && rest > 0.98 ? 0.2 : 1);
	let hang: number[] | undefined;
	let above = 0;
	for (let k = cuts.length - 1; k >= 0; k--) {
		const { rest, y, poly } = cuts[k]!;
		const tied = cut.waist !== undefined && Math.abs(rest - cut.waist) < 1e-4;
		// It comes in to where it is tied little by little, not over a ledge.
		const free =
			cut.waist !== undefined && rest > cut.waist
				? clamp((rest - cut.waist) / 0.14)
				: 1;
		const close = Math.min(cut.padded === undefined ? 0.009 : 0.016, cut.ease);
		const eased = tied ? close : close + (cut.ease - close) * free;
		const near = turns.map(
			(a) => reach(poly, Math.sin(a), Math.cos(a)) + eased,
		);
		hang = near.map((r, i) =>
			tied || !hang ? r : Math.max(r, hang[i]! + flare(rest) * (above - y)),
		);
		above = y;
		// Down the sides cloth follows the ribs and the waist more than before and behind.
		const sides =
			clamp((rest - 0.95) / 0.12) *
			(cut.padded === undefined || cut.hem > 0.7 ? 0.7 : 0.4);
		const row = near.map(
			(r, i) =>
				r +
				(hang![i]! - r) *
					(tied
						? 0
						: free *
							(cut.waist !== undefined && rest < cut.waist
								? (cut.below ?? cut.loose)
								: cut.loose) *
							(1 - sides * Math.sin(turns[i]!) ** 2)),
		);
		for (let pass = 0; pass < 2; pass++)
			for (let i = 1; i < row.length - 1; i++)
				row[i] = Math.max(row[i]!, (row[i - 1]! + row[i + 1]!) / 2);
		if (cut.gathers && cut.waist !== undefined && rest < cut.waist) {
			const much = 0.012 * clamp((cut.waist - rest) / 0.25);
			turns.forEach((a, i) => {
				row[i]! += much * (0.6 + Math.sin(a * cut.gathers!));
			});
		}
		out[k] = row;
	}
	return out;
}
