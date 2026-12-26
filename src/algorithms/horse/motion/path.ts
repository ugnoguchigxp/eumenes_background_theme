/**
 * The way that a horse goes from one place to another: the shortest on which it sets off as it stands, comes to stand as
 * it is to, and turns no more tightly than it can. (It is an arc, then straight on, then an arc: L. E. Dubins, 1957.)
 */
import type { Way } from "./gait";

/** A place on the ground, and which way it looks there: radians from +z on to +x. */
export type Post = { x: number; z: number; yaw: number };
/** `turn`: 1 to its left (on to +x), -1 to its right, 0 straight on; `long` in metres. */
type Piece = { turn: 1 | 0 | -1; long: number };
export type Path = {
	from: Post;
	radius: number;
	pieces: readonly Piece[];
	total: number;
};

const whole = 2 * Math.PI;
const round = (angle: number) => {
	const it = angle % whole;
	const on = it < 0 ? it + whole : it;
	return on > whole - 1e-9 ? 0 : on;
};
/** The middle of the round that it goes on if it turns so from there. */
const middle = ({ x, z, yaw }: Post, turn: 1 | -1, r: number) =>
	[x + turn * r * Math.cos(yaw), z - turn * r * Math.sin(yaw)] as const;

/** Metres that a horse as high as that needs from the middle of a turn to its own. */
export const turnsIn = (high: number) => 0.85 * high;

/** Every way of that kind, the shortest first. */
export function pathsOf(from: Post, to: Post, radius: number): Path[] {
	if (!(radius > 0)) throw new RangeError("a way has to turn in some room");
	const all: Path[] = [];
	for (const a of [1, -1] as const)
		for (const b of [1, -1] as const) {
			const [ax, az] = middle(from, a, radius);
			const [bx, bz] = middle(to, b, radius);
			const far = Math.hypot(bx - ax, bz - az);
			// (From one round to the other: beside both, or across between them.)
			const across = a === b ? 0 : (2 * radius) / (far || 1e-9);
			if (across > 1) continue;
			const lean = Math.asin(across);
			const heading =
				a === b && far < 1e-6
					? from.yaw
					: Math.atan2(bx - ax, bz - az) + a * lean;
			const straight = Math.sqrt(
				Math.max(0, far * far - (a === b ? 0 : 4 * radius * radius)),
			);
			const first = round(a * (heading - from.yaw)) * radius;
			const last = round(b * (to.yaw - heading)) * radius;
			all.push({
				from,
				radius,
				total: first + straight + last,
				pieces: [
					{ turn: a, long: first },
					{ turn: 0, long: straight },
					{ turn: b, long: last },
				],
			});
		}
	return all.toSorted((a, b) => a.total - b.total);
}
export const pathOf = (from: Post, to: Post, radius: number): Path =>
	pathsOf(from, to, radius)[0]!;

/** Where it is on such a way after so many metres of it; before its beginning and after its end it goes straight on. */
export const wayOn =
	({ from, radius, pieces }: Path): Way =>
	(gone) => {
		let { x, z, yaw } = from;
		if (gone <= 0)
			return { x: x + gone * Math.sin(yaw), z: z + gone * Math.cos(yaw), yaw };
		let left = gone;
		for (const [i, { turn, long }] of pieces.entries()) {
			const last = i === pieces.length - 1;
			const on = Math.min(left, long);
			if (turn) {
				const [mx, mz] = middle({ x, z, yaw }, turn, radius);
				yaw += (turn * on) / radius;
				x = mx - turn * radius * Math.cos(yaw);
				z = mz + turn * radius * Math.sin(yaw);
			} else {
				x += on * Math.sin(yaw);
				z += on * Math.cos(yaw);
			}
			left -= on;
			if (last && left > 0) {
				x += left * Math.sin(yaw);
				z += left * Math.cos(yaw);
			}
			if (left <= 0) break;
		}
		return { x, z, yaw };
	};
