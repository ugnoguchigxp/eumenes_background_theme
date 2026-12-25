/** Rounds the outline of a sewn piece: edges that a surface bends over are parted, and lifted onto its curve. */
import { alike, type Piece } from "./piece";

/** How far apart the normals of an edge's ends are at least, as a cosine, and how long it is, in metres. */
const bends = 0.991;
const long = 0.013;
/** Ends that face so differently are a crease, not a curve. */
const crease = 0.2;

/**
 * One pass over the triangles. An edge is parted by its two ends alone, so that both sides of it, and
 * both sides of a seam in the picture, part alike and no gap opens.
 */
export function rounded(piece: Piece): Piece {
	const { at, normal, uv, index, of, hold } = piece;
	const line = piece.line ?? new Float32Array(at.length / 3).fill(1);
	const count = at.length / 3;
	const same = alike(at);
	// Where the two sides of a seam face differently both follow what they do together.
	const face = new Float32Array(at.length);
	for (let v = 0; v < count; v++)
		for (let k = 0; k < 3; k++) face[same[v]! * 3 + k]! += normal[v * 3 + k]!;
	for (let v = 0; v < count; v++) {
		const w = same[v]!;
		if (w !== v) continue;
		const size = Math.hypot(face[v * 3]!, face[v * 3 + 1]!, face[v * 3 + 2]!);
		for (let k = 0; k < 3; k++) face[v * 3 + k]! /= size || 1;
	}

	// No more new corners than there are edges.
	const room = count + index.length;
	const more = {
		at: new Float32Array(room * 3),
		normal: new Float32Array(room * 3),
		uv: new Float32Array(room * 2),
		line: new Float32Array(room),
		of: new Uint8Array(room * 4),
		hold: new Uint8Array(room * 4),
	};
	more.at.set(at);
	more.normal.set(normal);
	more.uv.set(uv);
	more.line.set(line);
	more.of.set(of);
	more.hold.set(hold);
	let many = count;
	const made = new Map<number, number>();
	const share = new Float32Array(256);
	/** The corner in the middle of an edge, or -1 where it stays whole. */
	const middle = (a: number, b: number) => {
		const key = Math.min(a, b) * count + Math.max(a, b);
		const known = made.get(key);
		if (known !== undefined) return known;
		const p = same[a]! * 3;
		const q = same[b]! * 3;
		const dx = at[q]! - at[p]!;
		const dy = at[q + 1]! - at[p + 1]!;
		const dz = at[q + 2]! - at[p + 2]!;
		const turned =
			face[p]! * face[q]! +
			face[p + 1]! * face[q + 1]! +
			face[p + 2]! * face[q + 2]!;
		if (
			turned > bends ||
			turned < crease ||
			dx * dx + dy * dy + dz * dz < long * long
		) {
			made.set(key, -1);
			return -1;
		}
		// Each end's own level, at the middle of the edge: half way up to them lies a circle's arc.
		const up = (dx * face[p]! + dy * face[p + 1]! + dz * face[p + 2]!) / 8;
		const down = (dx * face[q]! + dy * face[q + 1]! + dz * face[q + 2]!) / 8;
		const v = many++;
		let size = 0;
		for (let k = 0; k < 3; k++) {
			more.at[v * 3 + k] =
				(at[p + k]! + at[q + k]!) / 2 - up * face[p + k]! + down * face[q + k]!;
			const n = normal[a * 3 + k]! + normal[b * 3 + k]!;
			more.normal[v * 3 + k] = n;
			size += n * n;
		}
		size = Math.sqrt(size) || 1;
		for (let k = 0; k < 3; k++) more.normal[v * 3 + k]! /= size;
		for (let k = 0; k < 2; k++)
			more.uv[v * 2 + k] = (uv[a * 2 + k]! + uv[b * 2 + k]!) / 2;
		more.line[v] = (line[a]! + line[b]!) / 2;
		// The four bones that hold the two ends the most.
		const bones: number[] = [];
		for (const end of [a, b])
			for (let k = end * 4; k < end * 4 + 4; k++) {
				if (!hold[k]) continue;
				if (!share[of[k]!]) bones.push(of[k]!);
				share[of[k]!]! += hold[k]! / 2;
			}
		if (bones.length > 4) bones.sort((x, y) => share[y]! - share[x]!);
		const four = Math.min(4, bones.length);
		let sum = 0;
		for (let k = 0; k < four; k++) sum += share[bones[k]!]!;
		let left = 255;
		for (let k = four - 1; k >= 0; k--) {
			const part = k ? Math.round((share[bones[k]!]! / sum) * 255) : left;
			left -= part;
			more.of[v * 4 + k] = bones[k]!;
			more.hold[v * 4 + k] = part;
		}
		for (const j of bones) share[j] = 0;
		made.set(key, v);
		return v;
	};

	const faces: number[] = [];
	for (let i = 0; i < index.length; i += 3) {
		const [a, b, c] = [index[i]!, index[i + 1]!, index[i + 2]!];
		const [ab, bc, ca] = [middle(a, b), middle(b, c), middle(c, a)];
		const parted = +(ab >= 0) + +(bc >= 0) + +(ca >= 0);
		if (!parted) faces.push(a, b, c);
		else if (parted === 3)
			faces.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
		else {
			// Turned so that the parted edges come first.
			const [p, q, r, pq, qr] =
				parted === 1
					? ab >= 0
						? [a, b, c, ab, -1]
						: bc >= 0
							? [b, c, a, bc, -1]
							: [c, a, b, ca, -1]
					: ca < 0
						? [a, b, c, ab, bc]
						: ab < 0
							? [b, c, a, bc, ca]
							: [c, a, b, ca, ab];
			if (qr! < 0) faces.push(p!, pq!, r!, pq!, q!, r!);
			else faces.push(pq!, q!, qr!, p!, pq!, qr!, p!, qr!, r!);
		}
	}
	return {
		...piece,
		at: more.at.slice(0, many * 3),
		normal: more.normal.slice(0, many * 3),
		uv: more.uv.slice(0, many * 2),
		line: more.line.slice(0, many),
		of: more.of.slice(0, many * 4),
		hold: more.hold.slice(0, many * 4),
		index: Uint32Array.from(faces),
	};
}
