/**
 * Sleeves as they hang. A garment is cut on arms held out; let down, the shoulder turns into a lump
 * over a hollow. So the outer side of each sleeve is laid straight in the stance it is worn in, and
 * taken back from there corner by corner.
 */
import { type Matrix4, Vector3 } from "three";
import type { Held } from "./piece";
import { hanging } from "./pose";
import { bent, moved, type Rig } from "./rig";
import { type Anatomy, along, clamp } from "./wear-body";
import type { TopCut } from "./wear-kind";
import { sleeveEnd } from "./wear-sleeve";
import { type Cloth, charts, ppm, sheet } from "./wear-mesh";

/** Heights are told apart to a centimetre. */
const step = 0.01;
/** The outermost a side reaches, by height. */
class Outline {
	private readonly most: [Float32Array, Float32Array] = [
		new Float32Array(260),
		new Float32Array(260),
	];
	take(x: number, y: number) {
		const own = this.most[x > 0 ? 0 : 1];
		const k = Math.floor(y / step);
		if (k >= 0 && k < own.length) own[k] = Math.max(own[k]!, Math.abs(x));
	}
	/** Of the heights around one, or 0 where nothing is. */
	at(side: 0 | 1, y: number) {
		const k = Math.floor(y / step);
		const own = this.most[side];
		return Math.max(own[k - 1] ?? 0, own[k] ?? 0, own[k + 1] ?? 0);
	}
}

export function hanger(
	{ groups }: Anatomy,
	rig: Rig,
	shape: Held & { at: Float32Array; joints: Float32Array },
) {
	const bones = moved(rig, shape.joints, hanging(rig, shape.joints));
	/** What the next sleeve has to clear: the arms, and what is worn on them already. */
	const under = new Outline();
	const arms = [...groups.armL, ...groups.armR];
	const pick = (list: ArrayLike<number>, of: number, wide: number) =>
		list instanceof Uint8Array
			? list.subarray(of * wide, of * wide + wide)
			: Array.prototype.slice.call(list, of * wide, of * wide + wide);
	const skin = bent(
		Float32Array.from(arms.flatMap((v) => [...pick(shape.at, v, 3)])),
		{
			of: Uint8Array.from(arms.flatMap((v) => [...pick(shape.of, v, 4)])),
			hold: Uint8Array.from(arms.flatMap((v) => [...pick(shape.hold, v, 4)])),
		},
		bones,
	);
	for (let i = 0; i < skin.length; i += 3) under.take(skin[i]!, skin[i + 1]!);

	return (cloth: Cloth, held: Held, cut: TopCut) => {
		const at = bent(Float32Array.from(cloth.at), held, bones);
		const same = cloth.twin.map(
			(to, v) =>
				to >= 0 &&
				[0, 1, 2].every((k) => cloth.at[v * 3 + k] === cloth.at[to * 3 + k]),
		);
		const long = (v: number) =>
			cloth.uv[v * 2 + 1]! * (sheet / ppm) - charts.sleeve.top;
		const drawn = (v: number) => cloth.uv[v * 2]! * sheet >= charts.sleeve.x;
		for (const [side, g] of [
			[0, 1],
			[1, -1],
		] as const) {
			const own: number[] = [];
			cloth.part.forEach((part, v) => {
				if (/^(arm|cap)/.test(part) && part.endsWith(g > 0 ? "L" : "R"))
					own.push(v);
			});
			/** Ring by ring, by how far down the sleeve: its outermost corner, and its middle. */
			const rings = new Map<number, { x: number; y: number; in: number }>();
			for (const v of own) {
				if (!drawn(v)) continue;
				const s = Math.round(long(v) * 250);
				const x = at[v * 3]! * g;
				const ring = rings.get(s) ?? { x: -9, y: 0, in: 9 };
				if (x > ring.x) [ring.x, ring.y] = [x, at[v * 3 + 1]!];
				ring.in = Math.min(ring.in, x);
				rings.set(s, ring);
			}
			const down = [...rings]
				.map(([s, ring]) => ({ s: s / 250, ...ring }))
				.filter(({ s }) => s > 0.03)
				.sort((a, b) => b.y - a.y);
			const top = down[0];
			if (!top) continue;
			// The line falls a little outward, and clears what is under it by no more than it has to.
			const { lean, off, more, wrist } = falls(cut);
			const from = Math.max(
				...down
					.filter(({ s }) => s < 0.3)
					.map(({ y }) => under.at(side, y) + off - lean * (top.y - y)),
			);
			const much = down.map(({ s, x, y, in: inner }): [number, number] => {
				// A cuff that holds the wrist stays as it is: the cloth bags over it.
				if (s > wrist) return [y, 1];
				const middle = (x + inner) / 2;
				const to = Math.min(
					from + lean * (top.y - y),
					x + more * clamp(s / 0.4),
				);
				return [y, clamp((to - middle) / (x - middle), 0.6, 1.9)];
			});
			const middles = down.map(({ x, y, in: inner }): [number, number] => [
				y,
				(x + inner) / 2,
			]);
			much.reverse();
			middles.reverse();
			for (const v of own) {
				// It is sewn to the body where that is.
				const sewn = drawn(v) ? clamp((long(v) - 0.004) / 0.05) : 1;
				const [x, y] = [at[v * 3]! * g, at[v * 3 + 1]!];
				const middle = along(middles, y);
				if (x > middle && sewn > 0) {
					const by = 1 + (along(much, y) - 1) * sewn;
					at[v * 3] = g * (middle + (x - middle) * by);
				}
				// Under the arm it lies against the body: a slit there would show what is behind.
				if (x < middle && drawn(v)) {
					const s = long(v);
					at[v * 3]! -=
						g * 0.012 * clamp((s - 0.02) / 0.05) * clamp((0.26 - s) / 0.1);
				}
			}
		}
		const lifted = new Set<number>();
		for (const [side, g] of [
			["left", 1],
			["right", -1],
		] as const) {
			const j = rig.names.indexOf(`${side}_arm`);
			const joint = new Vector3().fromArray(shape.joints, j * 3);
			const { x, y } = joint.applyMatrix4(bones[j]!);
			for (const v of cornered(cloth, at, [x * g, y], g, cut)) lifted.add(v);
		}
		cloth.part.forEach((part, v) => {
			const arm = /^(arm|cap)/.test(part);
			if (arm) under.take(at[v * 3]!, at[v * 3 + 1]!);
			if (lifted.has(v) || (arm && (!drawn(v) || long(v) > 0.004)))
				back(cloth, held, bones, at, v);
		});
		// Two corners at one place stay there to the last digit, or specks of light come through.
		for (const [v, to] of cloth.twin.entries())
			if (to >= 0 && same[v])
				for (let k = 0; k < 3; k++) cloth.at[v * 3 + k] = cloth.at[to * 3 + k]!;
	};
}

/**
 * The shoulder as it is drawn: a straight line from the neck, a corner, and the straight line of the
 * sleeve. What is sewn over a round shoulder is moved out to there, away from the joint. Tells which
 * corners it moved.
 */
function cornered(
	cloth: Cloth,
	at: Float32Array,
	[x0, y0]: [number, number],
	g: 1 | -1,
	cut: TopCut,
) {
	const spots: [number, number][] = [];
	const near = (v: number): [number, number] => [
		at[v * 3]! * g - x0,
		at[v * 3 + 1]! - y0,
	];
	for (let i = 0; i < cloth.index.length; i++) {
		// A hood or a collar is higher than the shoulder that it lies on.
		if (cloth.part[cloth.index[i]!] === "neck") continue;
		const [a, b] = [
			near(cloth.index[i]!),
			near(cloth.index[i % 3 === 2 ? i - 2 : i + 1]!),
		];
		if (a[0] < -0.12 || a[1] < -0.2) continue;
		for (let t = 0; t < 1; t += 0.2)
			spots.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
	}
	const highest = (x: number) =>
		Math.max(
			-1,
			...spots.filter((p) => Math.abs(p[0] - x) < 0.012).map(([, y]) => y),
		);
	const widest = (y: number) =>
		Math.max(
			-1,
			...spots.filter((p) => Math.abs(p[1] - y) < 0.012).map(([x]) => x),
		);
	const set = cut.padded !== undefined;
	/** How sharp the corner is: the more, the less it is rounded. */
	const round = set ? 9 : 5.5;
	const from = highest(-0.045);
	const slope = clamp(
		(highest(-0.08) - from) / 0.035 + 0.06,
		set ? 0.24 : 0.34,
		set ? 0.34 : 0.46,
	);
	const out = widest(-0.07);
	const lean = clamp((widest(-0.17) - out) / 0.1, 0.02, 0.2);
	const moved: number[] = [];
	const step = Math.PI / 30;
	const reach: number[] = [];
	for (const [x, y] of spots) {
		const k = Math.round(Math.atan2(y, x) / step) + 15;
		if (k >= 0) reach[k] = Math.max(reach[k] ?? 0, Math.hypot(x, y));
	}
	const by = Array.from({ length: 40 }, (_, k) => {
		const [cos, sin] = [Math.cos((k - 15) * step), Math.sin((k - 15) * step)];
		const [top, side] = [
			(sin + slope * cos) / (from - 0.045 * slope),
			(cos + lean * sin) / (out - 0.07 * lean),
		].map((n) => Math.max(0, n));
		const to = (top! ** round + side! ** round) ** (-1 / round);
		return reach[k] ? clamp(to / reach[k], 0.92, 1.3) : 1;
	});
	// What lies round the neck keeps its place, and so does the cloth under it.
	let clear = -0.085;
	cloth.part.forEach((part, v) => {
		if (part === "neck" && near(v)[1] > -0.03)
			clear = Math.min(-0.03, Math.max(clear, near(v)[0]));
	});
	for (let v = 0; v < cloth.count; v++) {
		const [x, y] = near(v);
		if (cloth.part[v] === "neck") continue;
		if (x < -0.12 || y < -0.2 || Math.hypot(x, y) > 0.3) continue;
		const k = Math.atan2(y, x) / step + 15;
		const n = Math.floor(k);
		if (n < 0 || n > 38) continue;
		// Neither the neck nor the arm below have part in it.
		const much =
			(by[n]! + (by[n + 1]! - by[n]!) * (k - n) - 1) *
			clamp((x - clear) / 0.04) *
			clamp((y + 0.12) / 0.07);
		if (Math.abs(much) < 1e-4) continue;
		at[v * 3]! += g * x * much;
		at[v * 3 + 1]! += y * much;
		moved.push(v);
	}
	return moved;
}
/** How a sleeve falls: outward by the metre, clear of the arm, and how much wider it may become. */
function falls(cut: TopCut) {
	const tight = { rib: 0.036, shirt: 0.06 }[cut.cuff as string];
	const wrist = tight ? sleeveEnd(cut.sleeve) - tight : 1;
	if (cut.padded !== undefined)
		return { lean: 0.13, off: 0.01, more: 0.03, wrist };
	const loose = clamp((cut.sleeveEase! - 0.008) / 0.018);
	return {
		wrist,
		lean: 0.065 + 0.065 * loose,
		off: 0.007 + 0.008 * loose,
		more: 0.024 * loose,
	};
}

/** One corner from the stance it is worn in back to where it is cut. */
export function back(
	cloth: { at: number[] | Float32Array },
	held: Held,
	bones: Matrix4[],
	at: Float32Array,
	v: number,
) {
	const m = new Float64Array(12);
	for (let k = 0; k < 4; k++) {
		const w = held.hold[v * 4 + k]! / 255;
		if (!w) continue;
		const { elements } = bones[held.of[v * 4 + k]!]!;
		for (let c = 0; c < 4; c++)
			for (let r = 0; r < 3; r++) m[c * 3 + r]! += w * elements[c * 4 + r]!;
	}
	const [a, d, e, b, f, h, c, i, j] = m as unknown as number[] as [
		number,
		number,
		number,
		number,
		number,
		number,
		number,
		number,
		number,
	];
	const p = [0, 1, 2].map((k) => at[v * 3 + k]! - m[9 + k]!) as [
		number,
		number,
		number,
	];
	const whole = a * (f * j - i * h) - b * (d * j - i * e) + c * (d * h - f * e);
	const solved = [
		p[0] * (f * j - i * h) -
			b * (p[1] * j - i * p[2]) +
			c * (p[1] * h - f * p[2]),
		a * (p[1] * j - i * p[2]) -
			p[0] * (d * j - i * e) +
			c * (d * p[2] - p[1] * e),
		a * (f * p[2] - p[1] * h) -
			b * (d * p[2] - p[1] * e) +
			p[0] * (d * h - f * e),
	];
	for (let k = 0; k < 3; k++) cloth.at[v * 3 + k] = solved[k]! / whole;
}
