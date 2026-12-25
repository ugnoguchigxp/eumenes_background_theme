/**
 * The front and back panels of a top above the armpits, laid over the outline of the body sliced
 * from front to back, up to the neckline and the shoulder seams.
 */
import {
	along,
	clamp,
	type Fit,
	hull,
	type Points,
	type V3,
} from "./wear-body";
import type { TopCut } from "./wear-kind";
import {
	backNeck,
	type Column,
	half,
	necks,
	panel,
	type Row,
	sideNeck,
} from "./wear-rings";

/** The way over the shoulder at one distance from the middle: the outline of a slice, (z, y). */
function slice(
	fit: Fit,
	x: number,
	from: [front: number, back: number],
	low: number,
	limit: [front: number, back: number],
	ease: number,
	/** Of a neckline: only what lies on this side of the neck's middle, as the neck is no part of it. */
	only?: { side: 1 | -1; middle: number },
) {
	const zm = (from[0] + from[1]) / 2;
	const points: [number, number][] = [
		[from[0], low],
		[from[1], low],
	];
	/** How high the skin itself comes in this slice. */
	let bare = low;
	const take = (cloud: Points, above: number) => {
		for (const list of cloud.between(above, Math.min(limit[0], limit[1]) + 0.1))
			for (let i = 0; i < list.length; i += 3) {
				const y = list[i + 1]!;
				if (y < above || Math.abs(Math.abs(list[i]!) - x) > 0.014) continue;
				const z = list[i + 2]!;
				if (only && (z - only.middle) * only.side < 0) continue;
				if (y > limit[only ? (only.side > 0 ? 0 : 1) : z > zm ? 0 : 1])
					continue;
				bare = Math.max(bare, y);
				const [dz, dy] = [z - zm, y - low - 0.04];
				const long = Math.hypot(dz, dy) || 1;
				points.push([z + (dz / long) * ease, y + (dy / long) * ease]);
			}
	};
	take(fit.cloud.torso, low + 0.004);
	take(fit.cloud.armL, low + 0.06);
	take(fit.cloud.armR, low + 0.06);
	const poly = hull(points);
	const nearest = (z: number) =>
		poly.reduce(
			(best, p, i) =>
				Math.hypot(p[0] - z, p[1] - low) <
				Math.hypot(poly[best]![0] - z, poly[best]![1] - low)
					? i
					: best,
			0,
		);
	const [start, end] = [nearest(from[0]), nearest(from[1])];
	const walk = (dir: 1 | -1) => {
		const out: [number, number][] = [];
		let topY = -Infinity;
		for (let step = 0; step <= poly.length; step++) {
			const i = (start + dir * step + poly.length) % poly.length;
			const pt = poly[i]!;
			out.push(pt);
			if (pt[1] > topY) topY = pt[1];
			if (step > 0 && i === end) break;
		}
		return { path: out, topY };
	};
	const ccw = walk(1);
	let peak = -Infinity;
	for (const p of poly) if (p[1] > peak) peak = p[1];
	// If the CCW arc took the bottom chord instead of passing over the shoulder peak, walk CW from start to end.
	if (poly.length >= 3 && ccw.topY < peak - 0.03)
		return { path: walk(-1).path, bare };
	return { path: ccw.path, bare };
}
/**
 * What of a path lies on its own side of the neck: past that it bridges the neck to the other side.
 * It ends going straight up, for where nothing was found as high as the neckline.
 */
function halfOf(path: [number, number][], side: 1 | -1, middle: number) {
	const past = path.findIndex(([z]) => (z - middle) * side < 0);
	const own = past < 1 ? path.slice() : path.slice(0, past);
	const [z, y] = own.at(-1)!;
	own.push([z, y + 0.2]);
	return own;
}
/** A path cut off where it first reaches a height. */
function upTo(path: [number, number][], y: number) {
	const out = [path[0]!];
	for (let i = 1; i < path.length; i++) {
		const [a, b] = [path[i - 1]!, path[i]!];
		if (b[1] < y) {
			out.push(b);
			continue;
		}
		const t = clamp((y - a[1]) / (b[1] - a[1] || 1));
		out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
		break;
	}
	return out;
}
function resampled(path: [number, number][], steps: number) {
	const long = [0];
	for (let i = 1; i < path.length; i++)
		long.push(
			long[i - 1]! +
				Math.hypot(
					path[i]![0] - path[i - 1]![0],
					path[i]![1] - path[i - 1]![1],
				),
		);
	return Array.from({ length: steps + 1 }, (_, j) => {
		const to = (long.at(-1)! * j) / steps;
		let i = 1;
		while (i < path.length - 1 && long[i]! < to) i++;
		const t = clamp((to - long[i - 1]!) / (long[i]! - long[i - 1]! || 1));
		const [a, b] = [path[i - 1]!, path[i] ?? path[i - 1]!];
		return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] as const;
	});
}

export interface Upper {
	cols: number[];
	/** row (0 at the armpits) × column of `cols` */
	at: V3[][];
}
/** The front and back panels, from the ring under the arms up to the neck and shoulders. */
export function panels(
	fit: Fit,
	cut: TopCut,
	cols: Column[],
	xs: number[],
	ring: Row,
) {
	const neck = necks[cut.neck];
	const nw = neck.half * fit.neck;
	const middle = fit.joint("neck")[2];
	const xsP = half * fit.broad + (cut.padded ?? 0);
	const outer = (cut.sleeve ? 0.168 : cut.strap!) * fit.broad;
	const widen = (x: number, v: number) => {
		const far = Math.abs(x);
		if (far <= nw + 1e-6) return x;
		const to =
			xsP +
			(outer - xsP) *
				(cut.sleeve ? v ** 1.5 : Math.sin((Math.min(1, v) * Math.PI) / 2));
		return Math.sign(x) * (nw + ((far - nw) * (to - nw)) / (xsP - nw));
	};
	const front: Upper = { cols: [], at: [] };
	const back: Upper = { cols: [], at: [] };
	cols.forEach((col, i) => {
		if (col.face) (col.face > 0 ? front : back).cols.push(i);
	});
	for (let j = 0; j <= panel; j++) {
		front.at.push([]);
		back.at.push([]);
	}
	const reachedZ = new Map(front.cols.map((i) => [xs[i]!, ring.at[i]![2]]));
	const behind = new Map(back.cols.map((i) => [xs[i]!, ring.at[i]![2]]));
	for (const [side, own] of [
		[1, front],
		[-1, back],
	] as const)
		own.cols.forEach((i, k) => {
			const x = xs[i]!;
			const t = Math.abs(cols[i]!.x) / neck.half;
			const inNeck = t < 0.999;
			const limit: [number, number] = inNeck
				? [
						fit.collar(
							neck.front + (sideNeck - neck.front) * neck.shape(Math.min(1, t)),
						),
						fit.collar(backNeck - (backNeck - sideNeck) * t * t),
					]
				: [fit.collar(sideNeck + 0.002), fit.collar(sideNeck + 0.006)];
			const at = Math.abs(widen(x, 0.6));
			const from: [number, number] = [
				side > 0 ? ring.at[i]![2] : (reachedZ.get(x) ?? 0.1),
				side < 0 ? ring.at[i]![2] : (behind.get(x) ?? -0.08),
			];
			const { path: way, bare } = slice(
				fit,
				at,
				from,
				ring.y,
				[limit[0] + 0.004, limit[1] + 0.004],
				cut.ease * 0.85,
				inNeck ? { side, middle } : undefined,
			);
			if (side < 0) way.reverse();
			let top = 0;
			way.forEach((p, n) => {
				if (p[1] > way[top]![1]) top = n;
			});
			let mine = inNeck
				? upTo(halfOf(way, side, middle), limit[side > 0 ? 0 : 1])
				: way.slice(0, top + 1);
			if (!inNeck) {
				// The shoulder line runs down from the neck: no corner stands higher.
				const slope =
					fit.collar(sideNeck) +
					cut.ease * 0.6 -
					(Math.abs(widen(x, 1)) - nw) *
						((cut.padded === undefined ? 0.31 : 0.13) + fit.slope * 7);
				const most = Math.max(bare + 0.005, slope);
				mine = mine.map(([z, y]): [number, number] => [z, Math.min(y, most)]);
			}
			resampled(mine, panel).forEach(([z, y], j) => {
				own.at[j]![k] = j ? [widen(x, j / panel), y, z] : ring.at[i]!;
			});
		});
	const beside = (own: Upper) =>
		own.cols.map((i) => Math.abs(cols[i]!.x) > neck.half - 1e-4);
	convex(front, 1, beside(front));
	convex(back, -1, beside(back));
	eased(fit, front, nw, cut.ease * 0.85);
	// Without a sleeve the edge stands off a little: an arm let down pushes the skin beside it out.
	const all = [fit.cloud.torso, fit.cloud.armL, fit.cloud.armR];
	if (!cut.sleeve)
		for (const [own, face] of [
			[front, 1],
			[back, -1],
		] as const)
			for (const [j, row] of own.at.slice(1, -1).entries())
				row.forEach(([x, y, z], k) => {
					const far = clamp((Math.abs(x) - nw) / (outer - nw));
					const more = 0.013 + 0.007 * clamp(1 - j / 3);
					const off = face * z + more * far * far;
					// Neither chest nor shoulder comes through, however strong they are.
					const skin =
						far > 0.4 ? skinAhead(fit, Math.abs(x), y, face, all) : -1;
					row[k] = [x, y, face * Math.max(off, skin + 0.006 * far)];
				});
	// Past the neck the two meet in the shoulder seam.
	front.cols.forEach((i, k) => {
		if (Math.abs(cols[i]!.x) < neck.half - 1e-4) return;
		const other = back.cols.findIndex((b) => cols[b]!.x === cols[i]!.x);
		if (other >= 0) back.at[panel]![other] = front.at[panel]![k]!;
	});
	return { front, back };
}
/**
 * No hollows across a panel: cloth bridges them. Not so at the shoulder seam, `beside` the neck: there
 * the panel turns over to the other side.
 */
function convex(own: Upper, face: 1 | -1, beside: boolean[]) {
	const order = own.cols
		.map((_, k) => k)
		.sort((a, b) => own.at[0]![a]![0] - own.at[0]![b]![0]);
	for (let j = 1; j < own.at.length; j++) {
		const cut = own.at[j]!.map((p) => p[2]);
		const near = clamp((own.at.length - 1 - j) / 3);
		for (let pass = 0; pass < 6; pass++)
			for (let n = 1; n < order.length - 1; n++) {
				const [a, b, c] = [-1, 0, 1].map((d) => own.at[j]![order[n + d]!]!) as [
					V3,
					V3,
					V3,
				];
				const t = clamp((b[0] - a[0]) / (c[0] - a[0] || 1));
				const flat = a[2] + (c[2] - a[2]) * t;
				const k = order[n]!;
				const to = beside[k] ? cut[k]! + (flat - cut[k]!) * near : flat;
				if ((to - b[2]) * face > 0) own.at[j]![k] = [b[0], b[1], to];
			}
	}
}

/** How far ahead, or with `face` -1 behind, the skin comes near a place on the chest or the back. */
function skinAhead(
	fit: Fit,
	x: number,
	y: number,
	face: 1 | -1 = 1,
	clouds = [fit.cloud.torso],
) {
	let far = -1;
	for (const cloud of clouds)
		for (const list of cloud.between(y - 0.012, y + 0.012))
			for (let i = 0; i < list.length; i += 3)
				if (
					Math.abs(list[i + 1]! - y) < 0.012 &&
					Math.abs(Math.abs(list[i]!) - x) < 0.014
				)
					far = Math.max(far, list[i + 2]! * face);
	return far;
}
/**
 * No step runs down the chest from the corner of the neck: the cloth beside it, which bridges the
 * hollow over the collarbone, comes back towards the skin, and what lies below the neckline ahead.
 */
function eased(fit: Fit, own: Upper, nw: number, ease: number) {
	const steep = 0.3;
	const rows = own.at.length - 1;
	const lineOf = (k: number) =>
		own.at.map((row): [number, number] => [row[k]![1], row[k]![2]]);
	for (const sign of [1, -1]) {
		const outward = own.cols
			.map((_, k) => k)
			.filter((k) => own.at[0]![k]![0] * sign > -1e-6)
			.sort((a, b) => (own.at[1]![a]![0] - own.at[1]![b]![0]) * sign);
		const corner = outward.findIndex(
			(k) => own.at[1]![k]![0] * sign > nw - 1e-6,
		);
		const apart = (j: number, a: number, b: number) =>
			Math.abs(own.at[j]![a]![0] - own.at[j]![b]![0]) * steep;
		for (let n = corner; n < outward.length - 1; n++) {
			const [near, here] = [outward[n - 1]!, outward[n]!];
			const line = lineOf(near);
			for (let j = 1; j < rows; j++) {
				const [x, y, z] = own.at[j]![here]!;
				if (y > line.at(-1)![0]) continue;
				const most = Math.max(
					along(line, y) + apart(j, near, here),
					skinAhead(fit, Math.abs(x), y) + ease,
				);
				if (z > most) own.at[j]![here] = [x, y, most];
			}
		}
		for (let n = corner - 1; n >= 0; n--) {
			const [out, here] = [outward[n + 1]!, outward[n]!];
			const line = lineOf(out);
			for (let j = 1; j < rows; j++) {
				const [x, y, z] = own.at[j]![here]!;
				const least = along(line, y) - apart(j, out, here);
				if (least > z)
					own.at[j]![here] = [x, y, z + (least - z) * clamp((rows - j) / 2)];
			}
		}
	}
}

/**
 * Cuts a row of the front open: its corners move aside along the row, `gap` from the middle, and take
 * its height and depth where they come to. Beside the neck, `neck` aside on the middling body, they
 * stay where they are, as the back is sewn on there. `drawn` is each corner's height in the picture.
 * With `gap` below nothing the two sides lie over each other by so much, the left one outside.
 */
export function parted(
	row: V3[],
	drawn: number[],
	cols: Column[],
	which: number[],
	gap: number,
	neck: number,
) {
	const beside = Math.max(
		gap + 0.004,
		...which.map((i, k) =>
			Math.abs(cols[i]!.x) < neck + 1e-6 ? Math.abs(row[k]![0]) : 0,
		),
	);
	const at = (of: (k: number) => number, x: number) =>
		along(
			row.map((p, k): [number, number] => [p[0], of(k)]),
			x,
		);
	return which.map((i, k): { p: V3; drawn: number } => {
		const [x] = row[k]!;
		const sign = cols[i]!.sign;
		const far = Math.abs(x);
		const to =
			sign * (far < beside ? gap + (far * (beside - gap)) / beside : far);
		const lift = gap < 0 ? sign * 0.005 * clamp(1.4 - far / 0.08) : 0;
		return {
			p: [to, at((n) => row[n]![1], to), at((n) => row[n]![2], to) + lift],
			drawn: at((n) => drawn[n]!, to),
		};
	});
}
