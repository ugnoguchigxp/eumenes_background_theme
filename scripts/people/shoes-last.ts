/**
 * A shoe lofted round a foot. Stations run from the back of the heel to the tip; at each a
 * half-round goes from either edge of the sole up to the ridge, or only as far as the opening.
 * The stations have fixed places in the picture, whatever the foot: see ./shoes-art.ts.
 */
import { Vector3 } from "three";
import {
	bounds,
	type Builder,
	hull,
	lerp,
	type Point,
	reach,
	smooth,
	under,
} from "./extras-mesh";
import { LACE, LINING, OPEN, SHAFT, SOLE, TONGUE } from "./shoes-art";
import type { Foot } from "./shoes-foot";
import type { Shape } from "./shoes-kinds";
import { STATIONS } from "./shoes-uppers";

/** Room between the skin and the outside of the shoe: a drawn one is somewhat broad and long. */
const OFF = 0.0058;
const AHEAD = 0.004;
/** Where the upper begins, above the floor of bare feet. */
const BASE = 0.001;
const [A, B] = OPEN;
const LAST = STATIONS - 1;
const HALF = 7;
/** Corners round a boot's leg. */
const ROUND = 20;

interface Last {
	s: number[];
	/** Middle and half width of the upper where it meets the sole. */
	middle: number[];
	wide: number[];
	/** Height of the ridge, or of the opening's edge. */
	high: number[];
	/** How far back the heel itself reaches at heights above the floor. */
	rear: Point[];
	/** Middle and half width of the opening. */
	inner: number[];
	gap: number[];
}

/** The line that no point lies above, read off at each station. */
function over(s: number[], values: number[]) {
	const edge = under(s.map((x, i): Point => [x, -values[i]!]));
	return s.map((x) => {
		const k = Math.max(
			1,
			edge.findIndex(([at]) => at >= x),
		);
		const [[a, p], [b, q]] = [edge[k - 1]!, edge[k]!];
		return -lerp(p, q, b > a ? (x - a) / (b - a) : 0);
	});
}

function stations(from: number, a: number, b: number, to: number) {
	const toe = [0, 0.13, 0.26, 0.39, 0.52, 0.64, 0.74, 0.83, 0.91, 0.965, 1];
	return Array.from({ length: STATIONS }, (_, i) => {
		if (i <= A) return lerp(from, a, [0, 0.4, 1][i]!);
		if (i <= B)
			return lerp(a, b, (1 - Math.cos((Math.PI * (i - A)) / (B - A))) / 2);
		return lerp(b, to, toe[i - B]!);
	});
}

export function lastOf(foot: Foot, shape: Shape): Last {
	const { scale } = foot;
	const from = foot.heel - OFF;
	const to = foot.toe + OFF + AHEAD + shape.toe;
	const end = Math.min(shape.open * scale, to - 0.085);
	const s = stations(from, from + 0.007, end, to);
	const cuts = s.map((x) =>
		foot.across(Math.min(foot.toe - 0.016, Math.max(foot.heel + 0.012, x))),
	);
	const low = cuts.map((c) => bounds(c.filter(([, y]) => y < 0.055)));
	const right = over(
		s,
		low.map((b) => b.x1),
	);
	const left = over(
		s,
		low.map((b) => -b.x0),
	).map((v) => -v);
	const middle = s.map((_, i) => (right[i]! + left[i]!) / 2);
	const heelZone = 0.052 * scale;
	const toeZone = (0.082 - (shape.blunt - 2) * 0.03) * scale;
	const round = (x: number, n: number) =>
		(1 - Math.min(1, Math.max(0, x)) ** n) ** (1 / n);
	const wide = s.map(
		(x, i) =>
			((right[i]! - left[i]!) / 2 + OFF) *
			round((from + heelZone - x) / heelZone, 2.3) *
			round((x - (to - toeZone)) / toeZone, shape.blunt),
	);

	// The heel is never rounded off into the foot itself.
	for (let i = A; i < STATIONS - 6; i++) {
		const own = bounds(foot.across(s[i]!).filter(([, y]) => y < 0.055));
		if (own.x1 < own.x0) continue;
		const half = Math.max(own.x1 - middle[i]!, middle[i]! - own.x0);
		wide[i] = Math.max(wide[i]!, half + OFF * 0.75);
	}

	const k = lerp(1, scale, 0.7);
	const top = (i: number) => bounds(cuts[i]!.filter(([, y]) => y < 0.125)).y1;
	const [back, side] = [shape.collar[0] * k, shape.collar[1] * k];
	const front = Math.max(shape.collar[2] * k, top(B) + OFF);
	const collar = (u: number) =>
		u < 0.5
			? lerp(back, side, (1 - Math.cos(Math.PI * u * 2)) / 2)
			: lerp(side, front, (u * 2 - 1) ** 1.5);
	const cap = to - 0.042;
	const box = Math.max(shape.box * k, top(LAST - 3) + OFF * 0.8);
	const ahead = s.slice(B);
	const ridge = over(
		ahead,
		ahead.map((x, i) =>
			i === 0
				? front
				: Math.max(
						lerp(front, box, Math.min(1, (x - end) / (cap - end))),
						x < cap ? top(B + i) + OFF * 0.8 : box,
					),
		),
	);
	const high = s.map((x, i) => {
		if (i < A) return back - [0.009, 0.002][i]!;
		if (i <= B) return collar((i - A) / (B - A));
		const past = Math.min(1, Math.max(0, (x - cap) / (to - cap)));
		return lerp(BASE, ridge[i - B]!, 0.24 + 0.76 * Math.sqrt(1 - past * past));
	});

	const inner = [...middle];
	const gap = s.map(() => 0);
	for (let i = A + 1; i < B; i++) {
		const y = high[i]!;
		const own = foot.across(s[i]!).filter((p) => p[1] < y + 0.06);
		const edge = hull(own);
		const at: number[] = [];
		for (let e = 0; e < edge.length; e++) {
			const [a, b] = [edge[e]!, edge[(e + 1) % edge.length]!];
			if (a[1] > y === b[1] > y) continue;
			at.push(lerp(a[0], b[0], (y - a[1]) / (b[1] - a[1])));
		}
		if (at.length < 2) continue;
		const [p, q] = [Math.min(...at), Math.max(...at)];
		inner[i] = (p + q) / 2;
		gap[i] = Math.min((q - p) / 2 + OFF * 0.7, Math.max(0, wide[i]! - 0.003));
	}
	const rear = [0.012, 0.028, 0.045, 0.062, 0.078, 0.095, 0.11].map(
		(y): Point => [y, Math.min(...foot.level(y).map(([x]) => x))],
	);
	return { s, middle, wide, high, inner, gap, rear };
}

/** How high the shoe reaches at a place along the foot. */
export function heightAt(last: Last, x: number) {
	const clamped = Math.min(last.s[B]!, Math.max(last.s[A]!, x));
	const i = Math.max(
		A + 1,
		last.s.findIndex((v) => v >= clamped),
	);
	const [a, b] = [last.s[i - 1]!, last.s[i]!];
	return lerp(last.high[i - 1]!, last.high[i]!, (clamped - a) / (b - a));
}

/** The edge of the opening, from the back over the outer side to the front and back again. */
function opening(last: Last) {
	const own = (i: number, g: number) => ({
		s: along(last, i, last.high[i]!),
		t: last.inner[i]! + g * last.gap[i]!,
		y: last.high[i]!,
		i,
		g,
	});
	return [
		...Array.from({ length: B - A + 1 }, (_, k) => own(A + k, 1)),
		...Array.from({ length: B - A }, (_, k) => own(B - 1 - k, -1)),
	];
}
const up = new Vector3(0, 1, 0);

/** The heel's back is round: a little in at the floor, and further in toward the opening. */
function along(last: Last, i: number, y: number) {
	if (i > A) return last.s[i]!;
	const share = [1, 0.72, 0.28][i]!;
	const tuck =
		0.016 * smooth(0.022, 0.085, y) + 0.0035 * (1 - smooth(0, 0.022, y));
	const k = Math.max(
		1,
		last.rear.findIndex(([h]) => h >= y),
	);
	const [[low, p], [high, q]] = [last.rear[k - 1]!, last.rear[k]!];
	const heel = lerp(p, q, Math.min(1, Math.max(0, (y - low) / (high - low))));
	// But never into the heel inside it, nor into its sock.
	return Math.min(last.s[i]! + share * tuck, heel - OFF + i * 0.0008);
}

export function upper(mesh: Builder, foot: Foot, last: Last, shaft: boolean) {
	const profile = (i: number, side: number, k: number) => {
		const angle = ((k / (HALF - 1)) * Math.PI) / 2;
		const flat = Math.abs(Math.cos(angle)) ** (2 / 2.45);
		const t = lerp(
			last.inner[i]! + side * last.gap[i]!,
			last.middle[i]! + side * last.wide[i]!,
			flat,
		);
		const y = lerp(BASE, last.high[i]!, Math.sin(angle) ** (2 / 2.45));
		return foot.world(along(last, i, y), t, y);
	};
	mesh.loft(
		last.s.map((_, i) => [
			...Array.from({ length: HALF }, (_, k) => profile(i, 1, k)),
			...Array.from({ length: HALF }, (_, k) => profile(i, -1, HALF - 1 - k)),
		]),
		{
			gap: HALF - 1,
			uv: (i, k) => [
				i / LAST,
				k < HALF
					? (0.3 * k) / (HALF - 1)
					: 0.3 + (0.3 * (k - HALF)) / (HALF - 1),
			],
			bind: (_, i, k) =>
				foot.bind(
					last.s[i]!,
					profile(i, k < HALF ? 1 : -1, k < HALF ? k : 2 * HALF - 1 - k).y,
				),
		},
	);
	if (shaft) return;
	// The edge folds in, so that no gap shows round the leg.
	const edge = opening(last);
	const middle = (last.s[A]! + last.s[B]!) / 2;
	const rows = [
		edge.map((p) => foot.world(p.s, p.t, p.y)),
		edge.map((p) =>
			foot.world(
				lerp(p.s, middle, 0.14),
				last.inner[p.i]! + p.g * Math.max(0, last.gap[p.i]! - 0.0042),
				p.y - 0.015,
			),
		),
	];
	mesh.loft(rows, {
		closed: true,
		toward: up,
		line: 0.7,
		uv: () => LINING,
		bind: (_, i, k) => foot.bind(edge[k]!.s, rows[i]![k]!.y),
	});
}

export function sole(mesh: Builder, foot: Foot, last: Last, shape: Shape) {
	const { s, middle, wide } = last;
	const at = s.map((x, i) => ({
		x:
			i === 0
				? along(last, 0, BASE) - shape.welt
				: i === LAST
					? x + shape.welt
					: along(last, i, BASE),
		u: i / LAST,
		t: middle[i]!,
		w: i === 0 || i === LAST ? 0 : wide[i]! + shape.welt,
	}));
	// Two more stations make the step before the heel.
	if (shape.notch > 0.004)
		for (const x of [0.006, 0.018]) {
			const i = at.findIndex((p) => p.x > x);
			const [a, b] = [at[i - 1]!, at[i]!];
			const f = (x - a.x) / (b.x - a.x);
			at.splice(i, 0, {
				x,
				u: lerp(a.u, b.u, f),
				t: lerp(a.t, b.t, f),
				w: lerp(a.w, b.w, f),
			});
		}
	const top = BASE + 0.0028;
	const bottom = -shape.lift;
	const r = Math.min(0.0045, shape.lift * 0.3);
	const rows = at.map(({ x, t, w }) => {
		const arch =
			smooth(0.007, 0.018, x) *
			(1 - smooth(foot.ball - 0.05, foot.ball - 0.012, x));
		const spring = 0.0045 * smooth(s[LAST]! - 0.045, s[LAST]!, x);
		const yb = bottom + shape.notch * arch + spring;
		const bulge = w > 0 ? shape.welt * 0.25 : 0;
		const half: Point[] = [
			[Math.max(0, w - r), yb],
			[Math.max(0, w - r * 0.15), yb + r * 0.7],
			[w + bulge, lerp(yb, top, 0.55)],
			[w, top - 0.0016],
			[Math.max(0, w - 0.002), top],
		];
		return [
			[0, yb] as Point,
			...half,
			[0, top] as Point,
			...half.map(([a, y]): Point => [-a, y]).reverse(),
		].map(([a, y]) => foot.world(x, t + a, y));
	});
	mesh.loft(rows, {
		closed: true,
		uv: (i, k) => {
			const y = rows[i]![k]!.y;
			const deep = k === 0 ? 1.12 : (top - y) / (top - bottom);
			return [at[i]!.u, lerp(SOLE[0], SOLE[1], deep)];
		},
		bind: (p, i) => foot.bind(at[i]!.x, Math.min(p.y, 0.02)),
	});
}

/** A boot's leg, from the opening up to its top. */
export function shaft(
	mesh: Builder,
	foot: Foot,
	last: Last,
	top: number,
	room: number,
) {
	const edge = opening(last);
	const from = edge.reduce((n, p) => n + p.y, 0) / edge.length;
	const middleAt = (outline: Point[]): Point => {
		const b = bounds(outline);
		return [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
	};
	const start = middleAt(foot.level(from));
	const polygon = edge.map((p): Point => [p.s, p.t]);
	const outlineOfEdge = hull(polygon);
	// From the back, over the outer side and the front, and round again.
	const toward = Array.from({ length: ROUND + 1 }, (_, k): Point => {
		const a = ((k % ROUND) / ROUND) * Math.PI * 2 + Math.PI;
		return [Math.cos(a), -Math.sin(a)];
	});
	const rings = Math.max(3, Math.round((top - from) / 0.05));
	const first = toward.map((way) => {
		const far = reach(outlineOfEdge, start, way);
		const [x, y] = [start[0] + way[0] * far, start[1] + way[1] * far];
		const near = edge.reduce((a, b) =>
			Math.hypot(a.s - x, a.t - y) < Math.hypot(b.s - x, b.t - y) ? a : b,
		);
		return { s: x, t: y, y: near.y };
	});
	const rows = [first.map((p) => foot.world(p.s, p.t, p.y))];
	for (let j = 1; j <= rings; j++) {
		const f = j / rings;
		const outline = hull(foot.level(lerp(from, top, f)));
		const middle = middleAt(outline);
		rows.push(
			first.map((p, k) => {
				const [x, y] = toward[k]!;
				const far =
					reach(outline, middle, toward[k]!) +
					room +
					(j === rings ? 0.0012 : 0);
				return foot.world(
					middle[0] + x * far,
					middle[1] + y * far,
					lerp(p.y, top, f),
				);
			}),
		);
	}
	mesh.loft(rows, {
		uv: (i, k) => [k / ROUND, lerp(SHAFT[1], SHAFT[0], i / rings)],
		bind: (p, _, k) => foot.bind(first[k]!.s, p.y),
	});
	const rim = rows[rings]!;
	const inside = [
		rim,
		rim.map((p, k) => {
			const [x, y] = toward[k]!;
			return p
				.clone()
				.addScaledVector(
					foot.world(x, y, 0).sub(foot.world(0, 0, 0)),
					-(room + 0.0004),
				)
				.setY(p.y - 0.016);
		}),
	];
	mesh.loft(inside, {
		toward: up,
		line: 0.6,
		uv: () => LINING,
		bind: (p, _, k) => foot.bind(first[k]!.s, p.y),
	});
}

/** Laces tied in a bow: on the instep, or in front of a boot's leg that ends at `top`. */
export function bow(
	mesh: Builder,
	foot: Foot,
	last: Last,
	top: number,
	room: number,
) {
	const y = top ? top - 0.03 : last.high[B]! + 0.004;
	const s = top
		? Math.max(...foot.level(y).map(([x]) => x)) + room + 0.003
		: last.s[B]! + 0.014;
	const t = top
		? (([a, b]) => (a! + b!) / 2)(
				((o) => [o.y0, o.y1])(
					bounds(foot.level(y).filter(([x]) => x > s - room - 0.02)),
				),
			)
		: last.middle[B]!;
	// Outward, forward and up. On the instep it lies, in front of a leg it hangs.
	const loop = [
		[0, 0.001, 0],
		[0.013, 0.005, 0.009],
		[0.029, 0.005, 0.006],
		[0.034, 0.001, -0.006],
		[0.024, 0, -0.011],
		[0, 0.001, -0.001],
	];
	const end = [
		[0, 0.002, 0],
		[0.009, 0.006, -0.009],
		[0.015, 0.006, -0.026],
	];
	for (const g of [1, -1])
		for (const path of [loop, end])
			mesh.tube(
				path.map(([out, ahead, up]) =>
					foot.world(
						s + (top ? ahead! : ahead! + 0.0016 - 0.55 * up!),
						t + g * out!,
						y + (top ? up! : 0.35 * up! + 0.004 - 0.1 * out!),
					),
				),
				0.0027,
				5,
				{ uv: () => LACE, bind: (p) => foot.bind(top ? 0 : last.s[B]!, p.y) },
			);
}

export function tongue(mesh: Builder, foot: Foot, last: Last) {
	const from = last.high[B]! - 0.009;
	const rows = [0, 0.014, 0.025, 0.031].map((rise, i) => {
		const y = from + rise;
		const shin = Math.max(...foot.level(y).map(([s]) => s));
		const s = Math.max(shin + 0.0042, last.s[B]! + 0.003 - rise * 0.75);
		const wide = [0.021, 0.0185, 0.015, 0.006][i]!;
		const thick = [0.0028, 0.0028, 0.0022, 0.0004][i]!;
		return Array.from({ length: 8 }, (_, k) => {
			const a = (k / 8) * Math.PI * 2;
			const t = Math.cos(a) * wide;
			return foot.world(
				s - (t / wide) ** 2 * 0.005 + Math.sin(a) * thick,
				last.middle[B]! + t,
				y,
			);
		});
	});
	mesh.loft(rows, {
		closed: true,
		uv: () => TONGUE,
		bind: (p) => foot.bind(last.s[B]!, p.y),
	});
}
