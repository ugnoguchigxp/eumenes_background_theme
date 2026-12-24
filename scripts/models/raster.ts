/** Triangles counted in the squares of a grid, as a graphics card fills them, but where there is none. */
import type { Shape } from "./shape";

/** One edge of a triangle, worked out from the same end whichever triangle it is of: so two that share it agree to the last bit. */
function edgeOf(
	px: number,
	py: number,
	qx: number,
	qy: number,
	inward: number,
) {
	const turned = px > qx || (px === qx && py > qy);
	const sign = (turned ? -1 : 1) * inward;
	const [x, y] = turned ? [qx, qy] : [px, py];
	return {
		x,
		y,
		dx: turned ? px - qx : qx - px,
		dy: turned ? py - qy : qy - py,
		sign,
		/** Whether a middle that lies right on it is within: for one of the two that share it. */
		own: sign > 0,
	};
}

/**
 * Calls `each` with every square whose middle lies within the triangle a b c, and with how much of each
 * corner is in it. A square on the line between two triangles belongs to one of them alone.
 */
function filled(
	[ax, ay]: readonly [number, number],
	[bx, by]: readonly [number, number],
	[cx, cy]: readonly [number, number],
	side: number,
	each: (at: number, a: number, b: number, c: number) => void,
) {
	const twice = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
	if (!twice) return;
	const whole = Math.abs(twice);
	const inward = Math.sign(twice);
	const e = edgeOf(bx, by, cx, cy, inward);
	const f = edgeOf(cx, cy, ax, ay, inward);
	const g = edgeOf(ax, ay, bx, by, inward);
	const from = (p: number, q: number, r: number) =>
		Math.max(0, Math.ceil(Math.min(p, q, r) - 0.5));
	const to = (p: number, q: number, r: number) =>
		Math.min(side - 1, Math.floor(Math.max(p, q, r) - 0.5));
	const [x0, x1, y1] = [from(ax, bx, cx), to(ax, bx, cx), to(ay, by, cy)];
	for (let y = from(ay, by, cy); y <= y1; y++) {
		const [er, fr, gr] = [
			e.dx * (y + 0.5 - e.y),
			f.dx * (y + 0.5 - f.y),
			g.dx * (y + 0.5 - g.y),
		];
		for (let x = x0; x <= x1; x++) {
			const a = (er - e.dy * (x + 0.5 - e.x)) * e.sign;
			if (a < 0 || (a === 0 && !e.own)) continue;
			const b = (fr - f.dy * (x + 0.5 - f.x)) * f.sign;
			if (b < 0 || (b === 0 && !f.own)) continue;
			const c = (gr - g.dy * (x + 0.5 - g.x)) * g.sign;
			if (c < 0 || (c === 0 && !g.own)) continue;
			each(y * side + x, a / whole, b / whole, c / whole);
		}
	}
}

/** How many squares of a picture `side` wide the triangles of `uv` cover, and how many of those more than once. */
export function coverOf(
	{ uv, index }: Pick<Shape, "uv" | "index">,
	side: number,
) {
	const times = new Uint8Array(side * side);
	const at = (i: number) =>
		[uv![i * 2]! * side, uv![i * 2 + 1]! * side] as const;
	for (let t = 0; t < index.length; t += 3)
		filled(
			at(index[t]!),
			at(index[t + 1]!),
			at(index[t + 2]!),
			side,
			(k) => times[k]!++,
		);
	let [covered, twice] = [0, 0];
	for (const n of times) {
		if (n) covered++;
		if (n > 1) twice++;
	}
	return { covered, twice };
}

/**
 * Seen from the six sides: the share of what is to be seen that shows its back. A leaf that is two faces,
 * one to each side, shows its front.
 */
export function backsOf({ position, index }: Shape) {
	const side = 128;
	const low = [Infinity, Infinity, Infinity];
	const high = [-Infinity, -Infinity, -Infinity];
	for (const i of index)
		for (let k = 0; k < 3; k++) {
			low[k] = Math.min(low[k]!, position[i * 3 + k]!);
			high[k] = Math.max(high[k]!, position[i * 3 + k]!);
		}
	const wide = Math.max(...high.map((v, k) => v - low[k]!)) * 1.01;
	const same = wide * 1e-4;
	let [backs, all] = [0, 0];
	for (let axis = 0; axis < 3; axis++)
		for (const way of [1, -1]) {
			const depth = new Float32Array(side * side).fill(-Infinity);
			const back = new Uint8Array(side * side);
			const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
			const at = (i: number) =>
				[
					((position[i * 3 + u]! - low[u]!) / wide) * side,
					((position[i * 3 + v]! - low[v]!) / wide) * side,
				] as const;
			for (let t = 0; t < index.length; t += 3) {
				const [i, j, k] = [index[t]!, index[t + 1]!, index[t + 2]!];
				const [a, b, c] = [at(i), at(j), at(k)];
				const facing =
					((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) * way;
				const near = (n: number) => position[n * 3 + axis]! * way;
				const [p, q, r] = [near(i), near(j), near(k)];
				filled(a, b, c, side, (n, x, y, z) => {
					const own = p * x + q * y + r * z;
					const front = facing > 0;
					if (own > depth[n]! + (front ? -same : same)) {
						depth[n] = Math.max(own, depth[n]!);
						back[n] = front ? 0 : 1;
					}
				});
			}
			for (let n = 0; n < depth.length; n++) {
				if (depth[n] === -Infinity) continue;
				all++;
				backs += back[n]!;
			}
		}
	return all ? backs / all : 0;
}
