/**
 * A person's body as clothes see it: which skin belongs to what, where the heights of the middling
 * body are on this one, and how far the body reaches round any axis.
 */
import type { Model } from "./model";
import type { Rig } from "./rig";

export type V3 = [number, number, number];
export interface Shape {
	at: Float32Array;
	joints: Float32Array;
}
const layer = 0.02;
/** Points of the body and of what already lies on it, kept by height so that a level is found at once. */
export class Points {
	private readonly layers: number[][] = [];
	add(x: number, y: number, z: number) {
		const k = Math.max(0, Math.floor(y / layer));
		let own = this.layers[k];
		if (!own) {
			own = [];
			this.layers[k] = own;
		}
		own.push(x, y, z);
	}
	/** The lists, x y z after one another, that hold every point from `low` to `high`. */
	between(low: number, high: number) {
		const out: number[][] = [];
		const end = Math.min(this.layers.length - 1, Math.floor(high / layer));
		for (let k = Math.max(0, Math.floor(low / layer)); k <= end; k++) {
			const own = this.layers[k];
			if (own) out.push(own);
		}
		return out;
	}
}
export interface Cloud {
	torso: Points;
	armL: Points;
	armR: Points;
}

export const add = (a: V3, b: V3, much = 1): V3 => [
	a[0] + b[0] * much,
	a[1] + b[1] * much,
	a[2] + b[2] * much,
];
export const sub = (a: V3, b: V3): V3 => add(a, b, -1);
export const mix = (a: V3, b: V3, t: number): V3 => add(a, sub(b, a), t);
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [
	a[1] * b[2] - a[2] * b[1],
	a[2] * b[0] - a[0] * b[2],
	a[0] * b[1] - a[1] * b[0],
];
export const unit = (a: V3): V3 => {
	const long = Math.hypot(...a) || 1;
	return [a[0] / long, a[1] / long, a[2] / long];
};
export const clamp = (x: number, low = 0, high = 1) =>
	Math.min(high, Math.max(low, x));
/** The value at `x` of a line through the points, flat beyond its ends. */
export function along(knots: readonly [number, number][], x: number) {
	let i = 0;
	while (i < knots.length - 2 && x > knots[i + 1]![0]) i++;
	const [a, b] = [knots[i]!, knots[i + 1]!];
	return a[1] + (b[1] - a[1]) * clamp((x - a[0]) / (b[0] - a[0] || 1));
}

/** How high a high collar hides the middling neck, before and behind. */
export const bareNeck = { ahead: 1.466, behind: 1.498 };

export type Anatomy = ReturnType<typeof anatomy>;
export function anatomy(model: Model, rig: Rig) {
	const n = model.corners;
	const skin = [...new Set(model.parts.skin)];
	const own = (names: RegExp) =>
		new Set(rig.names.flatMap((name, j) => (names.test(name) ? [j] : [])));
	const sets = [
		own(/^left_(arm($|_)|elbow|hand|forearm)/),
		own(/^right_(arm($|_)|elbow|hand|forearm)/),
		own(/^(head|left_eye|right_eye)$/),
	];
	const [left, right, head] = sets.map((set) => {
		const out = new Float32Array(n);
		for (let v = 0; v < n; v++)
			for (let k = 0; k < 4; k++)
				if (set.has(rig.of[v * 4 + k]!)) out[v]! += rig.hold[v * 4 + k]! / 255;
		return out;
	}) as [Float32Array, Float32Array, Float32Array];
	const welded = skin.filter(
		(v) => model.same[v] === v && head[v]! < 0.5 && model.at[v * 3 + 1]! < 1.54,
	);
	const groups = {
		torso: welded.filter((v) => left[v]! < 0.5 && right[v]! < 0.5),
		armL: welded.filter((v) => left[v]! >= 0.5),
		armR: welded.filter((v) => right[v]! >= 0.5),
	};
	const near = (to: V3) => {
		let best = 0;
		let far = 9;
		for (const v of groups.torso) {
			const d = Math.hypot(
				model.at[v * 3]! - to[0],
				model.at[v * 3 + 1]! - to[1],
				model.at[v * 3 + 2]! - to[2],
			);
			if (d < far) [best, far] = [v, d];
		}
		return best;
	};
	const marks = {
		crotch: near([0, 0.772, 0.03]),
		armpit: near([0.165, 1.27, 0]),
		shoulder: near([0.17, 1.443, -0.015]),
		neck: near([0.062, 1.466, 0.01]),
		throat: near([0, bareNeck.ahead, 0.06]),
		nape: near([0, bareNeck.behind, -0.06]),
	};
	const joint = (joints: Float32Array, name: string): V3 => {
		const j = rig.names.indexOf(name) * 3;
		return [joints[j]!, joints[j + 1]!, joints[j + 2]!];
	};
	const restJoints = model.bones.at;
	const arm = (v: number) => (left[v]! >= 0.5 ? 1 : right[v]! >= 0.5 ? -1 : 0);
	return { model, rig, groups, marks, joint, skin, restJoints, arm };
}

export type Fit = ReturnType<typeof fitted>;
/** One person for the tailor: heights and widths against the middling body, and the cloud. */
export function fitted(body: Anatomy, shape: Shape) {
	const { model, marks, groups, joint } = body;
	const corner = (at: Float32Array, v: number): V3 => [
		at[v * 3]!,
		at[v * 3 + 1]!,
		at[v * 3 + 2]!,
	];
	const heights = (at: Float32Array, joints: Float32Array) => [
		0,
		joint(joints, "left_foot")[1],
		joint(joints, "left_knee")[1],
		corner(at, marks.crotch)[1],
		joint(joints, "hips")[1],
		joint(joints, "spine_2")[1],
		joint(joints, "spine_3")[1],
		corner(at, marks.armpit)[1],
		corner(at, marks.shoulder)[1],
	];
	const rest = heights(model.at, body.restJoints);
	const here = heights(shape.at, shape.joints);
	const knots: [number, number][] = rest.map((y, i) => [y, here[i]!]);
	const top = rest.length - 1;
	// Beside the neck a body keeps its height where its shoulders slope.
	const neck = [model.at, shape.at].map((at) => corner(at, marks.neck)[1]) as [
		number,
		number,
	];
	const necked: [number, number][] = [...knots.slice(0, top), neck];
	const shoulder = here[top]! - rest[top]!;
	const wide = (v: number) =>
		Math.abs(shape.at[v * 3]!) / Math.abs(model.at[v * 3]!);
	const points = (list: number[]) => {
		const out = new Points();
		const { at } = shape;
		for (const v of list) out.add(at[v * 3]!, at[v * 3 + 1]!, at[v * 3 + 2]!);
		return out;
	};
	const cloud: Cloud = {
		torso: points(groups.torso),
		armL: points(groups.armL),
		armR: points(groups.armR),
	};
	return {
		body,
		cloud,
		/** Where a height of the middling body is on this one. */
		y: (restY: number) =>
			restY > rest[top]!
				? restY + here[top]! - rest[top]!
				: along(knots, restY),
		/** The same for the neckline. */
		collar: (restY: number) =>
			restY > neck[0] ? restY + neck[1] - neck[0] : along(necked, restY),
		/** How much further the shoulders lie below the neck than on the middling body. */
		slope: neck[1] - neck[0] - shoulder,
		/** How much broader than the middling one, at the chest and at the neck. */
		broad: wide(marks.armpit),
		neck: wide(marks.neck),
		/** How high the neck is hidden by a high collar, before and behind. */
		hides: [corner(shape.at, marks.throat)[1], corner(shape.at, marks.nape)[1]],
		joint: (name: string) => joint(shape.joints, name),
	};
}

/** The convex outline of flat points (pairs), anticlockwise, as pairs. */
export function hull(points: [number, number][]) {
	if (points.length < 3) return points;
	points.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
	const turn = (o: number[], a: number[], b: number[]) =>
		(a[0]! - o[0]!) * (b[1]! - o[1]!) - (a[1]! - o[1]!) * (b[0]! - o[0]!);
	const chain = (list: Iterable<[number, number]>) => {
		const out: [number, number][] = [];
		for (const p of list) {
			while (out.length > 1 && turn(out.at(-2)!, out.at(-1)!, p) <= 0)
				out.pop();
			out.push(p);
		}
		out.pop();
		return out;
	};
	return [...chain(points), ...chain(points.toReversed())];
}

/** Of many flat points only the furthest each way round their middle can lie on the outline. */
function outermost(points: [number, number][]) {
	const ways = 64;
	if (points.length <= ways) return points;
	let cx = 0;
	let cy = 0;
	for (const [x, y] of points) {
		cx += x / points.length;
		cy += y / points.length;
	}
	const best = Array.from<[number, number] | undefined>({ length: ways });
	const far = new Float64Array(ways);
	for (const p of points) {
		const [dx, dy] = [p[0] - cx, p[1] - cy];
		// A number that grows as the angle does, without working one out.
		const t = dy / (Math.abs(dx) + Math.abs(dy) || 1);
		const turn = dx < 0 ? 2 - t : dy < 0 ? 4 + t : t;
		const k = Math.min(ways - 1, Math.floor((turn / 4) * ways));
		const d = dx * dx + dy * dy;
		if (d >= far[k]!) {
			far[k] = d;
			best[k] = p;
		}
	}
	return best.filter((p) => p !== undefined);
}

/**
 * The outline of what of a cloud lies within `half` of a plane through `o` across `axis`, seen
 * along it: `u` and `w` are the two ways in the plane.
 */
export function section(
	cloud: Points,
	o: V3,
	axis: V3,
	u: V3,
	w: V3,
	half: number,
	keep?: (x: number) => boolean,
) {
	const out: [number, number][] = [];
	// How far up and down a slab this much tilted can go, near its axis.
	const tall =
		half * Math.abs(axis[1]) + 0.35 * Math.sqrt(Math.max(0, 1 - axis[1] ** 2));
	for (const list of cloud.between(o[1] - tall, o[1] + tall))
		for (let i = 0; i < list.length; i += 3) {
			const x = list[i]! - o[0];
			const y = list[i + 1]! - o[1];
			const z = list[i + 2]! - o[2];
			if (Math.abs(x * axis[0] + y * axis[1] + z * axis[2]) > half) continue;
			if (keep && !keep(list[i]!)) continue;
			out.push([
				x * u[0] + y * u[1] + z * u[2],
				x * w[0] + y * w[1] + z * w[2],
			]);
		}
	return hull(outermost(out));
}

/** How far the outline reaches from the middle in a direction. */
export function reach(poly: [number, number][], du: number, dw: number) {
	let far = -1;
	for (let i = 0; i < poly.length; i++) {
		const a = poly[i]!;
		const b = poly[(i + 1) % poly.length]!;
		const [ex, ey] = [b[0] - a[0], b[1] - a[1]];
		const det = ex * dw - ey * du;
		if (Math.abs(det) < 1e-12) continue;
		const s = (du * a[1] - dw * a[0]) / det;
		if (s < -1e-6 || s > 1 + 1e-6) continue;
		const t = (ex * a[1] - ey * a[0]) / det;
		far = Math.max(far, t);
	}
	if (far >= 0) return far;
	for (const p of poly) far = Math.max(far, p[0] * du + p[1] * dw);
	return Math.max(far, 0.01);
}

/** Half the breadth of the front of a pair of overalls: cut in from the waist up to the straps. */
export const bibHalf = (y: number) =>
	along(
		[
			[1.05, 0.156],
			[1.09, 0.15],
			[1.13, 0.138],
			[1.18, 0.12],
			[1.28, 0.108],
		],
		y,
	);
