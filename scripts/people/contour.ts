/**
 * The face as it is drawn: where the nose, the mouth and the chin lie below the eyes, and how wide the
 * face is on the way down. The curves are set by hand, one for each kind of contour, and the head is
 * brought to them; something of what the person's own were is kept.
 */
import type { Person } from "./asked";
import type { Drawing } from "./face-lines";
import { agreed } from "./face-rules";
import { weightOf, wished } from "./face-wish";
import { jawEdge, jawFront } from "./jaw";
import type { Model } from "./model";

/** How far down from the eyes to the chin each number of a curve stands. */
const steps = [0, 0.2, 0.4, 0.55, 0.7, 0.82, 0.92, 0.97, 1];
/** Half the width there, 1 being that at the eyes; and how long the lower face is beside others. */
const curves: Record<string, { wide: number[]; long: number }> = {
	oval: {
		wide: [1, 1, 0.96, 0.885, 0.755, 0.582, 0.366, 0.225, 0.05],
		long: 1,
	},
	round: {
		wide: [1, 1.01, 0.995, 0.94, 0.83, 0.687, 0.49, 0.328, 0.12],
		long: 0.96,
	},
	long: {
		wide: [1, 0.99, 0.945, 0.87, 0.74, 0.577, 0.355, 0.205, 0.042],
		long: 1.08,
	},
	square: {
		wide: [1, 1, 0.985, 0.94, 0.845, 0.712, 0.52, 0.35, 0.138],
		long: 1,
	},
	triangle: {
		wide: [1, 0.99, 0.925, 0.825, 0.67, 0.497, 0.3, 0.17, 0.034],
		long: 1,
	},
	diamond: {
		wide: [0.98, 1, 0.95, 0.855, 0.71, 0.537, 0.325, 0.185, 0.038],
		long: 1.03,
	},
	base: {
		wide: [1, 1, 0.99, 0.945, 0.835, 0.672, 0.47, 0.315, 0.12],
		long: 0.98,
	},
	strongChin: {
		wide: [1, 0.995, 0.95, 0.875, 0.76, 0.632, 0.48, 0.325, 0.138],
		long: 1.05,
	},
	shortChin: {
		wide: [1, 1, 0.965, 0.88, 0.735, 0.557, 0.335, 0.195, 0.042],
		long: 0.96,
	},
	plump: {
		wide: [1, 1.02, 1.015, 0.96, 0.85, 0.702, 0.5, 0.335, 0.126],
		long: 0.97,
	},
	hollow: {
		wide: [1, 0.985, 0.925, 0.845, 0.725, 0.562, 0.345, 0.2, 0.042],
		long: 1.05,
	},
};
/** What a man's jaw, a woman's, a heavy face and years add to it. */
const manly = [0, 0, 0.002, 0.012, 0.03, 0.048, 0.055, 0.05, 0.02];
const womanly = [0, 0, 0, 0, 0.004, 0.006, 0.004, 0, 0];
const heavy = [0, 0.018, 0.038, 0.062, 0.083, 0.09, 0.08, 0.06, 0.02];
/** Young or old, a drawn face is full down to the corners of its mouth; from there it goes to the chin. */
const full = [0, 0.006, 0.016, 0.03, 0.034, 0.022, 0.006, 0, 0];
const aged = [0, 0.005, 0.015, 0.035, 0.05, 0.05, 0.03, 0.02, 0];
/** Dials that change this by hand: they come after it. */
export const byHand = [
	"jawWide",
	"taper",
	"jawCorner",
	"chinWide",
	"cheekFull",
	"cheekboneOut",
] as const;

/** Dials of where something stands: as far as a face is drawn it is put there, and not pushed as well. */
export const placed = ["chinLong", "jawLong", "mouthUp"] as const;
export const drawnBy = (p: Person) => Math.min(1, p.drawn * 1.25);

const clamp = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (t: number) => {
	const c = clamp(t);
	return c * c * (3 - 2 * c);
};
/** A smooth curve through points, without going past any of them. */
function through(xs: number[], ys: number[], x: number) {
	const last = xs.length - 1;
	if (x <= xs[0]!) return ys[0]!;
	if (x >= xs[last]!) return ys[last]!;
	const k = xs.findLastIndex((at) => at <= x);
	const rise = (i: number) => (ys[i + 1]! - ys[i]!) / (xs[i + 1]! - xs[i]!);
	const lean = (i: number) => {
		if (i === 0) return rise(0);
		if (i === last) return rise(last - 1);
		const [a, b] = [rise(i - 1), rise(i)];
		return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
	};
	const h = xs[k + 1]! - xs[k]!;
	const t = (x - xs[k]!) / h;
	return (
		ys[k]! * (1 + 2 * t) * (1 - t) ** 2 +
		h * lean(k) * t * (1 - t) ** 2 +
		ys[k + 1]! * t * t * (3 - 2 * t) +
		h * lean(k + 1) * t * t * (t - 1)
	);
}

export function contourer(model: Model) {
	/** Back to here the face is moved, by height on the standing body: behind it are the neck and the skull. */
	const back = (y: number) => through([1490, 1535, 1580], [68, 32, 4], y);
	/** How much of each corner belongs to the face; the ears go with it, but it is not measured by them. */
	const face = new Float32Array(model.head);
	const ear = new Uint8Array(model.head);
	/** How much of each corner goes sideways with the eye beside it. */
	const round = new Float32Array(model.head);
	for (let v = 0; v < model.head; v++) {
		if (model.gaze[v * 3 + 2]) {
			round[v] = 1;
			continue;
		}
		const [x, y, z] = [0, 1, 2].map((k) => model.at[v * 3 + k]! * 1000) as [
			number,
			number,
			number,
		];
		round[v] = smooth((58 - Math.abs(y - 1606)) / 34) * smooth((z - 50) / 30);
		if (y > 1625 || y < 1440) continue;
		face[v] = smooth((z - back(y) + 28) / 28);
		if (y > 1535 && z < 56 && Math.abs(x) > 60) ear[v] = 1;
	}
	/** How much of each corner goes up with the edge of the jaw, and how much more what lies behind that does. */
	const rim = new Float32Array(model.head);
	const under = new Float32Array(model.head);
	const front = new Float32Array(model.head);
	const [edge, behind]: [number[], number[]] = [[], []];
	for (let v = 0; v < model.head; v++) {
		const [x, y, z] = [0, 1, 2].map((k) => model.at[v * 3 + k]! * 1000) as [
			number,
			number,
			number,
		];
		const ax = Math.abs(x);
		if (y > 1530 || y < 1425 || z < 40 || model.gaze[v * 3 + 2]) continue;
		const over = y - jawEdge(ax);
		const throat = smooth((y - 1430) / 42) * smooth((z - 40) / 20);
		rim[v] = throat * (1 - smooth(over / 30));
		const back = jawFront(ax) - z;
		under[v] =
			throat *
			smooth(back / 42) *
			(1 - 0.7 * smooth((ax - 8) / 40)) *
			(1 - smooth((over - 2) / 8));
		// How near to the edge it lies: the throat has no part in what is bent there.
		front[v] = rim[v]! * (1 - smooth(back / 40));
		if (Math.abs(over) < 2.5 && back < 8) edge.push(v);
		if (ax < 5 && over < 0 && Math.abs(back - 42) < 4) behind.push(v);
	}
	const marks = model.marks as Record<string, number>;
	const bands = 24;
	/** Brings the head to how it is drawn; `slim` of its width is taken off afterwards. */
	return (at: Float32Array, p: Person, slim: number): Drawing => {
		const { wide, long } = curves[p.kinds.contour] ?? curves.oval!;
		const man = Math.max(0, p.sex);
		const woman = Math.max(0, -p.sex);
		// The throat of the very heavy is full, and would fold if it went all the way in with the chin.
		const stout = 0.12 * smooth(((p.body.weight ?? 0) - 2.2) / 0.8);
		const big = Math.min(1.3, Math.max(-0.35, (p.body.weight ?? 0) / 1.8));
		const old = clamp((p.age - 45) / 30);
		const height = (name: string) => at[marks[name]! * 3 + 1]!;
		const eyes = (height("iris_l") + height("iris_r")) / 2;
		/** The widest corner of the face at each height, 0 at the eyes and 1 at the chin. */
		const widths = (low: number) => {
			const out = new Float32Array(bands + 1);
			for (let v = 0; v < model.head; v++) {
				if (face[v]! < 0.7 || ear[v]) continue;
				const t = (eyes - at[v * 3 + 1]!) / (eyes - low);
				if (t < -0.05 || t > 1.04) continue;
				const b = Math.round(clamp(t) * bands);
				out[b] = Math.max(out[b]!, Math.abs(at[v * 3]!));
			}
			for (let b = 1; b <= bands; b++) if (!out[b]) out[b] = out[b - 1]!;
			for (let pass = 0; pass < 2; pass++)
				for (let b = 1; b < bands; b++)
					out[b] = (out[b - 1]! + 2 * out[b]! + out[b + 1]!) / 4;
			return out;
		};
		const drawn = drawnBy(p);
		const chin = height("chin");
		const half = Math.max(...widths(chin).subarray(0, 4));

		// First the heights: the nose, the mouth and the chin go to where they are drawn.
		const own = {
			nose: height("subnasale"),
			mouth: height("lip2"),
			long: eyes - chin,
		};
		const kept = 0.3 + 0.5 * p.likeness;
		const down =
			half *
				(1.41 + 0.07 * man - 0.08 * woman + 0.05 * old - 0.03 * big) *
				long *
				(1 - kept) +
			own.long * 0.9 * kept;
		const curve = wide.map(
			(n, i) =>
				n +
				// Who has a broad jaw anyway gets little more of it.
				manly[i]! * man * (1 - 0.7 * smooth((wide[5]! - 0.585) / 0.09)) +
				womanly[i]! * woman +
				heavy[i]! * big +
				aged[i]! * old +
				full[i]! * (1 - 0.7 * p.likeness),
		);
		/** What everything is counted in: half the width that the face will have at the eyes. */
		const unit = half * curve[0]! * (1 - slim);
		const pupil = (name: string) => Math.abs(at[marks[name]! * 3]!);
		const eyeAt = (pupil("iris_l") + pupil("iris_r")) / 2;
		const share = (now: number) => (eyes - now) / own.long;
		const wish = wished(p, {
			eyeAt: (eyeAt * (1 - slim)) / unit,
			nose: share(own.nose),
			mouth: share(own.mouth),
			chinAt: down / unit,
			jawHalf: through(steps, curve, 0.54) / curve[0]!,
		});
		const sizes = agreed(wish, weightOf(p));
		// As little drawn as it is asked to be, it stays where it was.
		const between = (now: number, wanted: number) =>
			now + (wanted - now) * drawn;
		sizes.eyeAt = between((eyeAt * (1 - slim)) / unit, sizes.eyeAt);
		sizes.noseAt = between((eyes - own.nose) / unit, sizes.noseAt);
		sizes.mouthAt = between((eyes - own.mouth) / unit, sizes.mouthAt);
		sizes.chinAt = between(own.long / unit, sizes.chinAt);
		const heights = [
			[eyes + 0.02, eyes + 0.02],
			// The lids keep what they are.
			[eyes - 0.017, eyes - 0.017],
			[own.nose, eyes - sizes.noseAt * unit],
			[own.mouth, eyes - sizes.mouthAt * unit],
			[chin, eyes - sizes.chinAt * unit],
		] as const;
		const chinMoved = heights[4][1] - chin;
		const to = (of: readonly (readonly [number, number])[]) => {
			const up = [...of].reverse();
			const [from, wanted] = [up.map(([a]) => a), up.map(([, b]) => b)];
			return (y: number) => through(from, wanted, y) - y;
		};
		// The cheeks do not go with the nose.
		const [middle, cheeks] = [to(heights), to(heights.toSpliced(2, 1))];
		for (let v = 0; v < model.head; v++) {
			if (!face[v]) continue;
			const y = at[v * 3 + 1]!;
			if (y >= eyes + 0.02) continue;
			const beside = smooth((Math.abs(at[v * 3]!) - 16) / 18);
			const moved =
				y > chin
					? middle(y) + (cheeks(y) - middle(y)) * beside
					: chinMoved * (1 - smooth((chin - y) / 0.045));
			at[v * 3 + 1] = y + moved * face[v]!;
		}

		// The eyes, each with the skin round it; the middle of the face and its edge stay.
		const aside = (sizes.eyeAt * unit) / (1 - slim) - eyeAt;
		const ball = 0.017;
		const places = [0, eyeAt - ball, eyeAt + ball, half * 1.04];
		for (let v = 0; v < model.head; v++) {
			const x = Math.abs(at[v * 3]!);
			if (!round[v] || x > places[3]!) continue;
			const much = model.gaze[v * 3 + 2]
				? 1
				: through(places, [0, 1, 1, 0], x) * round[v]!;
			at[v * 3]! += Math.sign(at[v * 3]!) * aside * much;
		}

		// Then the outline.
		const low = height("chin");
		// The widest corners move others past them: a second time brings those in as well.
		for (let pass = 0; pass < 2; pass++) {
			const now = widths(low);
			const much =
				drawn *
				(p.kinds.contour === "own" ? 0.85 : 1) *
				(1 - 0.55 * p.likeness);
			for (let v = 0; v < model.head; v++) {
				const front = face[v]!;
				const t = (eyes - at[v * 3 + 1]!) / (eyes - low);
				if (!front || t < -0.14 || t > 1.35) continue;
				const c = clamp(t) * bands;
				const [a, b] = [Math.floor(c), Math.ceil(c)];
				const is = now[a]! + (now[b]! - now[a]!) * (c - a);
				const by = Math.min(
					1.35,
					Math.max(
						0.5 + stout * under[v]!,
						(through(steps, curve, clamp(t)) * half) / is,
					),
				);
				// The mouth and the nose stay as they are; an ear goes as far as the cheek beside it.
				const x = Math.abs(at[v * 3]!);
				// Of the throat all goes, or what is brought in at the side would pass what stays.
				const outer = smooth(
					(x / is - 0.38 * (1 - under[v]!)) / (0.5 + 0.42 * under[v]!),
				);
				// It fades out under the chin, and over the eyes on the way to the brow.
				const fading =
					(1 - smooth((t - 1.05) / 0.3)) * smooth((t + 0.14) / 0.14);
				at[v * 3]! +=
					Math.sign(at[v * 3]!) *
					Math.min(x, is) *
					(by - 1) *
					much *
					front *
					outer *
					fading;
			}
		}
		// The chin's own edge is level between its corners: it is bent up to where the outline has them. What
		// lies behind it rises to the throat, so that from before it is the edge that is seen, and its line.
		const wideAt = (x: number) => {
			let t = 1;
			while (t > 0.6 && through(steps, curve, t) * half < x) t -= 0.005;
			return low + (eyes - low) * (1 - t);
		};
		const beside = Array.from({ length: 8 }, (_, i) => i * 0.005);
		const bent = beside.map((x) => {
			let [sum, many] = [0, 0];
			for (const v of edge) {
				const near = Math.max(
					0,
					1 - Math.abs(Math.abs(at[v * 3]!) - x) / 0.005,
				);
				sum += near * at[v * 3 + 1]!;
				many += near;
			}
			return many ? Math.max(0, wideAt(1.14 * x) - sum / many) : 0;
		});
		// Between them it is no straight line but a shallow bow.
		const flat = 1.05 * half * through(steps, curve, 0.96);
		const bow = Math.min(0.003, 0.18 * flat);
		const bowed = (x: number) => bow * Math.max(0, 1 - (x / flat) ** 2);
		const mean = (of: number[], k: number) =>
			of.reduce((sum, v) => sum + at[v * 3 + k]!, 0) / of.length;
		const tip = edge.filter((v) => Math.abs(model.at[v * 3]!) < 0.005);
		const deep =
			Math.max(0, mean(tip, 1) - mean(behind, 1)) +
			0.14 * Math.max(0, mean(tip, 2) - mean(behind, 2));
		for (let v = 0; v < model.head; v++) {
			if (!rim[v]) continue;
			at[v * 3 + 1]! +=
				drawn *
				(through(beside, bent, Math.abs(at[v * 3]!)) * rim[v]! -
					bowed(Math.abs(at[v * 3]!)) * front[v]! +
					deep * under[v]!);
		}
		return {
			half: unit,
			sizes,
			middle: [(at[marks.iris_l! * 3]! + at[marks.iris_r! * 3]!) / 2, eyes],
		};
	};
}
