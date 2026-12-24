import { cross, dot, length, sub, unit, type V } from "../vector";
import { stuffs, type Stuff, type Works } from "../works/shape";

/**
 * A bent face for ./pagoda.ts: `at(s, t)` tells its places for `s` and `t` from 0 to 1, `parts` how many pieces it is
 * put together of either way. It is seen from where `facing` points to; `grain`: metres along its grain and across it.
 */
export function sheet(
	out: Works,
	at: (s: number, t: number) => V,
	parts: readonly [number, number],
	facing: V,
	of: { stuff: Stuff; shade?: number; seed?: number },
	grain: (s: number, t: number) => readonly [number, number],
) {
	const [many, rows] = parts;
	const first = out.position.length / 3;
	const e = 1e-3;
	const middle = cross(
		sub(at(0.5 + e, 0.5), at(0.5 - e, 0.5)),
		sub(at(0.5, 0.5 + e), at(0.5, 0.5 - e)),
	);
	const side = dot(middle, facing) < 0 ? -1 : 1;
	for (let j = 0; j <= rows; j++)
		for (let i = 0; i <= many; i++) {
			const [s, t] = [i / many, j / rows];
			const [s0, s1] = [Math.max(0, s - e), Math.min(1, s + e)];
			const [t0, t1] = [Math.max(0, t - e), Math.min(1, t + e)];
			let n = cross(sub(at(s1, t), at(s0, t)), sub(at(s, t1), at(s, t0)));
			// (Where it runs to a point it is as in its middle.)
			if (length(n) < 1e-12) n = middle;
			n = unit(n);
			out.position.push(...at(s, t));
			out.normal.push(n[0] * side, n[1] * side, n[2] * side);
			out.look.push(stuffs.indexOf(of.stuff), of.shade ?? 1, of.seed ?? 0, 1);
			out.grain.push(...grain(s, t));
			if (!i || !j) continue;
			const d = first + j * (many + 1) + i;
			const [a, b, c] = [d - many - 2, d - many - 1, d - 1];
			if (side > 0) out.index.push(a, b, d, a, d, c);
			else out.index.push(a, d, b, a, c, d);
		}
}
