/**
 * Shared mesh/piece types for parametric quadrupeds.
 * Compatible in shape with scripts/people/piece.ts so toon rendering and GLB export
 * follow the same contract.
 */

export interface Held {
	of: Uint8Array;
	hold: Uint8Array;
}

export interface Art {
	key: string;
	width: number;
	height: number;
	draw: (
		on: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
	) => void;
}

export interface Piece extends Held {
	name: string;
	at: Float32Array;
	normal: Float32Array;
	uv: Float32Array;
	index: Uint32Array;
	line?: Float32Array;
	art: Art;
	/** Optional [topHex, bottomHex] gradient for lightweight untextured GLB vertex colors. */
	gradient?: [string, string];
	thin?: boolean;
	shadowless?: boolean;
	/** Optional multiplier for outline shell width (default 1; 0 disables outline). */
	outlineScale?: number;
}

/** Vertex normals for indexed triangles; `same` maps duplicate UV-seam vertices to the first corner at that position. */
export function facing(
	at: Float32Array,
	index: ArrayLike<number>,
	same?: ArrayLike<number>,
): Float32Array {
	const out = new Float32Array(at.length);
	for (let i = 0; i < index.length; i += 3) {
		const a = index[i]! * 3;
		const b = index[i + 1]! * 3;
		const c = index[i + 2]! * 3;
		const ex = at[b]! - at[a]!;
		const ey = at[b + 1]! - at[a + 1]!;
		const ez = at[b + 2]! - at[a + 2]!;
		const fx = at[c]! - at[a]!;
		const fy = at[c + 1]! - at[a + 1]!;
		const fz = at[c + 2]! - at[a + 2]!;
		const nx = ey * fz - ez * fy;
		const ny = ez * fx - ex * fz;
		const nz = ex * fy - ey * fx;
		for (const v of [a, b, c]) {
			const to = same ? same[v / 3]! * 3 : v;
			out[to]! += nx;
			out[to + 1]! += ny;
			out[to + 2]! += nz;
		}
	}
	for (let v = 0; v < at.length / 3; v++) {
		const from = (same ? same[v]! : v) * 3;
		if (from === v * 3) {
			const l = Math.hypot(out[from]!, out[from + 1]!, out[from + 2]!) || 1;
			out[from]! /= l;
			out[from + 1]! /= l;
			out[from + 2]! /= l;
		} else {
			out[v * 3] = out[from]!;
			out[v * 3 + 1] = out[from + 1]!;
			out[v * 3 + 2] = out[from + 2]!;
		}
	}
	return out;
}

/** First vertex index within 0.01 mm of each vertex, for seam-free smooth normals. */
export function alike(at: Float32Array): Uint32Array {
	const seen = new Map<string, number>();
	const out = new Uint32Array(at.length / 3);
	for (let v = 0; v < out.length; v++) {
		const x = Math.round(at[v * 3]! * 1e5);
		const y = Math.round(at[v * 3 + 1]! * 1e5);
		const z = Math.round(at[v * 3 + 2]! * 1e5);
		const key = `${x},${y},${z}`;
		const first = seen.get(key);
		if (first === undefined) seen.set(key, v);
		out[v] = first ?? v;
	}
	return out;
}
