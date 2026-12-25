/** What the stones of a vault are gathered in. */
import type { Mesh } from "../mesh";
import { cross, dot, length, sub, type V } from "../vector";

/** What a corner belongs to, as `extra.part` has it. */
export const Part = { web: 0, diagonal: 1, arch: 2, boss: 3 } as const;

export type Shape = {
	at: V[];
	normal: V[];
	uv: (readonly [number, number])[];
	part: number[];
	index: number[];
};
export const shape = (): Shape => ({
	at: [],
	normal: [],
	uv: [],
	part: [],
	index: [],
});

/** Adds one corner; answers its number. */
export function corner(
	out: Shape,
	at: V,
	normal: V,
	uv: readonly [number, number],
	part: number,
) {
	out.normal.push(normal);
	out.uv.push(uv);
	out.part.push(part);
	return out.at.push(at) - 1;
}
/** Adds a triangle that is seen from where its corners' normals point; none that is but a line. */
export function triangle(out: Shape, a: number, b: number, c: number) {
	const [p, q, r] = [out.at[a]!, out.at[b]!, out.at[c]!];
	const face = cross(sub(q, p), sub(r, p));
	if (length(face) < 1e-12) return;
	const toward = [a, b, c].reduce((s, i) => s + dot(out.normal[i]!, face), 0);
	if (toward > 0) out.index.push(a, b, c);
	else out.index.push(a, c, b);
}
/** Fills in between rows of corners, one after another. */
export function between(out: Shape, rows: readonly (readonly number[])[]) {
	for (let i = 0; i + 1 < rows.length; i++)
		for (let k = 0; k + 1 < rows[i]!.length; k++) {
			const [a, b] = [rows[i]![k]!, rows[i]![k + 1]!];
			const [c, d] = [rows[i + 1]![k]!, rows[i + 1]![k + 1]!];
			triangle(out, a, b, d);
			triangle(out, a, d, c);
		}
}

export const meshOf = (out: Shape): Mesh => ({
	position: Float32Array.from(out.at.flat()),
	normal: Float32Array.from(out.normal.flat()),
	index: Uint32Array.from(out.index),
	uv: Float32Array.from(out.uv.flat()),
	extra: { part: { size: 1, data: Float32Array.from(out.part) } },
});
