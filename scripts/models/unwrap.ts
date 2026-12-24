/**
 * Lays a shape's faces out flat on a picture. From the largest face on, those beside it that look nearly
 * the same way are added to it as long as they do not fall over each other there: so nothing on the
 * picture is painted twice, and nothing is drawn out by more than `SPREAD` lets it.
 */
import {
	cross,
	dot,
	length,
	scale,
	sub,
	unit,
	type V,
} from "../../src/parts/vector";
import { cornerOf, loosened, type Shape } from "./shape";

/** How far a face may lean from the first of its piece. */
const SPREAD = Math.cos((50 * Math.PI) / 180);
/** Picture elements between two pieces: their colours run over into it. */
const GUTTER = 4;

type P = readonly [number, number];
type Piece = {
	faces: number[];
	/** The corners of each, in metres. */
	at: P[][];
	low: [number, number];
	size: [number, number];
	/** Where it lies on the picture. */
	to: [number, number];
};

/** Whether two triangles lie over each other by more than `slack`. */
function over(a: readonly P[], b: readonly P[], slack: number) {
	for (const [one, two] of [
		[a, b],
		[b, a],
	] as const)
		for (let i = 0; i < 3; i++) {
			const [p, q] = [one[i]!, one[(i + 1) % 3]!];
			const [nx, ny] = [q[1] - p[1], p[0] - q[0]];
			const long = Math.hypot(nx, ny);
			if (long < 1e-12) continue;
			const along = (t: readonly P[]) =>
				t.map((r) => ((r[0] - p[0]) * nx + (r[1] - p[1]) * ny) / long);
			const [first, second] = [along(one), along(two)];
			if (
				Math.max(...first) - slack <= Math.min(...second) ||
				Math.max(...second) - slack <= Math.min(...first)
			)
				return false;
		}
	return true;
}

/** Which faces lie beside each: those that share an edge, wherever its corners are kept. */
function besides({ position, index }: Shape) {
	const names = new Map<string, number>();
	const same = Int32Array.from({ length: position.length / 3 }, (_, i) => {
		const key = cornerOf(position, i)
			.map((v) => Math.round(v * 2e4))
			.join();
		const found = names.get(key) ?? i;
		names.set(key, found);
		return found;
	});
	const edgesOf = (t: number) =>
		[0, 1, 2].map((k) => {
			const a = same[index[t * 3 + k]!]!;
			const b = same[index[t * 3 + ((k + 1) % 3)]!]!;
			return Math.min(a, b) * 2 ** 26 + Math.max(a, b);
		});
	const faces = new Map<number, number[]>();
	for (let t = 0; t < index.length / 3; t++)
		for (const edge of edgesOf(t)) {
			const list = faces.get(edge);
			if (list) list.push(t);
			else faces.set(edge, [t]);
		}
	return (t: number) => edgesOf(t).flatMap((edge) => faces.get(edge)!);
}

/** The pieces a shape falls into, and by how much the worst drawn face is drawn out. */
function piecesOf(shape: Shape) {
	const { position, index } = shape;
	const many = index.length / 3;
	const beside = besides(shape);
	const corners = (t: number) =>
		[0, 1, 2].map((k) => cornerOf(position, index[t * 3 + k]!)) as [V, V, V];
	const way: V[] = [];
	const area = new Float64Array(many);
	for (let t = 0; t < many; t++) {
		const [a, b, c] = corners(t);
		const face = cross(sub(b, a), sub(c, a));
		area[t] = length(face) / 2;
		way.push(area[t]! > 0 ? unit(face) : [0, 1, 0]);
	}
	const span = [0, 1, 2].map((k) => {
		let [low, high] = [Infinity, -Infinity];
		for (let i = k; i < position.length; i += 3) {
			low = Math.min(low, position[i]!);
			high = Math.max(high, position[i]!);
		}
		return high - low;
	});
	const across = Math.max(...span, 1e-6);
	const taken = new Uint8Array(many);
	const pieces: Piece[] = [];
	let steepest = 1;
	const largest = Array.from(area.keys()).sort((a, b) => area[b]! - area[a]!);
	for (const from of largest) {
		if (taken[from]) continue;
		const n = way[from]!;
		// Up on the picture is up on the thing, where it can be.
		const upward: V = Math.abs(n[1]) > 0.95 ? [0, 0, -1] : [0, 1, 0];
		const up = unit(sub(upward, scale(n, dot(upward, n))));
		const right = cross(up, n);
		const longest = Math.max(
			...corners(from).map((p, k, all) => length(sub(p, all[(k + 1) % 3]!))),
		);
		const step = Math.max(
			Math.sqrt(area[from]!) * 1.5,
			longest / 8,
			across / 256,
		);
		/** Which of the piece's faces lie about each square of a coarse grid. */
		const about = new Map<string, number[]>();
		const squares = (at: readonly P[]) => {
			const [x, y] = [0, 1].map((k) => at.map((p) => p[k]!)) as [
				number[],
				number[],
			];
			const keys: string[] = [];
			const cell = (v: number) => Math.floor(v / step);
			for (let i = cell(Math.min(...x)); i <= cell(Math.max(...x)); i++)
				for (let j = cell(Math.min(...y)); j <= cell(Math.max(...y)); j++)
					keys.push(`${i},${j}`);
			return keys;
		};
		const piece: Piece = {
			faces: [],
			at: [],
			low: [Infinity, Infinity],
			size: [0, 0],
			to: [0, 0],
		};
		const high = [-Infinity, -Infinity];
		const add = (t: number) => {
			const at = corners(t).map((p): P => [dot(p, right), dot(p, up)]);
			// (What has no face lies over nothing.)
			const keys = area[t]! > 1e-12 ? squares(at) : [];
			const slack = 1e-5 + 1e-4 * Math.sqrt(area[t]!);
			for (const key of keys)
				if (about.get(key)?.some((k) => over(at, piece.at[k]!, slack))) return;
			taken[t] = 1;
			for (const key of keys) {
				const list = about.get(key);
				if (list) list.push(piece.faces.length);
				else about.set(key, [piece.faces.length]);
			}
			piece.faces.push(t);
			piece.at.push(at);
			if (area[t]! > 1e-9) steepest = Math.min(steepest, dot(way[t]!, n));
			for (const p of at)
				for (const k of [0, 1] as const) {
					piece.low[k] = Math.min(piece.low[k], p[k]);
					high[k] = Math.max(high[k]!, p[k]);
				}
		};
		add(from);
		// (The list grows while it is gone through.)
		for (const face of piece.faces)
			for (const t of beside(face))
				if (!taken[t] && (dot(way[t]!, n) > SPREAD || area[t]! < 1e-10)) add(t);
		piece.size = [high[0]! - piece.low[0], high[1]! - piece.low[1]];
		pieces.push(piece);
	}
	return { pieces, stretch: 1 / steepest };
}

/** Lays the pieces on shelves, as large as they go into a picture `side` wide. How many picture elements a metre has. */
function shelved(pieces: readonly Piece[], side: number) {
	const tallest = pieces.toSorted((a, b) => b.size[1] - a.size[1]);
	const fits = (density: number) => {
		let [x, y, tall] = [GUTTER, GUTTER, 0];
		for (const piece of tallest) {
			const [w, h] = piece.size.map((v) => Math.ceil(v * density) + 1) as [
				number,
				number,
			];
			if (x + w + GUTTER > side) {
				x = GUTTER;
				y += tall + GUTTER;
				tall = 0;
			}
			if (x + w + GUTTER > side || y + h + GUTTER > side) return false;
			piece.to = [x, y];
			x += w + GUTTER;
			tall = Math.max(tall, h);
		}
		return true;
	};
	let [low, high] = [0, side * 1000];
	for (let i = 0; i < 48; i++) {
		const middle = (low + high) / 2;
		if (fits(middle)) low = middle;
		else high = middle;
	}
	return low > 0 && fits(low) ? low : 0;
}

/**
 * The shape with a place on a picture for every corner, on the smallest of `sides` that gives a metre
 * `wanted` picture elements, or else on the largest.
 */
export function unwrap(shape: Shape, sides: readonly number[], wanted: number) {
	const { pieces, stretch } = piecesOf(shape);
	let [side, density] = [0, 0];
	for (side of sides) {
		density = shelved(pieces, side);
		if (density >= wanted) break;
	}
	if (!density)
		throw new Error(`${pieces.length} pieces do not fit a picture of ${side}`);
	const uv = new Float32Array(shape.index.length * 2);
	for (const { faces, at, low, to } of pieces)
		for (const [i, t] of faces.entries())
			for (const [k, p] of at[i]!.entries())
				for (const n of [0, 1] as const)
					uv[(t * 3 + k) * 2 + n] =
						(to[n] + 0.5 + (p[n] - low[n]) * density) / side;
	return {
		shape: { ...loosened(shape), uv },
		side,
		density,
		stretch,
		pieces: pieces.length,
	};
}

/**
 * The shape with places on a picture `metres` wide that lies side by side: as fine all over, however large the
 * shape is. Each piece begins at a place of its own, so that no two that lie together are alike.
 */
export function tiled(shape: Shape, metres: number) {
	const { pieces, stretch } = piecesOf(shape);
	const uv = new Float32Array(shape.index.length * 2);
	for (const [n, { faces, at }] of pieces.entries()) {
		const from = [(n * 0.618) % 1, (n * 0.367) % 1] as const;
		for (const [i, t] of faces.entries())
			for (const [k, p] of at[i]!.entries())
				for (const j of [0, 1] as const)
					uv[(t * 3 + k) * 2 + j] = p[j] / metres + from[j];
	}
	return { shape: { ...loosened(shape), uv }, stretch };
}
