/** Faces of a shell: whoever puts one down says which way it looks, and it goes round as it has to for that. */
import { growing } from "../rooms/pieces";
import { triangulated } from "../triangles";
import { cross, dot, sub, type V } from "../vector";

/** A place on a strip that runs along the vehicle: so far along, and so far up it. */
export type On = readonly [z: number, up: number];
export type Corner = { at: V; look: V; lies: V };

/** Triangles that all look the way that their corners say. */
export function facing() {
	const out = growing();
	const put = (corners: readonly Corner[], index: readonly number[]) => {
		const own = corners.map(({ at, look, lies }) => out.corner(at, look, lies));
		for (let i = 0; i < index.length; i += 3) {
			const [a, b, c] = [index[i]!, index[i + 1]!, index[i + 2]!];
			const [p, q, r] = [corners[a]!, corners[b]!, corners[c]!];
			const way = cross(sub(q.at, p.at), sub(r.at, p.at));
			if (Math.hypot(...way) < 1e-10) continue;
			const right = dot(way, p.look) + dot(way, q.look) + dot(way, r.look) > 0;
			out.index.push(own[a]!, own[right ? b : c]!, own[right ? c : b]!);
		}
	};
	return {
		put,
		/** Four corners, going round either way. */
		four: (corners: readonly [Corner, Corner, Corner, Corner]) =>
			put(corners, [0, 1, 2, 0, 2, 3]),
		/** A flat face out of its outline and the holes in it, each place of it as `as` says. */
		pierced(rings: readonly (readonly On[])[], as: (on: On) => Corner) {
			put(
				rings.flat().map((on) => as(on)),
				triangulated(rings.map((ring) => ring.flatMap((on) => on))),
			);
		},
		/** From one closed line of places to another that has as many. */
		between(a: readonly Corner[], b: readonly Corner[]) {
			const n = a.length;
			put(
				[...a, ...b],
				Array.from({ length: n }, (_, i) => {
					const k = (i + 1) % n;
					return [i, k, n + k, i, n + k, n + i];
				}).flat(),
			);
		},
		mesh: out.mesh,
	};
}

/** Pieces that each corner of a hole is round by. */
const ROUND = 4;
/** The outline of a hole with round corners, `more` metres outside of it. */
export function holed(
	[z, up]: On,
	wide: number,
	high: number,
	round: number,
	more = 0,
): { on: On; out: On }[] {
	const [w, h] = [wide / 2 + more, high / 2 + more];
	const r = Math.max(0.002, Math.min(round + more, w, h));
	return (
		[
			[1, 1],
			[-1, 1],
			[-1, -1],
			[1, -1],
		] as const
	).flatMap(([a, b], quarter) =>
		Array.from({ length: ROUND + 1 }, (_, i) => {
			const turn = (quarter + i / ROUND) * (Math.PI / 2);
			const out: On = [Math.cos(turn), Math.sin(turn)];
			return {
				on: [z + a * (w - r) + r * out[0], up + b * (h - r) + r * out[1]],
				out,
			};
		}),
	);
}
