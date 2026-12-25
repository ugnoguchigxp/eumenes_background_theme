/** Blocks with their edges worn off, side by side: what a pallet and the cartons on it are made of. */
import { add, cross, dot, scale, sub, type V } from "../../src/parts/vector";
import type { Shape } from "../models/shape";

export type Block = {
	low: V;
	high: V;
	/** Metres that its edges are worn off; 0 for what is too thin to show it. */
	edge: number;
	/** The faces nobody gets to see, as `side` counts them: another block stands right before them. */
	hidden?: readonly number[];
};
/** What its pictures are painted on, and `few`: the same faces unparted, as corners of `index`, for when they are. */
export type Parted = Shape & { few: Shape["index"] };
/** The number of the face that looks along an axis (0 to 2), up it or down it. */
export const side = (axis: number, up: boolean) => axis * 2 + (up ? 1 : 0);

/** So many ways to look from a corner, spread evenly; and how far off a thing still keeps the light away, in metres. */
const [WAYS, FAR] = [96, 0.5];
const ways = Array.from({ length: WAYS }, (_, i): V => {
	const y = 1 - (2 * i + 1) / WAYS;
	const turn = i * Math.PI * (3 - Math.sqrt(5));
	const r = Math.sqrt(1 - y * y);
	return [r * Math.cos(turn), y, r * Math.sin(turn)];
});

/** Whether a block, or the floor, is in the way. */
function shut(from: V, way: V, blocks: readonly Block[]) {
	if (way[1] < 0 && from[1] / -way[1] < FAR) return true;
	return blocks.some(({ low, high }) => {
		let [near, far] = [0, FAR];
		for (let k = 0; k < 3; k++) {
			const a = (low[k]! - from[k]!) / way[k]!;
			const b = (high[k]! - from[k]!) / way[k]!;
			near = Math.max(near, Math.min(a, b));
			far = Math.min(far, Math.max(a, b));
		}
		return near < far;
	});
}
/** The share of the light that gets to a place which faces `normal`. */
function openAt(at: V, normal: V, blocks: readonly Block[]) {
	const from = add(at, scale(normal, 0.002));
	let [all, free] = [0, 0];
	for (const way of ways) {
		const share = dot(way, normal);
		if (share <= 0) continue;
		all += share;
		if (!shut(from, way, blocks)) free += share;
	}
	return free / all;
}

/**
 * All of `blocks` as one list of corners, none more than about `step` metres from the next: `of` says which
 * block each belongs to, `open` how much of the light gets there past the others and the floor.
 */
export function cornersOf(blocks: readonly Block[], step: number) {
	const position: number[] = [];
	const normal: number[] = [];
	const index: number[] = [];
	const few: number[] = [];
	const of: number[] = [];
	const open: number[] = [];
	for (const [nth, { low, high, edge, hidden = [] }] of blocks.entries()) {
		const corner = (at: V, n: V) => {
			position.push(...at);
			normal.push(...n);
			of.push(nth);
			open.push(openAt(at, n, blocks));
			return of.length - 1;
		};
		/** A triangle, turned to where its corners face. */
		const face = (...[a, b, c]: [number, number, number]) => {
			const at = (i: number) =>
				position.slice(i * 3, i * 3 + 3) as unknown as V;
			const way = cross(sub(at(b), at(a)), sub(at(c), at(a)));
			const out = [a, b, c].reduce(
				(sum, i) =>
					sum + dot(way, normal.slice(i * 3, i * 3 + 3) as unknown as V),
				0,
			);
			index.push(a, ...(out > 0 ? [b, c] : [c, b]));
		};
		/** How often an edge along an axis is parted, and where. */
		const parts = [0, 1, 2].map((k) =>
			Math.max(1, Math.round((high[k]! - low[k]!) / step)),
		);
		const along = (axis: number, i: number) =>
			low[axis]! +
			edge +
			((high[axis]! - low[axis]! - 2 * edge) * i) / parts[axis]!;
		const rim = (axis: number, up: boolean) => (up ? high : low)[axis]!;
		const within = (axis: number, up: boolean) =>
			rim(axis, up) + (up ? -edge : edge);
		const facing = (axis: number, up: boolean) =>
			[0, 1, 2].map((k) => (k === axis ? (up ? 1 : -1) : 0)) as unknown as V;
		const placed = (...values: readonly (readonly [number, number])[]) => {
			const at = [0, 0, 0];
			for (const [axis, value] of values) at[axis] = value;
			return at as unknown as V;
		};
		/** A sheet of `m` by `n` pieces. */
		const sheet = (
			m: number,
			n: number,
			at: (i: number, j: number) => number,
		) => {
			const rows = Array.from({ length: m + 1 }, (_, i) =>
				Array.from({ length: n + 1 }, (_, j) => at(i, j)),
			);
			for (let i = 0; i < m; i++)
				for (let j = 0; j < n; j++) {
					const [a, b] = [rows[i]![j]!, rows[i + 1]![j]!];
					const [c, d] = [rows[i + 1]![j + 1]!, rows[i]![j + 1]!];
					face(a, b, c);
					face(a, c, d);
				}
			// Its own four corners, wherever the pieces there have them: turned about as the pieces are.
			const from = index.length - m * n * 6;
			const [a, b, c, d] = [
				rows[0]![0]!,
				rows[m]![0]!,
				rows[m]![n]!,
				rows[0]![n]!,
			].map((end) => index.indexOf(end, from)) as [
				number,
				number,
				number,
				number,
			];
			if (index[from + 1] === rows[1]![0]) few.push(a, b, c, a, c, d);
			else few.push(a, c, b, a, d, c);
		};
		for (let axis = 0; axis < 3; axis++) {
			const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
			for (const up of [false, true]) {
				if (hidden.includes(side(axis, up))) continue;
				const n = facing(axis, up);
				sheet(parts[u]!, parts[v]!, (i, j) =>
					corner(
						placed([axis, rim(axis, up)], [u, along(u, i)], [v, along(v, j)]),
						n,
					),
				);
			}
			// The four edges that run along the axis, from the one face over to the other.
			for (const a of edge ? [false, true] : [])
				for (const b of [false, true]) {
					if (hidden.includes(side(u, a)) && hidden.includes(side(v, b)))
						continue;
					sheet(parts[axis]!, 1, (i, j) =>
						j
							? corner(
									placed(
										[axis, along(axis, i)],
										[u, within(u, a)],
										[v, rim(v, b)],
									),
									facing(v, b),
								)
							: corner(
									placed(
										[axis, along(axis, i)],
										[u, rim(u, a)],
										[v, within(v, b)],
									),
									facing(u, a),
								),
					);
				}
		}
		for (const x of edge ? [false, true] : [])
			for (const y of [false, true])
				for (const z of [false, true]) {
					const ups = [x, y, z];
					const [a, b, c] = [0, 1, 2].map((axis) =>
						corner(
							[0, 1, 2].map((k) =>
								k === axis ? rim(k, ups[k]!) : within(k, ups[k]!),
							) as unknown as V,
							facing(axis, ups[axis]!),
						),
					) as [number, number, number];
					// (Where three hidden faces meet there is nothing to see.)
					if ([0, 1, 2].every((k) => hidden.includes(side(k, ups[k]!))))
						continue;
					few.push(index.length, index.length + 1, index.length + 2);
					face(a, b, c);
				}
	}
	return {
		position: Float32Array.from(position),
		normal: Float32Array.from(normal),
		index: Uint32Array.from(index),
		few: Uint32Array.from(few),
		of,
		open,
	};
}
