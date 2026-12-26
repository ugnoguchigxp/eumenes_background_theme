/**
 * The eyes as they are drawn: the lids' edges are brought to curves set by hand, one pair for each kind of
 * eye, as ./contour.ts does with the outline of the face. How large an eye is and where it stands is
 * settled before, by its ball; the skin round it follows less and less the farther off it is.
 */
import type { Person } from "./asked";
import type { Drawing } from "./face-lines";
import type { Model } from "./model";

/** Where along the eye, from the nose outward, each number of a curve stands. */
const steps = [0, 0.1, 0.25, 0.45, 0.65, 0.82, 0.93, 1];
export interface Curve {
	/** How far the edges are from the line between the eye's corners, 1 being its width. */
	up: number[];
	low: number[];
	/** How wide it is beside others, and how much higher its outer corner is than its inner one. */
	wide?: number;
	tilt?: number;
}
const common: Curve = {
	up: [0, 0.21, 0.36, 0.44, 0.42, 0.32, 0.18, 0],
	low: [0, 0.08, 0.19, 0.27, 0.27, 0.2, 0.1, 0],
	tilt: 0.07,
};
export const curves: Record<string, Curve> = {
	own: common,
	wide: common,
	close: common,
	round: {
		up: [0, 0.27, 0.45, 0.53, 0.5, 0.39, 0.23, 0],
		low: [0, 0.13, 0.28, 0.37, 0.36, 0.27, 0.15, 0],
		wide: 0.94,
		tilt: 0.03,
	},
	almond: {
		up: [0, 0.15, 0.3, 0.41, 0.41, 0.33, 0.2, 0],
		low: [0, 0.05, 0.14, 0.21, 0.23, 0.19, 0.1, 0],
		wide: 1.08,
		tilt: 0.12,
	},
	long: {
		up: [0, 0.12, 0.23, 0.31, 0.32, 0.27, 0.17, 0],
		low: [0, 0.04, 0.11, 0.16, 0.18, 0.16, 0.09, 0],
		wide: 1.2,
		tilt: 0.12,
	},
	upturned: {
		up: [0, 0.2, 0.34, 0.42, 0.43, 0.37, 0.24, 0],
		low: [0, 0.09, 0.2, 0.26, 0.23, 0.14, 0.05, 0],
		wide: 1.05,
		tilt: 0.15,
	},
	drooping: {
		up: [0, 0.25, 0.42, 0.47, 0.41, 0.28, 0.13, 0],
		low: [0, 0.05, 0.14, 0.23, 0.27, 0.24, 0.14, 0],
		tilt: -0.12,
	},
	sleepy: {
		up: [0, 0.13, 0.21, 0.24, 0.23, 0.19, 0.12, 0],
		low: [0, 0.08, 0.2, 0.28, 0.28, 0.21, 0.1, 0],
		wide: 1.04,
		tilt: 0,
	},
	big: {
		up: [0, 0.24, 0.41, 0.5, 0.47, 0.37, 0.21, 0],
		low: [0, 0.1, 0.22, 0.31, 0.31, 0.24, 0.12, 0],
		wide: 1.16,
	},
	small: { ...common, wide: 0.8 },
	deep: {
		up: [0, 0.22, 0.34, 0.37, 0.31, 0.2, 0.09, 0],
		low: [0, 0.07, 0.16, 0.22, 0.22, 0.16, 0.08, 0],
		tilt: 0.02,
	},
	flat: {
		up: [0, 0.09, 0.21, 0.32, 0.35, 0.3, 0.18, 0],
		low: [0, 0.06, 0.14, 0.2, 0.2, 0.15, 0.07, 0],
		wide: 1.06,
		tilt: 0.09,
	},
	narrow: {
		up: [0, 0.1, 0.17, 0.21, 0.2, 0.15, 0.08, 0],
		low: [0, 0.05, 0.1, 0.13, 0.13, 0.1, 0.05, 0],
		wide: 1.1,
		tilt: 0.05,
	},
};
/** How far such an eye is open where it is highest, 1 being its width. */
export const tallest = ({ up, low }: Curve) =>
	Math.max(...up) + Math.max(...low);
/** The bow of an eye shut with laughing. */
const laughing = [-0.02, 0.08, 0.15, 0.18, 0.15, 0.09, 0.02, -0.02];
/** Dials whose place these curves take on a drawn face. */
export const ofLids = [
	"eyeUpper",
	"eyeLower",
	"eyeOuter",
	"eyeInner",
	"eyeTilt",
	"eyeOuterLift",
	"eyeHood",
] as const;
/** How far the eyes are shut with laughing, 0 to 1: of the round and the old they shut soonest. */
export const beaming = ({ mood, body, age }: Person) => {
	const soft = (body.weight ?? 0) > 2.5 || age > 65;
	return Math.min(
		1,
		Math.max(0, ((mood.laugh ?? 0) - (soft ? 0.7 : 0.78)) / 0.06),
	);
};
/** How far a face goes over to them. */
export const lidsDrawn = (drawn: number) => Math.min(1, drawn * 1.25);

const clamp = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t));
/** The curve at a place along the eye; rounded over where its numbers stand. */
function along(ys: number[], s: number) {
	const last = steps.length - 1;
	const t = clamp(s);
	const k = Math.min(
		last - 1,
		steps.findLastIndex((at) => at <= t),
	);
	const h = steps[k + 1]! - steps[k]!;
	const lean = (i: number) =>
		i === 0 || i === last
			? (ys[Math.min(last, i + 1)]! - ys[Math.max(0, i - 1)]!) /
				(steps[Math.min(last, i + 1)]! - steps[Math.max(0, i - 1)]!)
			: (ys[i + 1]! - ys[i - 1]!) / (steps[i + 1]! - steps[i - 1]!);
	const u = (t - steps[k]!) / h;
	return (
		ys[k]! * (1 + 2 * u) * (1 - u) ** 2 +
		h * lean(k) * u * (1 - u) ** 2 +
		ys[k + 1]! * u * u * (3 - 2 * u) +
		h * lean(k + 1) * u * u * (u - 1)
	);
}

/** How many places along an edge its corners are looked for. */
const places = 12;
export type Rims = { up: number[]; low: number[] }[];
/** The corners of the skin that are seen as the edges of the lids, from the nose outward: left eye, right eye. */
export function rimsOf({ at, gaze, head, parts }: Model): Rims {
	return [1, -1].map((g) => {
		const box = [9, -9, 9, -9, 9, -9];
		for (let v = 0; v < head; v++) {
			if (!gaze[v * 3 + 2] || at[v * 3]! * g < 0) continue;
			for (let k = 0; k < 3; k++) {
				const x = at[v * 3 + k]! * (k ? 1 : g);
				box[k * 2] = Math.min(box[k * 2]!, x);
				box[k * 2 + 1] = Math.max(box[k * 2 + 1]!, x);
			}
		}
		const [cx, cy, cz] = [0, 1, 2].map(
			(k) => (box[k * 2]! + box[k * 2 + 1]!) / 2,
		) as [number, number, number];
		const x = (v: number) => (at[v * 3]! * g - cx) * 1000;
		const y = (v: number) => (at[v * 3 + 1]! - cy) * 1000;
		const z = (v: number) => (at[v * 3 + 2]! - cz) * 1000;
		// What is turned inward over the edge looks away from whoever stands before the face.
		const inner = new Set<number>();
		for (let i = 0; i < parts.skin.length; i += 3) {
			const [a, b, c] = [0, 1, 2].map((k) => parts.skin[i + k]!) as [
				number,
				number,
				number,
			];
			if ([a, b, c].some((v) => v >= head || z(v) < 3 || at[v * 3]! * g < 0))
				continue;
			if ([a, b, c].some((v) => Math.abs(x(v)) > 16 || Math.abs(y(v)) > 9))
				continue;
			const turned =
				((x(b) - x(a)) * (y(c) - y(a)) - (x(c) - x(a)) * (y(b) - y(a))) * g;
			if (turned < 0) for (const v of [a, b, c]) inner.add(v);
		}
		const middle = (across: number) => -3.6 + (across + 12) * 0.05;
		const edge = (upper: boolean) =>
			Array.from({ length: places + 1 }, (_, i) => {
				const to = -9.4 + (22 * i) / places;
				let best = -1;
				let least = 99;
				for (const v of inner) {
					const over = (y(v) - middle(x(v))) * (upper ? 1 : -1);
					if (over < 0) continue;
					const far = over + 2.5 * Math.max(0, Math.abs(x(v) - to) - 0.5);
					if (far < least) [best, least] = [v, far];
				}
				return best;
			});
		return { up: edge(true), low: edge(false) };
	});
}

const ballsOf = (model: Model) =>
	[1, -1].map((g) =>
		Array.from({ length: model.head }, (_, v) => v).filter(
			(v) => model.gaze[v * 3 + 2] && model.at[v * 3]! * g > 0,
		),
	);

/** Draws in the outer side of each ball, which nobody sees: the temple beside a drawn eye is flatter than it. */
export function tucker(model: Model) {
	const balls = ballsOf(model);
	return (
		at: Float32Array,
		middles: readonly (readonly [number, number, number])[],
	) => {
		for (const [side, g] of [1, -1].entries()) {
			const ball = balls[side]!;
			const [cx, , cz] = middles[side]!;
			const deep = Math.max(...ball.map((v) => at[v * 3 + 2]!)) - cz;
			for (const v of ball) {
				const out = ((at[v * 3]! - cx) * g) / deep;
				const front = (at[v * 3 + 2]! - cz) / deep;
				const less =
					0.24 * smooth((out - 0.45) / 0.4) * smooth((0.5 - front) / 0.3);
				at[v * 3]! -= (at[v * 3]! - cx) * less;
				at[v * 3 + 2]! -= deep * less;
			}
		}
	};
}

export function lidder(model: Model) {
	const rims = rimsOf(model);
	const balls = ballsOf(model);
	const skins = [1, -1].map((g, side) => {
		const own = balls[side]!;
		const [cx, cy, cz] = [0, 1, 2].map(
			(k) => own.reduce((sum, v) => sum + model.at[v * 3 + k]!, 0) / own.length,
		) as [number, number, number];
		/** What closes the socket behind the ball: seen from before, it lies within the opening. */
		const behind = (v: number) => {
			const { up, low } = rims[side]!;
			const [x, y] = [model.at[v * 3]! * g, model.at[v * 3 + 1]!];
			const across = (k: number) =>
				(model.at[up[k]! * 3]! + model.at[low[k]! * 3]!) * 0.5 * g;
			for (let k = 0; k < places; k++) {
				const t = (x - across(k)) / (across(k + 1) - across(k));
				if (t < 0 || t >= 1) continue;
				const [top, floor] = [up, low].map(
					(row) =>
						model.at[row[k]! * 3 + 1]! * (1 - t) +
						model.at[row[k + 1]! * 3 + 1]! * t,
				) as [number, number];
				return y < top - 0.0004 && y > floor + 0.0004;
			}
			return false;
		};
		return [...new Set(model.parts.skin)].filter(
			(v) =>
				v < model.head &&
				!behind(v) &&
				!model.gaze[v * 3 + 2] &&
				model.at[v * 3]! * g > 0 &&
				Math.hypot(model.at[v * 3]! - cx, model.at[v * 3 + 1]! - cy) < 0.042 &&
				model.at[v * 3 + 2]! > cz - 0.012,
		);
	});
	return (at: Float32Array, p: Person, { half, sizes }: Drawing) => {
		const much = lidsDrawn(p.drawn);
		if (much <= 0) return;
		const kind = curves[p.kinds.eyes] ?? common;
		const { face, mood } = p;
		const gain = 1 + 0.6 * p.likeness;
		const dial = (name: (typeof ofLids)[number]) => (face[name] ?? 0) * gain;
		const old = clamp((p.age - 42) / 34);
		const merry = beaming(p);
		const {
			laugh = 0,
			squint = 0,
			browsUp = 0,
			browsDown = 0,
			smile = 0,
		} = mood;
		/** What is asked of one lid is taken from the other: how far the eye is open is settled. */
		const share = [
			Math.max(0.1, 1 + 0.15 * dial("eyeUpper")),
			Math.max(0.1, 1 + 0.17 * dial("eyeLower")),
		] as const;
		const wide = sizes.eyeWide * half;
		const open =
			((sizes.eyeTall / sizes.eyeWide) *
				(1 + 0.12 * browsUp - 0.16 * browsDown - 0.3 * squint)) /
			(Math.max(...kind.up) * share[0] + Math.max(...kind.low) * share[1]);
		// Heavier upper lids rest lower. A smile raises the lower edge independently
		// of the mouth opening. Both edges still meet on the same line at a blink.
		const relief = p.look.relief;
		const upper = open * share[0] * (1 - 0.23 * old * relief);
		const lower =
			open *
			share[1] *
			(1 - 0.1 * smile - (0.45 - 0.15 * old) * laugh) *
			(1 - 0.48 * relief * Math.max(smile, laugh));
		const tilt = (kind.tilt ?? 0.07) + 0.07 * dial("eyeTilt") - 0.015 * old;
		for (const [side, g] of [1, -1].entries()) {
			const box = [9, -9, 9, -9, 9, -9];
			for (const v of balls[side]!)
				for (let k = 0; k < 3; k++) {
					const x = at[v * 3 + k]! * (k ? 1 : g);
					box[k * 2] = Math.min(box[k * 2]!, x);
					box[k * 2 + 1] = Math.max(box[k * 2 + 1]!, x);
				}
			const [cx, cy, cz] = [0, 1, 2].map(
				(k) => (box[k * 2]! + box[k * 2 + 1]!) / 2,
			) as [number, number, number];
			const [rx, ry, rz] = [0, 1, 2].map(
				(k) => (box[k * 2 + 1]! - box[k * 2]!) / 2,
			) as [number, number, number];
			/** The ball's front, and on past its edge as it goes there. */
			const front = (x: number, y: number) => {
				const far = Math.hypot((x - cx) / rx, (y - cy) / ry);
				const most = 0.86;
				const at_ = Math.sqrt(1 - Math.min(far, most) ** 2);
				return rz * (at_ - (Math.max(0, far - most) * most) / at_ / 2);
			};
			const from = cx - wide * (0.5 + 0.045 * dial("eyeInner"));
			const to = cx + wide * (0.5 + 0.06 * dial("eyeOuter"));
			const long = to - from;
			const shut = clamp((side ? mood.blinkRight : mood.blinkLeft) ?? 0);
			// Keep the line of closure independent of the resting aperture.
			const aperture = 1 + 0.22 * g * p.look.lidBalance;
			const wanted = Array.from({ length: places + 1 }, (_, i) => {
				const s = i / places;
				const outer = smooth((s - 0.35) / 0.5);
				const line =
					cy +
					long * (-0.1 - tilt * 0.35 + tilt * s) +
					long * 0.05 * dial("eyeOuterLift") * outer * (s < 1 ? 1 : 0.8);
				const low = -along(kind.low, s) * lower;
				const up =
					along(kind.up, s) *
					upper *
					Math.max(0.2, 1 - 0.16 * dial("eyeHood") * outer);
				// Shut, both edges lie a little above where the lower one is; laughing, on a bow.
				const met = low * 0.72 + (along(laughing, s) - low * 0.72) * merry;
				const closed = Math.max(shut, merry);
				return {
					x: from + long * s,
					up: line + long * (up * aperture + (met - up * aperture) * closed),
					low: line + long * (low * aperture + (met - low * aperture) * closed),
				};
			});
			const rim = rims[side]!;
			const now = wanted.map((_, i) => {
				const [a, b] = [rim.up[i]! * 3, rim.low[i]! * 3];
				return {
					x: (at[a]! + at[b]!) * 0.5 * g,
					up: at[a + 1]!,
					low: at[b + 1]!,
				};
			});
			for (let i = 1; i <= places; i++)
				now[i]!.x = Math.max(now[i]!.x, now[i - 1]!.x + 1e-5);
			for (const v of skins[side]!) {
				const x = at[v * 3]! * g;
				const y = at[v * 3 + 1]!;
				let k = 0;
				while (k < places - 1 && x > now[k + 1]!.x) k++;
				const [a, b] = [now[k]!, now[k + 1]!];
				const t = clamp((x - a.x) / (b.x - a.x));
				const mix = (key: "x" | "up" | "low", of: typeof now) =>
					of[k]![key] + (of[k + 1]![key] - of[k]![key]) * t;
				const [up, low] = [mix("up", now), mix("low", now)];
				/** 1 at the upper edge and over it, 0 at the lower one and under it. */
				const above =
					up - low > 1e-6 ? clamp((y - low) / (up - low)) : y > up ? 1 : 0;
				const beyond = Math.max(0, now[0]!.x - x, x - now[places]!.x);
				const off = Math.max(0, y - up, low - y);
				const near = 1 - smooth(Math.hypot(beyond, off) / (rx * 0.85));
				if (near <= 0) continue;
				const dx = mix("x", wanted) - mix("x", now);
				const dy =
					(mix("up", wanted) - up) * above +
					(mix("low", wanted) - low) * (1 - above);
				const [x1, y1] = [x + dx * near * much, y + dy * near * much];
				at[v * 3] = x1 * g;
				at[v * 3 + 1] = y1;
				at[v * 3 + 2]! += (front(x1, y1) - front(x, y)) * near;
				// Nothing of the lids sinks into the ball; what lies behind its middle is let be.
				const z = at[v * 3 + 2]!;
				const sunk = Math.max(0, cz + front(x1, y1) + 0.0002 - z);
				at[v * 3 + 2] =
					z + sunk * smooth((near - 0.45) / 0.35) * clamp((z - cz) / 0.0015);
			}
		}
	};
}
