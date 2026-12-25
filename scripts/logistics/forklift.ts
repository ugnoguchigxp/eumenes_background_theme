/** The forklift: where it turns, and its parts as ./forklift.py has built them. */
import { join } from "node:path";
import type { Shape } from "../models/shape";
import type { Joint } from "../models/standard";
import { blender, workOf } from "../workshop";
import { held } from "./pallet";

/** Metres from the middle of the truck without its forks: its front wheels' axle, those behind, and the forks' face. */
export const front = 0.5875;
const [behind, face] = [front - 1.31, front + 0.35];
export const joints: readonly Joint[] = [
	{ name: "body", at: [0, 0, 0] },
	{ name: "mast", at: [0, 0.15, 0.79], on: "body" },
	{ name: "inner", at: [0, 0.15, 0.79], on: "mast" },
	{ name: "forks", at: [0, 0, face], on: "mast" },
	// (With the forks right down their tops do not touch yet what stands on the floor.)
	{ name: "load", at: [0, 0.035 - held, face + 0.55], on: "forks" },
	{ name: "steer", at: [0, 0, behind], on: "body" },
];

type Built = Record<"position" | "normal" | "paint" | "look", number[]>;
/** Its parts, in one shape each; Blender builds them anew, and the `original`, a .blend file. */
export async function truck(
	original: string,
): Promise<{ name: string; shape: Shape }[]> {
	const raw = join(workOf("logistics"), "raw");
	const run = await blender(
		"logistics",
		join(import.meta.dir, "forklift.py"),
		[raw, original],
		{ gigabytes: 8, seconds: 300 },
	);
	console.log(run.said);
	if (run.code) throw new Error("Blender has not built the forklift");
	return Promise.all(
		joints
			.filter(({ name }) => name !== "load")
			.map(async ({ name }) => {
				const built: Built = await Bun.file(
					join(raw, `forklift-${name}.json`),
				).json();
				const { position, normal, paint, look } = built;
				return {
					name,
					shape: {
						position: Float32Array.from(position),
						normal: Float32Array.from(normal),
						index: Uint32Array.from(
							{ length: position.length / 3 },
							(_, i) => i,
						),
						extra: {
							aPaint: { size: 4, data: Float32Array.from(paint) },
							aLook: { size: 4, data: Float32Array.from(look) },
						},
					},
				};
			}),
	);
}

/** Several shapes as one, to be painted on one sheet; `parted` takes it apart again, after that. */
export function together(all: readonly { name: string; shape: Shape }[]) {
	const list = (of: (shape: Shape) => Float32Array) =>
		Float32Array.from(all.flatMap(({ shape }) => [...of(shape)]));
	const position = list((shape) => shape.position);
	return {
		position,
		normal: list((shape) => shape.normal),
		index: Uint32Array.from({ length: position.length / 3 }, (_, i) => i),
		extra: {
			aPaint: { size: 4, data: list((shape) => shape.extra.aPaint!.data) },
			aLook: { size: 4, data: list((shape) => shape.extra.aLook!.data) },
		},
	} satisfies Shape;
}
/** (Laying it out keeps the triangles in their order, each with corners of its own.) */
export function parted(
	{ position, normal, uv }: Shape,
	all: readonly { name: string; shape: Shape }[],
) {
	let from = 0;
	return all.map(({ name, shape: { index } }) => {
		const to = from + index.length;
		const shape: Shape = {
			position: position.slice(from * 3, to * 3),
			normal: normal.slice(from * 3, to * 3),
			uv: uv!.slice(from * 2, to * 2),
			index: Uint32Array.from({ length: index.length }, (_, i) => i),
			extra: {},
		};
		from = to;
		return { name, shape };
	});
}
