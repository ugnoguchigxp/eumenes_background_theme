/**
 * Whether the skin that is left out lies inside the clothes, in the shape's own stance: from each
 * such corner the way out along its skin must meet cloth.
 */
import type { Model } from "../scripts/people/model";
import type { Made } from "../scripts/people/person";
import type { V3 } from "../scripts/people/wear-body";
import type { Worn } from "../scripts/people/wear";

const cell = 0.05;
const key = (x: number, y: number, z: number) =>
	(x + 64) * 16384 + (y + 64) * 128 + z + 64;

/** Triangles of everything worn, by the boxes of space they touch. */
function sorted(worn: Worn) {
	const boxes = new Map<number, V3[][]>();
	for (const { at, index } of worn.pieces)
		for (let i = 0; i < index.length; i += 3) {
			const corners = [0, 1, 2].map((k) => {
				const v = index[i + k]! * 3;
				return [at[v]!, at[v + 1]!, at[v + 2]!] as V3;
			});
			const [low, high] = [Math.min, Math.max].map((of) =>
				[0, 1, 2].map((a) =>
					Math.floor(of(...corners.map((p) => p[a]!)) / cell),
				),
			) as [number[], number[]];
			for (let x = low[0]!; x <= high[0]!; x++)
				for (let y = low[1]!; y <= high[1]!; y++)
					for (let z = low[2]!; z <= high[2]!; z++) {
						const k = key(x, y, z);
						const box = boxes.get(k);
						if (box) box.push(corners);
						else boxes.set(k, [corners]);
					}
		}
	return boxes;
}

/** How far along a ray a triangle is met, or nothing. */
function met(from: V3, way: V3, [a, b, c]: V3[]) {
	const sub = (p: V3, q: V3): V3 => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
	const cross = (p: V3, q: V3): V3 => [
		p[1] * q[2] - p[2] * q[1],
		p[2] * q[0] - p[0] * q[2],
		p[0] * q[1] - p[1] * q[0],
	];
	const dot = (p: V3, q: V3) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
	const e = sub(b!, a!);
	const f = sub(c!, a!);
	const h = cross(way, f);
	const det = dot(e, h);
	if (Math.abs(det) < 1e-12) return;
	const s = sub(from, a!);
	const u = dot(s, h) / det;
	const q = cross(s, e);
	const v = dot(way, q) / det;
	if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) return;
	return dot(f, q) / det;
}

/**
 * The corners of skin that is left out although nothing lies over them. Empty is right.
 * Within a high collar, which closes round the neck above them, what lies beside them does as well.
 */
export function uncovered(
	model: Model,
	made: Made,
	worn: Worn,
	collared = false,
) {
	const boxes = sorted(worn);
	const { skin } = model.parts;
	const dropped = new Set<number>();
	for (let i = 0; i < skin.length; i += 3) {
		const corners = [skin[i]!, skin[i + 1]!, skin[i + 2]!];
		if (corners.every((v) => worn.hidden[v]))
			for (const v of corners) dropped.add(model.same[v]!);
	}
	const bare = (v: number, way: V3) => {
		// Start within: cloth may lie in the skin where that skin is not drawn.
		const from = [0, 1, 2].map(
			(k) => made.at[v * 3 + k]! - way[k]! * 0.02,
		) as V3;
		for (let far = 0; far < 0.7; far += cell / 2) {
			const [x, y, z] = [0, 1, 2].map((k) =>
				Math.floor((from[k]! + way[k]! * far) / cell),
			) as V3;
			for (const triangle of boxes.get(key(x, y, z)) ?? []) {
				const t = met(from, way, triangle);
				if (t !== undefined && t > 0) return false;
			}
		}
		return true;
	};
	return [...dropped].filter((v) => {
		const [x, y, z] = [0, 1, 2].map((k) => made.normal[v * 3 + k]!) as V3;
		if (!bare(v, [x, y, z])) return false;
		const flat = Math.hypot(x, z);
		const beside = collared && model.at[v * 3 + 1]! > 1.44 && flat > 0.1;
		return !beside || bare(v, [x / flat, 0, z / flat]);
	});
}

/** How far from a place cloth is met on the way, its farthest layer; -1 where there is none. */
export function reached(
	at: Float32Array,
	index: Uint32Array,
	from: V3,
	way: V3,
) {
	let far = -1;
	for (let i = 0; i < index.length; i += 3) {
		const corners = [0, 1, 2].map((k) => {
			const v = index[i + k]! * 3;
			return [at[v]!, at[v + 1]!, at[v + 2]!] as V3;
		});
		far = Math.max(far, met(from, way, corners) ?? -1);
	}
	return far;
}
