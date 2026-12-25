/** Hair as solids: locks that taper to a point, and the mass under them as one lofted shell. */
import { SHADE } from "./hair-art";
import {
	add,
	cross,
	dot,
	type P,
	type Skull,
	smooth,
	sub,
	unit,
} from "./hair-head";
import { alike, type Art, facing, type Piece } from "./piece";

/** How far round the outward direction of a place is taken from: the skull's middle, or the neck. */
export function outward(skull: Skull, p: P): P {
	const t = smooth(-0.1, -0.02, p[1] - skull.c[1]);
	return unit([p[0] - skull.c[0], (p[1] - skull.c[1]) * t, p[2] - skull.c[2]]);
}
/** A path on which nothing grows is all at one place. */
const bare = (path: P[]) =>
	path.every((p) => Math.hypot(...sub(p, path[0]!)) < 0.004);
/** Where a place lies in the hair's picture, down: from the top of the head, then by its fall. */
export function fallen(skull: Skull, p: P) {
	const low = skull.c[1] - 0.04;
	if (p[1] < low) return Math.min(0.99, 0.31 + (low - p[1]) * 0.9);
	const d = unit(sub(p, skull.c));
	return Math.acos(d[1]) / (2 * Math.PI);
}

interface Lock {
	/** Its widest and thickest, in metres. */
	wide: number;
	thick: number;
	/** How wide it is at the root, of its widest. */
	root?: number;
	/** The higher, the longer it stays wide before its point. */
	full?: number;
	/** The drawn line along its upper part; toward the point it is always whole. */
	line?: number;
	/** Its strip of the picture. */
	strip?: number;
	/** With a corner to either side only, for where there are very many. */
	slim?: boolean;
	/** Swelling and thinning at every other ring by so much, as a twist or a small braid does. */
	knots?: number;
}
export interface Ring {
	wide: number;
	thick: number;
	line: number;
}

export function solids(skull: Skull) {
	const at: number[] = [];
	const normal: number[] = [];
	const uv: number[] = [];
	const line: number[] = [];
	const index: number[] = [];

	/** Takes a shape of rings of corners, `round` in each, leaning half to a ball's normals. */
	function take(points: P[], round: number, uvs: number[], lines: number[]) {
		const faces: number[] = [];
		for (let j = 0; j + 1 < points.length / round; j++)
			for (let k = 0; k < round; k++) {
				const a = j * round + k;
				const b = j * round + ((k + 1) % round);
				faces.push(a, a + round, b, b, a + round, b + round);
			}
		plain(points, faces, uvs, lines, 0.55);
	}

	/** A lock along a path from its root to its point, flat toward the head. */
	function lock(path: P[], how: Lock) {
		if (bare(path)) return;
		const {
			wide,
			thick,
			root = 0.7,
			full = 2,
			strip = 0,
			slim,
			knots = 0,
		} = how;
		const last = path.length - 1;
		const { big } = skull;
		const rings = path.map((_, j) => {
			const t = j / last;
			const swell = root + (1 - root) * smooth(0, 0.3, t);
			const point = Math.max(0, 1 - t ** full) * (1 + (j % 2 ? knots : -knots));
			const base = how.line ?? 0.45;
			return {
				wide: Math.max(0.0003, wide * big * swell * point),
				// Flat at the root, so that no hole is looked into.
				thick: Math.max(
					0.0003,
					thick * big * smooth(0, 0.2, t) * Math.sqrt(point),
				),
				line: Math.min(1, t * 6) * (base + (1 - base) * smooth(0.45, 0.8, t)),
			};
		});
		band(path, rings, strip, slim, !knots);
	}

	/**
	 * A band with a lens for a section, as wide, thick and heavily lined as each ring says. Its picture
	 * runs `along` it, from root to point, or else hangs from the top of the head.
	 */
	function band(
		path: P[],
		rings: Ring[],
		strip: number,
		slim = false,
		along_ = false,
	) {
		const points: P[] = [];
		const uvs: number[] = [];
		const lines: number[] = [];
		const across = slim ? [-1, 0, 1, 0] : [-1, -0.55, 0, 0.55, 1, 0];
		const u = 0.005 + (strip % 4) * 0.06;
		path.forEach((p, j) => {
			const along = unit(
				sub(path[Math.min(j + 1, path.length - 1)]!, path[Math.max(j - 1, 0)]!),
			);
			const out = outward(skull, p);
			const side = unit(cross(out, along));
			const over = unit(cross(along, side));
			const ring = rings[j]!;
			across.forEach((s, k) => {
				const x = (s * ring.wide) / 2;
				const rise =
					k === across.length - 1
						? -ring.thick * 0.55
						: ring.thick * 0.55 * (1 - s * s) - (x * x) / 0.19;
				points.push(add(add(p, side, x), over, rise));
				uvs.push(
					u + (s + 1) * 0.028,
					along_ ? 0.01 + (0.98 * j) / (path.length - 1) : fallen(skull, p),
				);
				lines.push(ring.line);
			});
		});
		take(points, across.length, uvs, lines);
	}

	/**
	 * One shell through strands of equal length lying side by side all round the head, each from the
	 * top to its end. Its lower edge turns under, `inset` toward the head; of hair that hangs free the
	 * inside is made as well (`lined`), and hair that stands far off is closed back to the skin
	 * (`closed`), so that nobody looks into it. `flat` leaves it unlined in the picture; as `shade` it
	 * is what one sees between the locks over it.
	 */
	function mass(
		strands: P[][],
		inset: number,
		bend = 0.6,
		flat: boolean | "shade" = false,
		lined: boolean | "closed" = false,
	) {
		const many = strands.length;
		const long = strands[0]!.length;
		const closed = lined === "closed";
		const under = (
			lined && !closed ? [1, 2, 4, 7, 11, 16, 21] : [1, 2, 4, 7]
		).filter((k) => k <= long - 1);
		const columns = [...strands, strands[0]!].map((strand) => [
			...strand,
			...under.map((k, i) => {
				const p = strand[long - k]!;
				if (closed && !bare(strand)) {
					const skin = skull.at(unit(sub(p, skull.c)), 0);
					const t = (i + 1) / under.length;
					return add(p, sub(skin, p), 1 - (1 - t) ** 1.6);
				}
				return add(p, outward(skull, p), -inset * (lined ? 1 + 0.16 * k : 1));
			}),
		]);
		const tall = long + under.length;
		const points: P[] = [];
		const uvs: number[] = [];
		const lines: number[] = [];
		for (let j = 0; j < tall; j++)
			columns.forEach((column, i) => {
				const p = column[j]!;
				points.push(p);
				uvs.push(
					flat === "shade" ? SHADE : flat ? 0.253 : 0.265 + (0.73 * i) / many,
					fallen(skull, p),
				);
				lines.push(j < long ? 1 : 0);
			});
		const wide = many + 1;
		// The grid is not wound round: its last column is the first again, for the picture's sake.
		const faces: number[] = [];
		for (let j = 0; j + 1 < tall; j++)
			for (let i = 0; i < many; i++) {
				// Nothing is stretched over to where nothing grows.
				if (bare(columns[i]!) || bare(columns[i + 1]!)) continue;
				const a = j * wide + i;
				faces.push(a, a + wide, a + 1, a + 1, a + wide, a + wide + 1);
			}
		const own = new Float32Array(points.length * 3);
		points.forEach((p, v) => own.set(p, v * 3));
		plain(points, faces, uvs, lines, bend, alike(own));
	}

	/**
	 * Any shape of triangles, wound so that they face out. Its normals lean `bend` of the way to
	 * those of a ball, so that the light falls on the mass and not on each lock.
	 */
	function plain(
		wished: P[],
		faces: number[],
		uvs: number[],
		lines: number[],
		bend = 0,
		same?: Uint32Array,
	) {
		const points = skull.kept ? wished.map(skull.kept) : wished;
		const own = new Float32Array(points.length * 3);
		points.forEach((p, v) => own.set(p, v * 3));
		const made = facing(own, faces, same);
		// What a hat hides has corners, but no triangles: only the others are kept.
		const from = new Map<number, number>();
		for (const v of faces) from.set(v, 0);
		points.forEach((p, v) => {
			if (!from.has(v)) return;
			from.set(v, at.length / 3);
			let n: P = [made[v * 3]!, made[v * 3 + 1]!, made[v * 3 + 2]!];
			if (bend) {
				const ball = outward(skull, p);
				n = unit(add(n, sub(ball, n), bend * smooth(-0.3, 0.5, dot(n, ball))));
			}
			// Where a hat has pressed the hair flat its triangles have no way they face.
			if (dot(n, n) < 0.5) n = outward(skull, p);
			at.push(...p);
			normal.push(...n);
			uv.push(uvs[v * 2]!, uvs[v * 2 + 1]!);
			line.push(lines[v]!);
		});
		for (const v of faces) index.push(from.get(v)!);
	}

	/** All that was taken, as one thing on the person. */
	function piece(name: string, art: Art): Piece[] {
		const count = at.length / 3;
		if (!count) return [];
		const of = new Uint8Array(count * 4);
		const hold = new Uint8Array(count * 4);
		for (let v = 0; v < count; v++) {
			const held = skull.held(at[v * 3 + 1]!);
			let sum = 0;
			held.forEach(([bone, much], k) => {
				of[v * 4 + k] = bone;
				hold[v * 4 + k] = Math.round(much * 255);
				sum += hold[v * 4 + k]!;
			});
			hold[v * 4]! += 255 - sum;
		}
		return [
			{
				name,
				at: Float32Array.from(at),
				normal: Float32Array.from(normal),
				uv: Float32Array.from(uv),
				index: Uint32Array.from(index),
				line: Float32Array.from(line),
				of,
				hold,
				art,
			},
		];
	}
	return { lock, band, mass, plain, piece };
}
export type Solids = ReturnType<typeof solids>;
