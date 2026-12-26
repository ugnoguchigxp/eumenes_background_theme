/** Details in the local frame of the muzzle. Width, depth, and jaw
 * clearance come from the finished (morphed) skin, in metres. */
import type { MadeAnimal } from "./animal";
import { facing, type Piece } from "./piece";
import { BONE_INDEX } from "./rig";

type Point = [number, number, number];

function surfaceOf(a: MadeAnimal) {
	const tris: number[] = [];
	for (let i = 0; i < a.skin.length; i += 3) {
		const v = a.skin[i]!;
		if (a.anat[v * 5 + 3] === 1 && a.anat[v * 5]! > 0.83)
			tris.push(3 * v, 3 * a.skin[i + 1]!, 3 * a.skin[i + 2]!);
	}
	// Horizontal ray from inside the muzzle. Interpolate the horizontal
	// slice of each candidate triangle, keeping the nearest outward hit.
	return (z: number, y: number, angle: number): Point => {
		const dx = Math.sin(angle),
			dz = Math.cos(angle),
			v = a.at;
		let t = Infinity;
		for (let i = 0; i < tris.length; i += 3) {
			const p = tris[i]!,
				q = tris[i + 1]!,
				r = tris[i + 2]!;
			const py = v[p + 1]! - y,
				qy = v[q + 1]! - y,
				ry = v[r + 1]! - y;
			if (Math.min(py, qy, ry) > 0 || Math.max(py, qy, ry) < 0) continue;
			const px = v[p]! * dz - (v[p + 2]! - z) * dx;
			const qx = v[q]! * dz - (v[q + 2]! - z) * dx;
			const rx = v[r]! * dz - (v[r + 2]! - z) * dx;
			const u = qx * ry - qy * rx,
				w = rx * py - ry * px,
				k = px * qy - py * qx;
			const det = u + w + k;
			if (det === 0 || u / det < 0 || w / det < 0 || k / det < 0) continue;
			const hit =
				(dx * (u * v[p]! + w * v[q]! + k * v[r]!) +
					dz * (u * v[p + 2]! + w * v[q + 2]! + k * v[r + 2]!)) /
					det -
				z * dz;
			if (hit > 0) t = Math.min(t, hit);
		}
		if (!Number.isFinite(t)) t = 0;
		return [dx * t, y, z + dz * t];
	};
}

function detail(name: string, top: string, bottom = top) {
	const positions: number[] = [],
		indices: number[] = [],
		uv: number[] = [];
	const of: number[] = [],
		hold: number[] = [];
	const vertex = ([x, y, z]: Point, t: number) => {
		positions.push(x, y, z);
		uv.push(0.5, t);
		of.push(BONE_INDEX.head, 0, 0, 0);
		hold.push(255, 0, 0, 0);
	};
	function oval(
		c: Point,
		w: number,
		h: number,
		d: number,
		taper = 0,
		segments = 12,
	) {
		const base = positions.length / 3,
			n = 6;
		for (let i = 0; i <= n; i++) {
			const y = Math.cos((i * Math.PI) / n),
				r = Math.sin((i * Math.PI) / n);
			for (let j = 0; j < segments; j++) {
				const th = (j * 2 * Math.PI) / segments;
				vertex(
					[
						c[0] + w * r * Math.sin(th) * (1 + taper * y),
						c[1] + y * h,
						c[2] + d * r * Math.cos(th),
					],
					i / n,
				);
				if (i === n) continue;
				const p = base + i * segments + j,
					q = base + i * segments + ((j + 1) % segments);
				if (i > 0) indices.push(p, q, p + segments);
				if (i < n - 1) indices.push(q, q + segments, p + segments);
			}
		}
	}
	function stroke(points: Point[], radius: number) {
		const base = positions.length / 3;
		for (let i = 0; i < points.length; i++) {
			const [x, y, z] = points[i]!;
			const t = i / (points.length - 1);
			const r = radius * (1 - t * t * 0.86);
			const before = points[Math.max(0, i - 1)]!,
				after = points[Math.min(points.length - 1, i + 1)]!;
			const dx = after[0] - before[0],
				dy = after[1] - before[1],
				dz = after[2] - before[2];
			const length = Math.hypot(dx, dy, dz) || 1;
			const span = Math.hypot(dx, dz);
			const sx = span ? dz / span : 1,
				sz = span ? -dx / span : 0;
			for (let j = 0; j < 5; j++) {
				const ca = r * Math.cos(j * Math.PI * 0.4),
					sa = (r * Math.sin(j * Math.PI * 0.4)) / length;
				vertex(
					[
						x + sx * ca + dy * sz * sa,
						y + (dz * sx - dx * sz) * sa,
						z + sz * ca - dy * sx * sa,
					],
					t,
				);
				if (!i) continue;
				const p = base + 5 * i + j,
					q = base + 5 * i + ((j + 1) % 5);
				indices.push(p - 5, q - 5, p, q - 5, q, p);
			}
		}
	}
	function finish(): Piece {
		const at = new Float32Array(positions),
			index = new Uint32Array(indices);
		return {
			name,
			at,
			index,
			normal: facing(at, index),
			uv: new Float32Array(uv),
			of: new Uint8Array(of),
			hold: new Uint8Array(hold),
			gradient: [top, bottom],
			outlineScale: 0,
			shadowless: true,
			thin: true,
			art: {
				key: name + top + bottom,
				width: 4,
				height: 32,
				draw(ctx) {
					const g = ctx.createLinearGradient(0, 0, 0, 32);
					g.addColorStop(0, bottom);
					g.addColorStop(1, top);
					ctx.fillStyle = g;
					ctx.fillRect(0, 0, 4, 32);
				},
			},
		};
	}
	return { oval, stroke, finish };
}

export function muzzleDetails(a: MadeAnimal): Piece[] {
	const s = a.settled;
	const cat = s.species === "cat";
	const nose = detail("nose", s.look.noseColour, cat ? "#815c55" : "#292321");
	const ink = detail("muzzle", "#372723", "#4b3730");
	const h = a.shoulderHeight;
	const y = a.rest.tail[BONE_INDEX.head * 3 + 1]!;
	const z = a.rest.tail[BONE_INDEX.head * 3 + 2]!;
	let w = 0,
		depth = 0,
		length = 0;
	for (let i = 0; i < a.at.length / 3; i++) {
		const station = a.anat[5 * i]!;
		if (a.anat[5 * i + 3] !== 1) continue;
		if (station > 0.975) w = Math.max(w, Math.abs(a.at[i * 3]!));
		if (station > 0.962) depth = Math.max(depth, y - a.at[i * 3 + 1]!);
		if (station > 0.946) length = Math.max(length, z - a.at[i * 3 + 2]!);
	}
	const ray = surfaceOf(a);
	const nw = w * (cat ? 0.34 : 0.565),
		nh = Math.min(nw * 0.72, depth * 0.49);
	const ny = y + 0.16 * nh,
		nz = z - (cat ? 0.001 : 0.006) * h;
	nose.oval([0, ny, nz], nw, nh, nw * 0.66, 0.36, 20);
	const corner = depth * (cat ? 0.39 : 0.37);
	const origin = z - Math.min(length * 0.63, w * 1.08);
	const line = ray(origin, y - corner, 0);
	const pen = Math.min(w * 0.051, depth * 0.068);
	ink.stroke(
		[
			[0, ny - nh * 0.5, nz + nw * 0.43],
			[0, y - corner * 0.79, line[2] + 0.004 * h],
			[0, line[1], line[2] + 0.004 * h],
		],
		pen * 0.78,
	);
	for (const sign of [-1, 1]) {
		ink.oval(
			[sign * nw * 0.52, ny, nz + nw * 0.52],
			nw * 0.208,
			nh * 0.175,
			nw * 0.081,
			0,
			8,
		);
		const arc: Point[] = [];
		for (let i = 0; i <= 16; i++) {
			const t = i / 16;
			const angle = sign * t * (cat ? 1.49 : 1.81);
			const height =
				y -
				corner -
				depth *
					(cat ? 0.69 : 1) *
					(0.17 * Math.sin(Math.PI * t) + 0.08 * t - 0.34 * t ** 4);
			const p = ray(origin, height, angle);
			arc.push([
				p[0] + pen * 0.53 * Math.sin(angle),
				height,
				p[2] + pen * 0.53 * Math.cos(angle),
			]);
		}
		ink.stroke(arc, pen);
	}
	const pieces = [nose.finish(), ink.finish()];
	if (s.coat.whiskers > 0.4) {
		const hairs = detail("vibrissae", "#786052", "#d8cdb7");
		for (const sign of [-1, 1])
			for (let i = 0; i < 4; i++) {
				const [x0, y0, z0] = ray(
					origin,
					y - depth * (0.06 + i * 0.115),
					sign * (0.57 + 0.114 * i),
				);
				const pts: Point[] = [];
				for (let j = 0; j <= 6; j++) {
					const t = j / 6;
					const l = s.coat.whiskers * h * (0.224 + 0.013 * i);
					pts.push([
						x0 + sign * l * t,
						y0 + l * ((0.17 - 0.092 * i) * t - 0.24 * t * t),
						z0 + l * (0.11 * t - 0.41 * t * t),
					]);
				}
				hairs.stroke(pts, h * 0.00145);
			}
		pieces.push(hairs.finish());
	}
	return pieces;
}
