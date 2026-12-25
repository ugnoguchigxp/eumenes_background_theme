/** The ways hair runs over a head and falls from it: paths that the solids of ./hair-mesh.ts follow. */
import {
	add,
	dirOf,
	downOf,
	mix,
	type P,
	type Skull,
	smooth,
	sub,
	unit,
} from "./hair-head";
import type { Hairline } from "./hairline";

export interface Run {
	/** The direction it grows from, the one it is drawn toward, and the angle round where it ends up. */
	root: P;
	via?: P;
	round: number;
	/** Metres off the skin. */
	lift: (down: number, within: number) => number;
	/** It ends so many millimetres past the hairline, */
	past: number;
	/** or at this height, whichever comes first. */
	hem: number;
	/** How much wider (or narrower) it gets as it falls, and turns under at its end. */
	flare?: number;
	under?: number;
}

/** Between two directions, the shorter way round the ball. */
export function turned(a: P, b: P, t: number): P {
	const between = Math.acos(
		Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])),
	);
	if (between < 1e-4) return a;
	const s = Math.sin(between);
	const u = Math.sin((1 - t) * between) / s;
	const v = Math.sin(t * between) / s;
	return [a[0] * u + b[0] * v, a[1] * u + b[1] * v, a[2] * u + b[2] * v];
}

/** `count` places evenly far apart along a path. */
export function evened(path: P[], count: number): P[] {
	const far = [0];
	for (let i = 1; i < path.length; i++)
		far.push(far[i - 1]! + Math.hypot(...sub(path[i]!, path[i - 1]!)));
	const whole = far.at(-1)!;
	let i = 0;
	return Array.from({ length: count }, (_, k) => {
		const to = (whole * k) / (count - 1);
		while (i + 2 < path.length && far[i + 1]! < to) i++;
		if (path.length < 2) return path[0]!;
		const step = far[i + 1]! - far[i]!;
		const t = step ? Math.min(1, Math.max(0, (to - far[i]!) / step)) : 0;
		return add(path[i]!, sub(path[i + 1]!, path[i]!), t);
	});
}

/**
 * One run of hair: over the skull from its root until the hairline, its length, or the widest of the
 * head, and from there straight down. Where nothing grows on the way, it is hidden under the skin.
 */
export function run(skull: Skull, how: Hairline, of: Run, count: number): P[] {
	const to = dirOf(150, of.round);
	const path: P[] = [];
	const hangs = Number.isFinite(of.hem) && of.hem < skull.c[1] - 0.04;
	let last = of.root;
	let inside = 0;
	for (let i = 0; i <= 48; i++) {
		const s = i / 48;
		const d = of.via
			? turned(turned(of.root, of.via, s), turned(of.via, to, s), s)
			: turned(of.root, to, s);
		const within = skull.within(d, how);
		const down = downOf(d);
		const p = skull.at(d, of.lift(down, within));
		// No hair begins below the ears, whatever the hairline says of the throat.
		if (within < -of.past || (!path.length && down > 115)) {
			if (!path.length) {
				last = d;
				continue;
			}
			const t = Math.min(1, (inside + of.past) / (inside - within || 1));
			const end = turned(last, d, t);
			path.push(skull.at(end, of.lift(downOf(end), -of.past)));
			break;
		}
		const before = path.at(-1);
		if (p[1] < of.hem && before) {
			const t = (before[1] - of.hem) / (before[1] - p[1] || 1);
			path.push(add(before, sub(p, before), t));
			break;
		}
		path.push(hangs ? offEars(skull, p) : p);
		last = d;
		inside = within;
		if (hangs && down > 96) {
			fall(skull, path, of);
			break;
		}
	}
	// All at the head's middle: unseen, and left out of the mass.
	if (path.length < 2) return Array.from({ length: count }, () => skull.c);
	return evened(path, count);
}

/** From the end of a path down to its hem, giving way to the ears, the body and the clothes. */
function fall(skull: Skull, path: P[], of: Run) {
	const from = path.at(-1)!;
	const [x, z] = [from[0] - skull.c[0], from[2] - skull.c[2]];
	const out = Math.hypot(x, z);
	const way = Math.atan2(x, z);
	const tall = from[1] - of.hem;
	const before = Math.abs(of.round) < 100;
	const steps = Math.max(6, Math.ceil(tall / 0.014));
	for (let i = 1; i <= steps; i++) {
		const t = i / steps;
		const far =
			out +
			(of.flare ?? 0) * smooth(0, 1, t) -
			(of.under ?? 0) * smooth(0.55, 1, t) ** 2;
		const y = from[1] - tall * t;
		const x = Math.sin(way) * far;
		const inward = Math.sign(x) * Math.min(Math.abs(x), skull.broad);
		const p: P = [
			skull.c[0] +
				mix(x, inward, smooth(skull.shoulder + 0.05, skull.shoulder - 0.03, y)),
			y,
			skull.c[2] + Math.cos(way) * far,
		];
		path.push(skull.clear(offEars(skull, p), before, 0.012));
	}
}

/** Hair that falls past an ear is led round outside it, from well above to well below. */
export function offEars(skull: Skull, p: P): P {
	const { ear } = skull;
	const x = p[0] - skull.c[0];
	const wide = ear.x + 0.01;
	if (Math.abs(x) >= wide) return p;
	const near =
		smooth(ear.high + 0.05, ear.high + 0.004, p[1]) *
		smooth(ear.low - 0.06, ear.low - 0.004, p[1]) *
		smooth(ear.z + 0.05, ear.z + 0.018, p[2]) *
		smooth(ear.z - 0.075, ear.z - 0.035, p[2]) *
		smooth(0.025, 0.055, Math.abs(x));
	return [mix(p[0], skull.c[0] + Math.sign(x) * wide, near), p[1], p[2]];
}

/** A smooth path through places (Catmull-Rom), kept `off` the skin where it is over the head. */
export function through(
	skull: Skull,
	places: P[],
	count: number,
	off = 0.004,
): P[] {
	const n = places.length - 1;
	return Array.from({ length: count }, (_, k) => {
		const s = (k / (count - 1)) * n;
		const i = Math.min(n - 1, Math.floor(s));
		const t = s - i;
		const [a, b, c, d] = [i - 1, i, i + 1, i + 2].map(
			(j) => places[Math.max(0, Math.min(n, j))]!,
		) as [P, P, P, P];
		const p = [0, 1, 2].map(
			(q) =>
				0.5 *
				(2 * b[q]! +
					(c[q]! - a[q]!) * t +
					(2 * a[q]! - 5 * b[q]! + 4 * c[q]! - d[q]!) * t * t +
					(3 * (b[q]! - c[q]!) + d[q]! - a[q]!) * t * t * t),
		) as P;
		if (p[1] < skull.c[1] - 0.075) return p;
		const rel = sub(p, skull.c);
		const d_ = unit(rel);
		const need = skull.radius(d_) + off;
		return Math.hypot(...rel) < need ? add(skull.c, d_, need) : p;
	});
}

/** A path turned about the head's upright axis, more toward its end. */
export function swirled(skull: Skull, path: P[], degrees: number): P[] {
	return path.map((p, i) => {
		const a = ((degrees * Math.PI) / 180) * (i / (path.length - 1)) ** 2;
		const [x, z] = [p[0] - skull.c[0], p[2] - skull.c[2]];
		return [
			skull.c[0] + x * Math.cos(a) + z * Math.sin(a),
			p[1],
			skull.c[2] - x * Math.sin(a) + z * Math.cos(a),
		];
	});
}

/** A path made to wave across and in and out, the more the farther along. */
export function waved(
	skull: Skull,
	path: P[],
	much: number,
	long: number,
	phase: number,
): P[] {
	let far = 0;
	return path.map((p, i) => {
		if (i) far += Math.hypot(...sub(p, path[i - 1]!));
		const a = (far / long) * 2 * Math.PI + phase;
		const grow = much * smooth(0.02, 0.09, far);
		const out = unit([p[0] - skull.c[0], 0, p[2] - skull.c[2]]);
		const side: P = [out[2], 0, -out[0]];
		return add(
			add(p, side, Math.sin(a) * grow),
			out,
			mix(0, grow * 0.8, 0.5 + 0.5 * Math.cos(a)),
		);
	});
}
