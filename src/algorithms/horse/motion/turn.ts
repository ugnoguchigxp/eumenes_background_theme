/** Turns in space, as four numbers. */
import { cross, scale, type V } from "../../vector";

export type Turn = readonly [x: number, y: number, z: number, w: number];
export const NONE: Turn = [0, 0, 0, 1];
export const round = (axis: V, angle: number): Turn => {
	const s = Math.sin(angle / 2);
	return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)];
};
/** `b` first, and `a` on top of it. */
export const after = (a: Turn, b: Turn): Turn => [
	a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
	a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
	a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
	a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
export const undone = (a: Turn): Turn => [-a[0], -a[1], -a[2], a[3]];
export function turned(a: Turn, v: V): V {
	const u: V = [a[0], a[1], a[2]];
	const t = scale(cross(u, v), 2);
	const c = cross(u, t);
	return [
		v[0] + a[3] * t[0] + c[0],
		v[1] + a[3] * t[1] + c[1],
		v[2] + a[3] * t[2] + c[2],
	];
}
/** What looks ahead looks down by so much, to its left, and leans over to its right. */
export const pitched = (angle: number) => round([1, 0, 0], angle);
export const yawed = (angle: number) => round([0, 1, 0], angle);
export const rolled = (angle: number) => round([0, 0, 1], angle);
