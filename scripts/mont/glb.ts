/**
 * Writes shapes down as small as three.js can read them: places and the rest in whole numbers no finer than they are
 * needed, in glTF's KHR_mesh_quantization and KHR_meshopt_compression, all of a kind in one row.
 */
import type { Accessor, Document, Primitive } from "@gltf-transform/core";
import { MeshoptEncoder } from "meshoptimizer";

const COMPRESSED = "KHR_meshopt_compression";
/** The numbers that light, and stones, are written down in go up to so much: the theme takes them for 1. */
export const FULL = { light: 127, stones: 4095 };
/** The most that sixteen bits hold. */
const MOST = 65535;

/** All that there is of one kind of number, corner after corner of one shape after the other. */
type Row = {
	mode: "ATTRIBUTES" | "TRIANGLES";
	/** Bytes to a corner. */
	stride: number;
	filter?: "OCTAHEDRAL";
	pieces: Uint8Array[];
	many: number;
};
const bytesOf = (array: Uint8Array | Uint16Array | Uint32Array) =>
	new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
/** Its numbers, `wide` of them to a corner, each as `as` makes it of the place in the corner and what stands there. */
function filled<T extends Uint8Array | Uint16Array | Float32Array>(
	from: Accessor,
	into: T,
	wide: number,
	as: (v: number, k: number) => number = (v) => v,
) {
	const one: number[] = [];
	for (let i = 0; i < from.getCount(); i++) {
		from.getElement(i, one);
		one.forEach((v, k) => {
			if (k < wide) into[i * wide + k] = as(v, k);
		});
	}
	return into;
}

/** `step`: metres that places are rounded to, all on one net, so that what meets still meets. */
export function written(document: Document, step: number) {
	const rows = new Map<string, Row>();
	const accessors: Record<string, unknown>[] = [];
	const meshes: unknown[] = [];
	const nodes: unknown[] = [];
	const order = ["POSITION", "NORMAL", "COLOR_0", "TEXCOORD_0", "index"];
	function put(
		name: string,
		own: Omit<Row, "pieces" | "many">,
		bytes: Uint8Array,
		told: Record<string, unknown>,
	) {
		let row = rows.get(name);
		if (!row) rows.set(name, (row = { ...own, pieces: [], many: 0 }));
		const count = bytes.length / own.stride;
		accessors.push({
			bufferView: order.indexOf(name),
			byteOffset: row.many * own.stride,
			count,
			...told,
		});
		row.pieces.push(bytes);
		row.many += count;
		return accessors.length - 1;
	}
	/** Returns its number, and by how much it is to be moved and made larger again. */
	function placed(at: Accessor) {
		const low = at.getMinNormalized([]);
		const wide = Math.max(
			...at.getMaxNormalized([]).map((v, k) => v - low[k]!),
		);
		const unit = Math.max(step, wide / (MOST - 2));
		const from = low.map((v) => Math.floor(v / unit) * unit);
		const whole = filled(at, new Uint16Array(at.getCount() * 4), 4, (v, k) =>
			Math.round((v - from[k]!) / unit),
		);
		const ends = [0, 1, 2].map((k) => {
			let [least, most] = [MOST, 0];
			for (let i = k; i < whole.length; i += 4) {
				least = Math.min(least, whole[i]!);
				most = Math.max(most, whole[i]!);
			}
			return [least, most] as const;
		});
		const number = put(
			"POSITION",
			{ mode: "ATTRIBUTES", stride: 8 },
			bytesOf(whole),
			{
				componentType: 5123,
				type: "VEC3",
				min: ends.map(([least]) => least),
				max: ends.map(([, most]) => most),
			},
		);
		return { number, translation: from, scale: [unit, unit, unit] };
	}
	function one(primitive: Primitive) {
		const [at, facing, light, stones] = order
			.slice(0, 4)
			.map((name) => primitive.getAttribute(name));
		const { number, ...lies } = placed(at!);
		const attributes: Record<string, number> = { POSITION: number };
		const many = at!.getCount();
		if (facing)
			attributes.NORMAL = put(
				"NORMAL",
				{ mode: "ATTRIBUTES", stride: 4, filter: "OCTAHEDRAL" },
				MeshoptEncoder.encodeFilterOct(
					filled(facing, new Float32Array(many * 4), 4),
					many,
					4,
					7,
				),
				{ componentType: 5120, normalized: true, type: "VEC3" },
			);
		if (light)
			attributes.COLOR_0 = put(
				"COLOR_0",
				{ mode: "ATTRIBUTES", stride: 4 },
				filled(light, new Uint8Array(many * 4), 4, (v, k) =>
					k < 3 ? Math.round(v * FULL.light) : 0,
				),
				{ componentType: 5121, normalized: true, type: "VEC3" },
			);
		if (stones)
			attributes.TEXCOORD_0 = put(
				"TEXCOORD_0",
				{ mode: "ATTRIBUTES", stride: 4 },
				bytesOf(
					filled(stones, new Uint16Array(many * 2), 2, (v) =>
						Math.round(v * FULL.stones),
					),
				),
				{ componentType: 5123, normalized: true, type: "VEC2" },
			);
		const index = primitive.getIndices();
		const sides =
			index &&
			put(
				"index",
				{ mode: "TRIANGLES", stride: 4 },
				bytesOf(Uint32Array.from(index.getArray()!)),
				{ componentType: 5125, type: "SCALAR" },
			);
		return {
			lies,
			drawn: {
				attributes,
				mode: primitive.getMode(),
				...(sides === null ? {} : { indices: sides }),
			},
		};
	}
	for (const node of document.getRoot().listNodes()) {
		const name = node.getName();
		const extras = node.getExtras();
		for (const primitive of node.getMesh()?.listPrimitives() ?? []) {
			const { lies, drawn } = one(primitive);
			meshes.push({ primitives: [drawn] });
			nodes.push({
				// (What is made of a stuff is known by that.)
				...("stuff" in extras ? {} : { name }),
				mesh: meshes.length - 1,
				...lies,
				extras,
			});
		}
	}
	const pieces: Uint8Array[] = [];
	let [packed, whole] = [0, 0];
	const views = order.flatMap((name) => {
		const row = rows.get(name);
		if (!row) return [];
		const { mode, stride, many, filter } = row;
		const bytes = Buffer.concat(row.pieces);
		const small = MeshoptEncoder.encodeGltfBuffer(bytes, many, stride, mode, 1);
		const view = {
			buffer: 1,
			byteOffset: whole,
			byteLength: bytes.length,
			...(mode === "ATTRIBUTES" ? { byteStride: stride } : {}),
			extensions: {
				[COMPRESSED]: {
					buffer: 0,
					byteOffset: packed,
					byteLength: small.length,
					byteStride: stride,
					count: many,
					mode,
					...(filter ? { filter } : {}),
				},
			},
		};
		whole += bytes.length;
		pieces.push(small, new Uint8Array(-small.length & 3));
		packed += small.length + (-small.length & 3);
		return [{ name, view }];
	});
	// (A kind that nothing has leaves no hole in the numbers.)
	for (const accessor of accessors)
		accessor.bufferView = views.findIndex(
			({ name }) => name === order[accessor.bufferView as number],
		);
	return enclosed(
		{
			asset: { version: "2.0" },
			extensionsUsed: [COMPRESSED, "KHR_mesh_quantization"],
			extensionsRequired: [COMPRESSED, "KHR_mesh_quantization"],
			scene: 0,
			scenes: [{ nodes: nodes.map((_, k) => k) }],
			nodes,
			meshes,
			accessors,
			bufferViews: views.map(({ view }) => view),
			buffers: [
				{ byteLength: packed },
				{ byteLength: whole, extensions: { [COMPRESSED]: { fallback: true } } },
			],
		},
		Buffer.concat(pieces),
	);
}
/** The two parts of a file, as glTF has them in one. */
function enclosed(told: unknown, numbers: Buffer) {
	const words = Buffer.from(JSON.stringify(told));
	const text = Buffer.concat([words, Buffer.alloc(-words.length & 3, " ")]);
	const part = (kind: number, bytes: Buffer) => {
		const head = Buffer.alloc(8);
		head.writeUInt32LE(bytes.length, 0);
		head.writeUInt32LE(kind, 4);
		return [head, bytes];
	};
	const parts = [...part(0x4e4f534a, text), ...part(0x004e4942, numbers)];
	const head = Buffer.alloc(12);
	head.writeUInt32LE(0x46546c67, 0);
	head.writeUInt32LE(2, 4);
	head.writeUInt32LE(12 + parts.reduce((sum, p) => sum + p.length, 0), 8);
	return new Uint8Array(Buffer.concat([head, ...parts]));
}
