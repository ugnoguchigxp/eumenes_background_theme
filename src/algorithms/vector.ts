/** Points and directions as three numbers: what the parts work shapes out with. */
export type V = readonly [number, number, number];

export const add = (a: V, b: V, k = 1): V => [
	a[0] + b[0] * k,
	a[1] + b[1] * k,
	a[2] + b[2] * k,
];
export const sub = (a: V, b: V): V => add(a, b, -1);
export const scale = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const length = (a: V) => Math.hypot(a[0], a[1], a[2]);
export const unit = (a: V): V => scale(a, 1 / (length(a) || 1));
export const cross = (a: V, b: V): V => [
	a[1] * b[2] - a[2] * b[1],
	a[2] * b[0] - a[0] * b[2],
	a[0] * b[1] - a[1] * b[0],
];
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (x: number, low = 0, high = 1) =>
	Math.min(high, Math.max(low, x));

/** From 0 at 0 to 1 at 1, gently at both ends. */
export function gently(x: number) {
	const t = Math.min(1, Math.max(0, x));
	return t * t * (3 - 2 * t);
}
/** From 0 at `a` to 1 at `b`, gently at both ends. */
export const smooth = (a: number, b: number, x: number) =>
	gently((x - a) / (b - a));

/** Two directions square to `d` and to each other. */
export function across(d: V): [V, V] {
	const a = unit(cross(d, Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
	return [a, cross(d, a)];
}

/** The direction `angle` away from `d`, turned `turn` round it from `a` towards `b`. */
export function leaning(d: V, a: V, b: V, angle: number, turn: number): V {
	const side = add(scale(a, Math.cos(turn)), b, Math.sin(turn));
	return unit(add(scale(d, Math.cos(angle)), side, Math.sin(angle)));
}

/** A direction at random, every one as likely. */
export function anyway(random: () => number): V {
	const y = random() * 2 - 1;
	const turn = random() * Math.PI * 2;
	const flat = Math.sqrt(1 - y * y);
	return [Math.cos(turn) * flat, y, Math.sin(turn) * flat];
}

/** A direction, or a place from the origin, turned about a line through the origin by the right hand (Rodrigues). */
export function about(line: V, angle: number, a: V): V {
	const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
	const along = scale(line, dot(line, a) * (1 - cos));
	return add(add(scale(a, cos), cross(line, a), sin), along);
}

/** The axes of something stood along `up` and turned `yaw` about it. */
export function axesOf(up: V, yaw: number): [V, V, V] {
	const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
	// The way it faces, laid down square to `up`.
	const ahead: V = [s, 0, c];
	const z = unit(add(ahead, up, -dot(ahead, up)));
	const x: V = [
		up[1] * z[2] - up[2] * z[1],
		up[2] * z[0] - up[0] * z[2],
		up[0] * z[1] - up[1] * z[0],
	];
	return [x, up, z];
}
