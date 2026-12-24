/** What is wrong with a model, whatever it is to be: for a file before it goes to its part, and for one that has been baked. */
import { validateBytes } from "gltf-validator";
import {
	distances,
	readProp,
	type PropShape,
} from "../../src/parts/models/read";
import { cross, dot, length, sub, type V } from "../../src/parts/vector";
import { backsOf } from "./raster";
import { cornerOf, shapeOf, type Shape } from "./shape";

/** So much of a shape's face may look the other way than its normals say: crumpled sheet and loose straw do in places. */
const AGAINST = 0.1;
/** Of a thing that is inside out more than this is seen from behind, from all round; of one that is open to a side, less. */
const BACKS = 0.8;

/** The faults of a shape as such; of a `plain` one, drawn from the near one for far away, its normals may lie. */
export function faultsOfShape(shape: Shape, plain = false): string[] {
	const { position, normal, index, uv } = shape;
	const finite = [position, normal, uv ?? []].every((list) => {
		for (const v of list) if (!Number.isFinite(v)) return false;
		return true;
	});
	if (!finite) return ["not a number"];
	const many = position.length / 3;
	if (!index.length) return ["no triangles"];
	if (index.some((i) => i >= many)) return ["a corner that is not there"];
	const faults: string[] = [];
	let long = 0;
	for (let i = 0; i < many; i++)
		if (Math.abs(length(cornerOf(normal, i)) - 1) > 0.02) long++;
	if (long) faults.push(`${long} normals not of length 1`);
	let [area, against] = [0, 0];
	for (let t = 0; t < index.length; t += 3) {
		const at = [index[t]!, index[t + 1]!, index[t + 2]!];
		const [a, b, c] = at.map((i) => cornerOf(position, i)) as [V, V, V];
		const face = cross(sub(b, a), sub(c, a));
		const own = length(face);
		area += own;
		if (at.reduce((sum, i) => sum + dot(face, cornerOf(normal, i)), 0) < 0)
			against += own;
	}
	if (!plain && against > area * AGAINST)
		faults.push(
			`${((against / area) * 100).toFixed(0)}% of it faces away from its normals`,
		);
	const backs = backsOf(shape);
	if (backs > BACKS)
		faults.push(`inside out: ${(backs * 100).toFixed(0)}% seen from behind`);
	if (uv?.some((v) => v < 0 || v > 1)) faults.push("off its picture");
	// (A file holds no more than 1 of it: beyond that all is as pale.)
	if (shape.extra.tint?.data.some((v) => !(v >= 0 && v <= 1)))
		faults.push("colours laid over it beyond 0 and 1");
	return faults;
}

/**
 * How far a baked thing may be from its part's shader (./compare-page.ts): its colour, and how rough, metal and
 * open it is, in 255ths; the way it faces, in degrees; the share of it that only one of the two shows.
 */
const APART = { colour: 8, made: 8, normal: 5, single: 0.01 } as const;
/** What of `apart` is further off than that. (Where nothing was drawn there is no number, and that is no more than any.) */
export const faultsApart = (apart: Record<keyof typeof APART, number>) =>
	(Object.keys(APART) as (keyof typeof APART)[])
		.filter((what) => !(apart[what] <= APART[what]))
		.map(
			(what) =>
				`${what}: ${apart[what].toFixed(3)} off the shader's, over ${APART[what]}`,
		);
/** By how much a face may be drawn out on its picture. */
export const STRETCH = 1.6;

/** What Khronos' own validator holds to be an error in a GLB. */
export async function faultsOfFile(bytes: Uint8Array): Promise<string[]> {
	try {
		const { issues } = await validateBytes(bytes);
		return issues.messages
			.filter(({ severity }) => severity === 0)
			.map(({ code, pointer }) => `${code} ${pointer ?? ""}`.trim());
	} catch (e) {
		return [`not a GLB: ${String(e)}`];
	}
}

/** Both, for a file of a part's own (src/parts/models/read.ts) and what has been read from it. */
export async function faultsOfProp(bytes: Uint8Array, read: PropShape) {
	const faults = await faultsOfFile(bytes);
	for (const distance of distances)
		faults.push(
			...faultsOfShape(shapeOf(read[distance]), distance !== "near").map(
				(fault) => `${distance}: ${fault}`,
			),
		);
	return faults;
}
/** The same, from the file alone. */
export const faultsOfPropFile = async (name: string, bytes: Uint8Array) =>
	faultsOfProp(bytes, await readProp(name, bytes.slice().buffer));
