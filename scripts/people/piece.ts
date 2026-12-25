/** What a dressed person is put together of. */

/** Four bones a corner, and how much each holds, of 255: numbers of the rig's bones (./rig.ts). */
export interface Held {
	of: Uint8Array;
	hold: Uint8Array;
}
/**
 * A thing on a person, where it is while they stand with their arms held out (the shape's own
 * stance). Metres; x grows to the person's left, y up, z forward; the floor under bare feet is 0.
 */
export interface Piece extends Held {
	name: string;
	at: Float32Array;
	/** Of the smooth shape: corners at one place have one normal, or the drawn line breaks there. */
	normal: Float32Array;
	/** Into the picture `art`: 0 to 1, v growing downward as on a canvas. */
	uv: Float32Array;
	index: Uint32Array;
	/** How thick the line round it is drawn at each corner; 1 where nothing is said. */
	line?: Float32Array;
	art: Art;
	/** Seen from behind as well, as single sheets are. */
	thin?: boolean;
	/** Drawn semi-transparently without depth write or outline shell (e.g. clear eyeglass lenses). */
	translucent?: boolean;
	/** It throws no shadow, where that would fall on itself, or on the eyes. */
	shadowless?: boolean;
	/** Of what hangs about the legs: it ends over the knees, and goes with the thighs, as does whatever lies on it. */
	short?: boolean;
}
/** A picture drawn when it is needed: sRGB colours, flat. */
export interface Art {
	/** What it shows, in words: two of the same key are the same picture. */
	key: string;
	width: number;
	height: number;
	draw: (
		on: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
	) => void;
}
/** What the pieces are made for: a person's shape in that stance. */
export interface Figure extends Held {
	at: Float32Array;
	normal: Float32Array;
	/** The rig's joints, bone × 3. */
	joints: Float32Array;
}

/** Normals of a sheet of triangles; `same` names the first corner at the same place. */
export function facing(
	at: Float32Array,
	index: ArrayLike<number>,
	same?: ArrayLike<number>,
) {
	const out = new Float32Array(at.length);
	for (let i = 0; i < index.length; i += 3) {
		const [a, b, c] = [index[i]! * 3, index[i + 1]! * 3, index[i + 2]! * 3];
		const [ex, ey, ez] = [
			at[b]! - at[a]!,
			at[b + 1]! - at[a + 1]!,
			at[b + 2]! - at[a + 2]!,
		];
		const [fx, fy, fz] = [
			at[c]! - at[a]!,
			at[c + 1]! - at[a + 1]!,
			at[c + 2]! - at[a + 2]!,
		];
		const [nx, ny, nz] = [
			ey * fz - ez * fy,
			ez * fx - ex * fz,
			ex * fy - ey * fx,
		];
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
			const long = Math.hypot(out[from]!, out[from + 1]!, out[from + 2]!) || 1;
			for (let k = 0; k < 3; k++) out[from + k]! /= long;
		} else for (let k = 0; k < 3; k++) out[v * 3 + k] = out[from + k]!;
	}
	return out;
}

/** The first corner within a hundredth of a millimetre of each. */
export function alike(at: Float32Array) {
	const seen = new Map<number, number>();
	const out = new Uint32Array(at.length / 3);
	for (let v = 0; v < out.length; v++) {
		// One number for all three: nobody is wider or higher than two and a half metres, or deeper than 1.2.
		const [x, y, z] = [0, 1, 2].map((k) => Math.round(at[v * 3 + k]! * 1e5));
		const key = ((x! + 125000) * 250000 + y! + 10000) * 120000 + z! + 60000;
		const first = seen.get(key);
		if (first === undefined) seen.set(key, v);
		out[v] = first ?? v;
	}
	return out;
}
