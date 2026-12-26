/**
 * Bodies as the distance to them: what is drawn out along a line in the middle plane, with a section at each place of it.
 * All of a horse is that, and grows together where such bodies meet.
 */

/** So far through a place of the line: `x` aside, half as wide as `wide`, and so far to either side of the line in its own plane. */
export type Section = {
	y: number;
	z: number;
	x?: number;
	wide: number;
	/** Ahead of a leg, over a back, or along the bridge of a nose: to the right of the way the line goes, seen from +x. */
	fore: number;
	back: number;
	/** 2 is an ellipse; more is squarer. */
	square?: number;
	/** The bones that have it there, as much the one as the other; without, as those before and behind it. */
	of?: string | readonly [string, string];
};
/** How much each bone has of a place, all of them together 1. */
export type Held = Map<string, number>;
/** Distance to the surface: less than 0 within. */
export type Body = {
	/** How far it reaches: nothing of it is out of this. */
	low: readonly [number, number, number];
	high: readonly [number, number, number];
	far(x: number, y: number, z: number): number;
	/** Metres over which it grows into the others. */
	soft: number;
	/** The bones that have the place on it that is nearest to there. */
	held(x: number, y: number, z: number): Held;
};
const FINE = 6;
const spline = (a: number, b: number, c: number, d: number, t: number) => {
	const [p, q] = [(c - a) / 2, (d - b) / 2];
	return (
		(2 * b - 2 * c + p + q) * t * t * t +
		(-3 * b + 3 * c - 2 * p - q) * t * t +
		p * t +
		b
	);
};
/** Numbers a sample takes: y, z, x, 1/wide, 1/fore, 1/back, square, the way it goes. */
const EACH = 9;

/** `ends`: how far it is rounded off at its beginning and its end, in metres. */
export function loft(
	sections: readonly Section[],
	{ soft, ends }: { soft: number; ends: readonly [number, number] },
): Body {
	const many = (sections.length - 1) * FINE + 1;
	const at = new Float64Array(many * EACH);
	const all = (name: "y" | "z" | "wide" | "fore" | "back", k: number) =>
		sections[Math.min(sections.length - 1, Math.max(0, k))]![name];
	for (let i = 0; i < many; i++) {
		const k = Math.min(sections.length - 2, Math.floor(i / FINE));
		const t = i / FINE - k;
		const of = (name: Parameters<typeof all>[0]) =>
			spline(
				all(name, k - 1),
				all(name, k),
				all(name, k + 1),
				all(name, k + 2),
				t,
			);
		const [a, b] = [sections[k]!, sections[k + 1]!];
		const blend = (p = 0, q = 0) => p + (q - p) * t;
		at.set(
			[
				of("y"),
				of("z"),
				blend(a.x, b.x),
				Math.max(1e-3, of("wide")),
				Math.max(1e-3, of("fore")),
				Math.max(1e-3, of("back")),
				blend(a.square ?? 2, b.square ?? 2),
			],
			i * EACH,
		);
	}
	const low = [Infinity, Infinity, Infinity];
	const high = [-Infinity, -Infinity, -Infinity];
	for (let i = 0; i < many; i++) {
		const [p, q] = [Math.max(0, i - 1), Math.min(many - 1, i + 1)];
		const dy = at[q * EACH]! - at[p * EACH]!;
		const dz = at[q * EACH + 1]! - at[p * EACH + 1]!;
		const long = Math.hypot(dy, dz) || 1;
		at[i * EACH + 7] = dy / long;
		at[i * EACH + 8] = dz / long;
		const [y, z, x, wide, fore, back] = at.subarray(i * EACH, i * EACH + 6);
		const round = Math.max(wide!, fore!, back!, i ? 0 : ends[0], ends[1]);
		for (const [k, it, r] of [
			[0, x!, wide! + 0.01],
			[1, y!, round],
			[2, z!, round],
		] as const) {
			low[k] = Math.min(low[k]!, it - r);
			high[k] = Math.max(high[k]!, it + r);
		}
	}
	// (What is asked for again and again is worked out with no lists: it is asked for a million times.)
	let [k, t] = [0, 0];
	/** Finds the sample before the nearest place of the line, `k`, and how far that is on to the next, `t`. */
	function nearest(y: number, z: number) {
		let best = Infinity;
		let close = 0;
		for (let i = 0; i < many; i += FINE / 2) {
			const dy = y - at[i * EACH]!;
			const dz = z - at[i * EACH + 1]!;
			const off = dy * dy + dz * dz;
			if (off < best) {
				best = off;
				close = i;
			}
		}
		best = Infinity;
		const last = Math.min(many - 1, close + FINE);
		for (let i = Math.max(0, close - FINE); i < last; i++) {
			const o = i * EACH;
			const ay = at[o]!;
			const az = at[o + 1]!;
			const ly = at[o + EACH]! - ay;
			const lz = at[o + EACH + 1]! - az;
			const py = y - ay;
			const pz = z - az;
			let part = (py * ly + pz * lz) / (ly * ly + lz * lz || 1);
			part = part < 0 ? 0 : part > 1 ? 1 : part;
			const ey = py - ly * part;
			const ez = pz - lz * part;
			const off = ey * ey + ez * ez;
			if (off < best) {
				best = off;
				k = i;
				t = part;
			}
		}
	}
	const owners = sections.map(({ of }) =>
		of === undefined ? undefined : typeof of === "string" ? [of] : of,
	);
	function held(_: number, y: number, z: number): Held {
		nearest(y, z);
		const place = (k + t) / FINE;
		const known = owners.flatMap((of, k) => (of ? [{ of, k }] : []));
		const before = known.findLast((it) => it.k <= place) ?? known[0]!;
		const after = known.find((it) => it.k >= place) ?? known.at(-1)!;
		const on =
			after.k > before.k ? (place - before.k) / (after.k - before.k) : 0;
		const all: Held = new Map();
		for (const [{ of }, much] of [
			[before, 1 - on],
			[after, on],
		] as const)
			for (const bone of of)
				all.set(bone, (all.get(bone) ?? 0) + much / of.length);
		return all;
	}
	const of = (o: number, n: number) =>
		at[o + n]! + (at[o + EACH + n]! - at[o + n]!) * t;
	function far(x: number, y: number, z: number) {
		nearest(y, z);
		const o = k * EACH;
		const ty = of(o, 7);
		const tz = of(o, 8);
		const dy = y - of(o, 0);
		const dz = z - of(o, 1);
		// (To the right of the way it goes: up, for what goes ahead; ahead, for what goes down.)
		const across = dy * tz - dz * ty;
		const first = k === 0 && t === 0;
		const beyond = first || (k === many - 2 && t === 1);
		const p = of(o, 6);
		const wide = of(o, 3);
		const high = of(o, across > 0 ? 4 : 5);
		const end = first ? ends[0] : ends[1];
		const a = Math.abs(x - of(o, 2)) / wide;
		const b = Math.abs(across) / high;
		const c = beyond ? Math.abs(dy * ty + dz * tz) / end : 0;
		if (p === 2) {
			const much = Math.sqrt(a * a + b * b + c * c);
			if (much < 1e-5) return -Math.min(wide, high);
			const [u, v, w] = [a / wide, b / high, c / end];
			return ((much - 1) * much) / Math.sqrt(u * u + v * v + w * w);
		}
		const sum = a ** p + b ** p + c ** p;
		if (sum < 1e-9) return -Math.min(wide, high);
		const much = sum ** (1 / p);
		const g = much / sum;
		const u = (g * a ** (p - 1)) / wide;
		const v = (g * b ** (p - 1)) / high;
		const w = (g * c ** (p - 1)) / end;
		return (much - 1) / (Math.sqrt(u * u + v * v + w * w) || 1);
	}
	return {
		low: low as unknown as Body["low"],
		high: high as unknown as Body["high"],
		far,
		soft,
		held,
	};
}
/** A muscle or a bone that stands out: longer one way than the others. */
export const lump = (
	[x, y, z]: readonly [number, number, number],
	[wide, high, long]: readonly [number, number, number],
	{ soft, bone, turn = 0 }: { soft: number; bone: string; turn?: number },
): Body => {
	const own: Held = new Map([[bone, 1]]);
	const [c, s] = [Math.cos(turn), Math.sin(turn)];
	const r = Math.max(high, long);
	return {
		low: [x - wide, y - r, z - r],
		high: [x + wide, y + r, z + r],
		soft,
		held: () => own,
		far(px, py, pz) {
			const dy = py - y;
			const dz = pz - z;
			const a = (px - x) / wide;
			const b = (dy * c - dz * s) / high;
			const d = (dy * s + dz * c) / long;
			const much = Math.sqrt(a * a + b * b + d * d);
			if (much < 1e-6) return -Math.min(wide, high, long);
			const u = a / wide;
			const v = b / high;
			const w = d / long;
			return ((much - 1) * much) / Math.sqrt(u * u + v * v + w * w);
		},
	};
};
