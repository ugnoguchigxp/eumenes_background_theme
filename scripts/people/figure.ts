/** The body shaped by hand, beyond what people's own differences give. */
import type { Model } from "./model";

type Three = [number, number, number];
/** Dials of the body that no measure gives. */
export const bodyShapings = [
	"headSize",
	"neckLong",
	"shoulderDrop",
	"forearm",
	"handSize",
	"footSize",
	"waistIn",
	"seat",
	"muscle",
	"weight",
] as const;

type By = (name: (typeof bodyShapings)[number]) => number;

const smooth = (t: number) => {
	const c = Math.min(1, Math.max(0, t));
	return c * c * (3 - 2 * c);
};

/** `facing`: which way each corner's skin faces on the middling person. */
export function figure(model: Model, facing: Float32Array) {
	const n = model.corners;
	const bone = (name: string) => model.bones.names.indexOf(name);
	const holders = (...names: string[]) => {
		const own = new Set(names.map(bone));
		return Float32Array.from({ length: n }, (_, v) => {
			let w = 0;
			for (let k = 0; k < 4; k++)
				if (own.has(model.bones.of[v * 4 + k]!))
					w += model.bones.hold[v * 4 + k]! / 255;
			return w;
		});
	};
	const below = (name: string) => {
		const top = bone(name);
		return model.bones.names.filter((_, i) => {
			for (let k = i; k >= 0; k = model.bones.parents[k]!)
				if (k === top) return true;
			return false;
		});
	};
	const onHead = holders("head", "left_eye", "right_eye");
	const onNeck = holders("neck");
	const sides = (["left", "right"] as const).map((side) => ({
		side,
		g: side === "left" ? 1 : -1,
		hand: holders(...below(`${side}_hand`)),
		foot: holders(`${side}_foot`, `${side}_toe_base`),
		forearm: holders(`${side}_elbow`),
		arm: holders(...below(`${side}_arm`)),
		upper: holders(`${side}_arm`),
		thigh: holders(`${side}_leg`),
		shin: holders(`${side}_knee`),
	}));
	const joint = (joints: Float32Array, name: string) =>
		[0, 1, 2].map((k) => joints[bone(name) * 3 + k]!) as Three;
	const next = model.at;
	const bump = (v: number, x: number, y: number, z: number, r: number) => {
		const d = Math.hypot(
			Math.abs(next[v * 3]!) - x,
			next[v * 3 + 1]! - y,
			next[v * 3 + 2]! - z,
		);
		return d < r ? (1 - (d / r) ** 2) ** 2 : 0;
	};
	/** The neck, the head, the hands, the feet and the forearms: their bones go along. */
	const limbs = (at: Float32Array, joints: Float32Array, by: By) => {
		const swell = (
			held: Float32Array,
			c: [number, number, number],
			much: number,
		) => {
			for (let v = 0; v < n; v++)
				if (held[v])
					for (let k = 0; k < 3; k++)
						at[v * 3 + k]! += (at[v * 3 + k]! - c[k]!) * much * held[v]!;
		};
		const grown = (
			names: string[],
			c: [number, number, number],
			much: number,
		) => {
			for (const name of names)
				for (let k = 0; k < 3; k++)
					joints[bone(name) * 3 + k]! +=
						(joints[bone(name) * 3 + k]! - c[k]!) * much;
		};
		if (by("neckLong")) {
			const up = by("neckLong") * 0.022;
			const low = joint(joints, "neck")[1];
			const high = joint(joints, "head")[1];
			for (let v = 0; v < n; v++) {
				const t = Math.min(
					1,
					Math.max(0, (at[v * 3 + 1]! - low) / (high - low)),
				);
				at[v * 3 + 1]! += up * (onHead[v]! + onNeck[v]! * t);
			}
			for (const name of ["head", "left_eye", "right_eye"])
				joints[bone(name) * 3 + 1]! += up;
		}
		if (by("headSize")) {
			const much = Math.exp(by("headSize") * 0.09) - 1;
			swell(onHead, joint(joints, "head"), much);
			grown(["left_eye", "right_eye"], joint(joints, "head"), much);
		}
		for (const own of sides) {
			if (by("handSize")) {
				const much = Math.exp(by("handSize") * 0.12) - 1;
				const c = joint(joints, `${own.side}_hand`);
				swell(own.hand, c, much);
				grown(below(`${own.side}_hand`), c, much);
			}
			if (by("footSize")) {
				const much = Math.exp(by("footSize") * 0.1) - 1;
				const c = joint(joints, `${own.side}_foot`);
				const under: Three = [c[0], 0, c[2]];
				swell(own.foot, under, much);
				grown([`${own.side}_foot`, `${own.side}_toe_base`], under, much);
			}
			/** A limb thicker by a part, most in its middle, or `from` its upper end on. */
			const thicker = (
				held: Float32Array,
				[top, end]: [string, string],
				much: number,
				from = 0.1,
			) => {
				if (!much) return;
				const a = joint(joints, `${own.side}_${top}`);
				const b = joint(joints, `${own.side}_${end}`);
				const way = b.map((q, k) => q - a[k]!);
				const long = Math.hypot(...way);
				for (let v = 0; v < n; v++) {
					const w = held[v]!;
					if (!w) continue;
					const off = [0, 1, 2].map((k) => at[v * 3 + k]! - a[k]!);
					const t = off.reduce((s, q, k) => s + q * way[k]!, 0) / long ** 2;
					const here =
						much *
						w *
						Math.sin(Math.PI * Math.min(1, Math.max(0, t * (1 - from) + from)));
					for (let k = 0; k < 3; k++)
						at[v * 3 + k]! += (off[k]! - way[k]! * t) * here;
				}
			};
			const strong = Math.max(0, by("muscle"));
			const heavy = Math.max(0, by("weight"));
			thicker(
				own.forearm,
				["elbow", "hand"],
				0.16 * (by("forearm") + 0.8 * by("muscle")) + 0.085 * heavy,
			);
			thicker(own.upper, ["arm", "elbow"], 0.19 * strong + 0.055 * heavy, 0.25);
			thicker(own.thigh, ["leg", "knee"], 0.1 * strong + 0.065 * heavy, 0.3);
			thicker(own.shin, ["knee", "foot"], 0.13 * strong + 0.07 * heavy);
		}
	};
	const flesh = (at: Float32Array, by: By) => {
		const muscle = by("muscle");
		const waist = by("waistIn");
		const seat = by("seat");
		if (muscle || waist || seat)
			for (let v = 0; v < n; v++) {
				if (muscle) {
					const chest = bump(v, 0.085, 1.29, 0.1, 0.11) * 0.016;
					const shoulder = bump(v, 0.2, 1.38, 0, 0.09) * 0.014;
					const upper = bump(v, 0.27, 1.28, 0.02, 0.08) * 0.009;
					const back = bump(v, 0.13, 1.24, -0.06, 0.13) * 0.013;
					const neck = bump(v, 0.05, 1.42, -0.02, 0.07) * 0.012;
					const leg = bump(v, 0.12, 0.7, 0.05, 0.16) * 0.012;
					const calf = bump(v, 0.15, 0.33, -0.05, 0.1) * 0.011;
					// Muscles swell the way their skin faces, the inside of an arm inward.
					const much =
						muscle * (chest + shoulder + upper + back + neck + leg + calf);
					if (much)
						for (let k = 0; k < 3; k++)
							at[v * 3 + k]! += much * facing[v * 3 + k]!;
				}
				if (waist) {
					const t = 1 - ((next[v * 3 + 1]! - 1.1) / 0.13) ** 2;
					if (t > 0 && Math.abs(next[v * 3]!) < 0.19)
						at[v * 3]! *= 1 - 0.11 * waist * t * t;
				}
				if (seat)
					at[v * 3 + 2]! -= seat * 0.026 * bump(v, 0.08, 0.87, -0.1, 0.14);
			}
	};
	/** Shoulders that slope, or stand square. */
	const slope = (at: Float32Array, joints: Float32Array, shoulders: number) => {
		if (shoulders) {
			// From the neck outward, and less and less down the ribs.
			const drop = shoulders * 0.02;
			const arms = sides.map(({ arm }) => arm);
			for (let v = 0; v < n; v++) {
				const out = smooth((Math.abs(next[v * 3]!) - 0.045) / 0.135);
				const up = smooth((next[v * 3 + 1]! - 0.98) / 0.36);
				const own = Math.max(arms[0]![v]!, arms[1]![v]!, out * up);
				at[v * 3 + 1]! -= drop * own * (1 - onHead[v]!);
			}
			for (const { side } of sides)
				for (const name of below(`${side}_arm`))
					joints[bone(name) * 3 + 1]! -= drop;
		}
	};
	/** The strong are broad in the shoulders, the heavy all the way down the trunk; the arms move out. */
	const broad = (
		at: Float32Array,
		joints: Float32Array,
		strong: number,
		heavy: number,
	) => {
		if (strong <= 0 && heavy <= 0) return;
		const arms = sides.map(({ arm }) => arm);
		const wider = (x: number, y: number) =>
			Math.min(x, 0.18) *
			(0.095 * strong * smooth((y - 1.12) / 0.2) +
				0.105 *
					heavy *
					smooth((y - 0.72) / 0.2) *
					(1 - 0.55 * smooth((y - 1.15) / 0.25)));
		const armY = model.bones.at[bone("left_arm") * 3 + 1]!;
		const out = wider(0.18, armY);
		for (let v = 0; v < n; v++) {
			const x = next[v * 3]!;
			const arm = Math.max(arms[0]![v]!, arms[1]![v]!);
			const y = next[v * 3 + 1]!;
			// Not the neck.
			const own = wider(
				Math.max(0, Math.abs(x) - 0.03 * smooth((y - 1.3) / 0.1)),
				y,
			);
			at[v * 3]! += Math.sign(x) * (own + (out - own) * arm) * (1 - onHead[v]!);
			// A belly goes ahead as well.
			if (heavy > 0 && !arm)
				at[v * 3 + 2]! *=
					1 + 0.03 * heavy * smooth((y - 0.8) / 0.15) * smooth((1.3 - y) / 0.2);
		}
		for (const { side, g } of sides)
			for (const name of below(`${side}_arm`))
				joints[bone(name) * 3]! += g * out;
	};
	return (
		at: Float32Array,
		joints: Float32Array,
		dials: Partial<Record<string, number>>,
	) => {
		const by: By = (name) => dials[name] ?? 0;
		limbs(at, joints, by);
		flesh(at, by);
		const heavyScale = Math.max(
			0.65,
			1 + 0.14 * Math.min(0, dials.height ?? 0),
		);
		broad(at, joints, by("muscle"), by("weight") * heavyScale);
		slope(at, joints, by("shoulderDrop"));
	};
}
