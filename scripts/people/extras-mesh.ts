/** Small things built corner by corner: lofts, tubes, balls, and cuts through the skin. */
import { Vector3 } from "three";
import type { Art, Piece } from "./piece";
import { alike, facing } from "./piece";

/** Which bones hold a corner, and how much of each. */
export type Bind = [bone: number, weight: number][];
export type Point = [number, number];

export interface Skin {
	bind: (p: Vector3, i: number, k: number) => Bind;
	uv: (i: number, k: number) => Point;
	/** How thick the drawn line is there. */
	line?: number;
}
interface Loft extends Skin {
	/** The last point of each row joins the first. */
	closed?: boolean;
	/** No faces between this point of a row and the next. */
	gap?: number;
	/** Which way a flat sheet looks; a shape with a body is turned outward by itself. */
	toward?: Vector3;
}

export type Builder = ReturnType<typeof builder>;
export function builder() {
	const at: number[] = [];
	const normal: number[] = [];
	const uv: number[] = [];
	const of: number[] = [];
	const hold: number[] = [];
	const line: number[] = [];
	const index: number[] = [];

	/** Rows of points with faces between one row and the next; one smooth shape. */
	function loft(rows: Vector3[][], how: Loft) {
		const wide = rows[0]!.length;
		const own = new Float32Array(rows.length * wide * 3);
		rows.forEach((row, i) => {
			row.forEach((p, k) => p.toArray(own, (i * wide + k) * 3));
		});
		const faces: number[] = [];
		const last = how.closed ? wide : wide - 1;
		for (let i = 0; i + 1 < rows.length; i++)
			for (let k = 0; k < last; k++) {
				if (k === how.gap) continue;
				const [a, b] = [i * wide + k, i * wide + ((k + 1) % wide)];
				const [c, d] = [a + wide, b + wide];
				faces.push(a, b, c, b, d, c);
			}
		if (turnedIn(own, faces, how.toward))
			for (let i = 0; i < faces.length; i += 3)
				[faces[i + 1], faces[i + 2]] = [faces[i + 2]!, faces[i + 1]!];
		const first = at.length / 3;
		at.push(...own);
		normal.push(...facing(own, faces, alike(own)));
		for (const f of faces) index.push(first + f);
		rows.forEach((row, i) => {
			row.forEach((p, k) => {
				uv.push(...how.uv(i, k));
				line.push(how.line ?? 1);
				const held = how.bind(p, i, k).filter(([, w]) => w > 0.002);
				held.sort((a, b) => b[1] - a[1]);
				held.length = Math.min(4, held.length);
				const sum = held.reduce((n, [, w]) => n + w, 0) || 1;
				const whole = held.map(([, w]) => Math.round((w / sum) * 255));
				whole[0]! += 255 - whole.reduce((n, w) => n + w, 0);
				for (let j = 0; j < 4; j++) {
					of.push(held[j]?.[0] ?? 0);
					hold.push(whole[j] ?? 0);
				}
			});
		});
	}

	/** A round rod along a path. */
	function tube(
		path: Vector3[],
		radius: number | ((i: number) => number),
		sides: number,
		how: Skin & { loop?: boolean; open?: boolean },
	) {
		const count = path.length;
		const rows: Vector3[][] = [];
		let across = new Vector3();
		const ends = !how.loop && !how.open;
		for (let i = 0; i < count; i++) {
			const before = path[how.loop ? (i + count - 1) % count : i - 1];
			const after = path[how.loop ? (i + 1) % count : i + 1];
			const way = (after ?? path[i]!)
				.clone()
				.sub(before ?? path[i]!)
				.normalize();
			if (!i)
				across.set(Math.abs(way.y) < 0.9 ? 0 : 1, 0, 0).y =
					Math.abs(way.y) < 0.9 ? 1 : 0;
			across = across.addScaledVector(way, -across.dot(way)).normalize();
			const up = new Vector3().crossVectors(way, across);
			const r = typeof radius === "number" ? radius : radius(i);
			rows.push(
				Array.from({ length: sides }, (_, k) => {
					const a = (k / sides) * Math.PI * 2;
					return path[i]!.clone()
						.addScaledVector(across, Math.cos(a) * r)
						.addScaledVector(up, Math.sin(a) * r);
				}),
			);
		}
		if (how.loop) rows.push(rows[0]!);
		if (ends) {
			rows.unshift(rows[0]!.map(() => path[0]!.clone()));
			rows.push(rows[0]!.map(() => path[count - 1]!.clone()));
		}
		const spot = (i: number) =>
			Math.min(count - 1, Math.max(0, ends ? i - 1 : i % count));
		loft(rows, {
			...how,
			closed: true,
			uv: (i, k) => how.uv(spot(i), k),
			bind: (p, i, k) => how.bind(p, spot(i), k),
		});
	}

	/** A ball, stretched along three directions that stand square to each other. */
	function ball(
		centre: Vector3,
		[a, b, c]: [Vector3, Vector3, Vector3],
		rings: number,
		sides: number,
		how: Skin,
	) {
		const rows = Array.from({ length: rings + 1 }, (_, i) => {
			const down = (i / rings) * Math.PI;
			return Array.from({ length: sides }, (_, k) => {
				const a_ = (k / sides) * Math.PI * 2;
				return centre
					.clone()
					.addScaledVector(a, Math.sin(down) * Math.cos(a_))
					.addScaledVector(b, Math.cos(down))
					.addScaledVector(c, Math.sin(down) * Math.sin(a_));
			});
		});
		loft(rows, { ...how, closed: true });
	}

	function piece(name: string, art: Art): Piece {
		return {
			name,
			at: new Float32Array(at),
			normal: new Float32Array(normal),
			uv: new Float32Array(uv),
			of: new Uint8Array(of),
			hold: new Uint8Array(hold),
			line: new Float32Array(line),
			index: new Uint32Array(index),
			art,
		};
	}
	return { loft, tube, ball, piece, empty: () => !index.length };
}

/** Whether faces look into the shape they make, or away from where they should. */
function turnedIn(at: Float32Array, faces: number[], toward?: Vector3) {
	const middle = [0, 0, 0];
	const n = at.length / 3;
	for (let v = 0; v < n; v++)
		for (let k = 0; k < 3; k++) middle[k]! += at[v * 3 + k]! / n;
	let sum = 0;
	const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
	const centre = new Vector3().fromArray(middle);
	for (let i = 0; i < faces.length; i += 3) {
		a.fromArray(at, faces[i]! * 3);
		b.fromArray(at, faces[i + 1]! * 3).sub(a);
		c.fromArray(at, faces[i + 2]! * 3).sub(a);
		sum += b.cross(c).dot(toward ?? a.sub(centre));
	}
	return sum < 0;
}

/** Where a plane, at `value` of one coordinate, cuts triangles: points in the other two. */
export function cut(
	local: Float32Array,
	faces: ArrayLike<number>,
	axis: 0 | 1 | 2,
	value: number,
) {
	const [p, q] = axis === 0 ? [1, 2] : axis === 1 ? [0, 2] : [0, 1];
	const out: Point[] = [];
	for (let i = 0; i < faces.length; i += 3)
		for (let e = 0; e < 3; e++) {
			const a = faces[i + e]! * 3;
			const b = faces[i + ((e + 1) % 3)]! * 3;
			const from = local[a + axis]! - value;
			const to = local[b + axis]! - value;
			if (from > 0 === to > 0) continue;
			const t = from / (from - to);
			out.push([
				local[a + p]! + (local[b + p]! - local[a + p]!) * t,
				local[a + q]! + (local[b + q]! - local[a + q]!) * t,
			]);
		}
	return out;
}

const turns = (o: Point, a: Point, b: Point) =>
	(a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
/** The part of a hull from the leftmost point to the rightmost that keeps below them all. */
export function under(points: Point[]) {
	const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
	const out: Point[] = [];
	for (const p of sorted) {
		while (out.length > 1 && turns(out.at(-2)!, out.at(-1)!, p) <= 0) out.pop();
		out.push(p);
	}
	return out;
}
/** The convex outline of points, anticlockwise. */
export function hull(points: Point[]) {
	const low = under(points);
	const flip = ([x, y]: Point): Point => [-x, -y];
	const high = under(points.map(flip)).map(flip);
	return [...low.slice(0, -1), ...high.slice(0, -1)];
}
/** How far from a point inside an outline its edge lies, in a direction. */
export function reach(edge: Point[], [cx, cy]: Point, [dx, dy]: Point) {
	let far = 0;
	for (let i = 0; i < edge.length; i++) {
		const [ax, ay] = edge[i]!;
		const [bx, by] = edge[(i + 1) % edge.length]!;
		const [ex, ey] = [bx - ax, by - ay];
		const den = dx * ey - dy * ex;
		if (Math.abs(den) < 1e-12) continue;
		const t = ((ax - cx) * ey - (ay - cy) * ex) / den;
		const s = ((ax - cx) * dy - (ay - cy) * dx) / den;
		if (s >= -1e-6 && s <= 1 + 1e-6) far = Math.max(far, t);
	}
	return far;
}
export function bounds(points: Point[]) {
	const box = { x0: 9, x1: -9, y0: 9, y1: -9 };
	for (const [x, y] of points) {
		box.x0 = Math.min(box.x0, x);
		box.x1 = Math.max(box.x1, x);
		box.y0 = Math.min(box.y0, y);
		box.y1 = Math.max(box.y1, y);
	}
	return box;
}
export const smooth = (a: number, b: number, x: number) => {
	const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
	return t * t * (3 - 2 * t);
};
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** One colour into another, both as #rrggbb. */
export function mixed(a: string, b: string, t: number) {
	const read = (c: string) =>
		[1, 3, 5].map((i) => Number.parseInt(c.slice(i, i + 2), 16));
	const to = read(b);
	return `#${read(a)
		.map((v, i) =>
			Math.round(lerp(v, to[i]!, t))
				.toString(16)
				.padStart(2, "0"),
		)
		.join("")}`;
}
