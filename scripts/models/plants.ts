/** A tree of the part's own (../../src/parts/trees) as shapes for a file. */
import type { Mesh } from "../../src/algorithms/mesh";
import { clamp, mix, smooth, type V } from "../../src/algorithms/vector";
import { layers, growTree } from "../../src/parts/trees/orders";
import { species } from "../../src/parts/trees/species";
import type { Surface } from "../../src/parts/trees/mesh";

/** So many of its sprays lie on their picture each way. */
const ROWS = 2;
/** Of a spray's own picture, along its edge: left out, so that none of the next one shows. */
const EDGE = 0.004;

/** Its place and turn, and at each corner how much light gets there, laid over its pictures. */
function placed(
	{ position, normal, part, index }: Surface,
	uv: Float32Array<ArrayBuffer>,
	[x, y, z]: V,
	yaw: number,
	lightOf: (light: number, high: number) => number,
): Mesh {
	const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
	const turned = (list: Float32Array, [ox, oy, oz]: V) => {
		const out = new Float32Array(list.length);
		for (let i = 0; i < list.length; i += 3) {
			const [px, py, pz] = [list[i]!, list[i + 1]!, list[i + 2]!];
			out.set([px * c + pz * s + ox, py + oy, pz * c - px * s + oz], i);
		}
		return out;
	};
	const tint = new Float32Array(position.length);
	for (let i = 0; i < tint.length; i++) {
		const corner = Math.floor(i / 3);
		tint[i] =
			clamp(lightOf(part[corner * 4 + 2]!, position[corner * 3 + 1]!)) ** 2.2;
	}
	return {
		position: turned(position, [x, y, z]),
		normal: turned(normal, [0, 0, 0]),
		uv,
		index: Uint32Array.from(index),
		extra: { tint: { size: 3, data: tint } },
	};
}

/**
 * The model of `species` that is `model`th, its foot at `at`: the wood, for the tiled pictures of its bark, and
 * its sprays, for those that `sheet` is painted on. Deep in the crown and about the foot it is darker, but by less
 * than in the part's own shader (../../src/parts/trees/shaders.ts): whoever shows the file casts shadows besides.
 */
export function treeShapes(model: number, at: V, yaw: number) {
	const { full } = growTree(species[model]!);
	const [, many] = layers[model]!;
	const { uv, part, index } = full.foliage;
	const on = new Float32Array(uv.length);
	for (let i = 0; i < uv.length / 2; i++) {
		// (Which of its pictures a spray has is drawn from its own number.)
		const cell = Math.floor(((part[i * 4 + 3]! * 31.7) % 1) * many);
		for (const [k, n] of [cell % ROWS, Math.floor(cell / ROWS)].entries())
			on[i * 2 + k] = (n + clamp(uv[i * 2 + k]!, EDGE, 1 - EDGE)) / ROWS;
	}
	// A spray looks the same from behind, and is lit the same: it has its faces a second time, the other way round.
	const both = new Uint32Array(index.length * 2);
	both.set(index);
	for (let i = 0; i < index.length; i += 3)
		both.set([index[i]!, index[i + 2]!, index[i + 1]!], index.length + i);
	return {
		wood: placed(
			full.bark,
			Float32Array.from(full.bark.uv),
			at,
			yaw,
			(light, high) =>
				mix(0.75, 1, light ** 0.72) * mix(0.75, 1, smooth(-0.1, 1.2, high)),
		),
		leaves: placed({ ...full.foliage, index: both }, on, at, yaw, (light) =>
			mix(0.6, 1, light ** 0.7),
		),
		sheet: sheet(many),
	};
}

/** `ROWS` by `ROWS` squares that fill a picture, each with one of `many` sprays (./skins/tree.ts). */
function sheet(many: number): Mesh {
	const corners = Array.from({ length: ROWS * ROWS }, (_, cell) =>
		[
			[0, 0],
			[1, 0],
			[1, 1],
			[0, 1],
		].map(([u, v]) => ({
			x: (cell % ROWS) + u!,
			y: Math.floor(cell / ROWS) + v!,
			spray: [u!, v!, cell % many],
		})),
	).flat();
	return {
		position: Float32Array.from(corners.flatMap(({ x, y }) => [x, y, 0])),
		normal: Float32Array.from(corners.flatMap(() => [0, 0, 1])),
		uv: Float32Array.from(corners.flatMap(({ x, y }) => [x / ROWS, y / ROWS])),
		index: Uint32Array.from(
			Array.from({ length: ROWS * ROWS }, (_, k) =>
				[0, 1, 2, 0, 2, 3].map((i) => i + k * 4),
			).flat(),
		),
		extra: {
			spray: {
				size: 3,
				data: Float32Array.from(corners.flatMap(({ spray }) => spray)),
			},
		},
	};
}
