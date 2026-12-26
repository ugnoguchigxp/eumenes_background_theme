/**
 * Writes a GLB as small as one of a few hundred corners gets: all corners in one list, a place in whole steps and the way
 * it looks side by side, and all faces in another, both packed by meshopt. What is there several times is in it once.
 */
import { MeshoptEncoder } from "meshoptimizer";
import type { V } from "../../src/algorithms/vector";

export const { ready } = MeshoptEncoder;
/** The most steps that a place may be from the middle of all. */
const MOST = 32767;
/** Two bytes for each of a place and two empty ones, one for each of the way it looks and an empty one. */
const STRIDE = 12;

export type Stuff = {
	name: string;
	/** Red, green, blue and how much it hides, as light has them. */
	color: readonly number[];
	rough: number;
	metal: boolean;
	/** Seen from both sides. */
	thin: boolean;
	/** It has its own light: it looks the same wherever it is. */
	lit: boolean;
	/** A WebP that lies on it as seen from the front: its upper left corner, and how wide and high it is, in steps. */
	picture?: {
		bytes: Uint8Array;
		at: readonly [number, number];
		size: readonly [number, number];
	};
};
export type Piece = {
	name: string;
	stuff: Stuff;
	/** In steps. */
	position: ArrayLike<number>;
	normal: ArrayLike<number>;
	index: readonly number[];
	/** Each time that it is there: the ways it is turned over (1 or -1), and then moved, in steps. */
	copies: readonly { over: V; by: V }[];
};

const short = (v: number, digits: number) => +v.toPrecision(digits);
const bytesOf = ({ buffer, byteOffset, byteLength }: ArrayBufferView) =>
	new Uint8Array(buffer as ArrayBuffer, byteOffset, byteLength);

/** Walls, what is aslant, and what is flat: apart from each other, the corners of each lie closer to those before. */
function kindOf(looks: readonly (readonly number[])[]) {
	if (looks.every((look) => !look[2])) return 0;
	return looks.every((look) => look.join() === looks[0]!.join()) ? 2 : 1;
}
/** Faces in the order in which they pack best among themselves. */
function ordered(faces: readonly (readonly number[])[]) {
	const known = [...new Set(faces.flat())];
	const local = new Map(known.map((v, i) => [v, i]));
	const order = Uint32Array.from(faces.flat(), (v) => local.get(v)!);
	const [to] = MeshoptEncoder.reorderMesh(order, true, true);
	const from: number[] = [];
	for (const [i, v] of known.entries()) from[to[i]!] = v;
	return Array.from(order, (i) => from[i]!);
}

/** All corners that differ, in the order in which the faces come to them, and the faces of each piece. */
function listed(pieces: readonly Piece[], apart: readonly boolean[]) {
	const rows: number[][] = [];
	const known = new Map<string, number>();
	const spans = pieces.map(({ position, normal, index }, piece) => {
		const own: number[][] = [];
		const names = new Map<string, number>();
		const local = index.map((i) => {
			const row = [
				...[0, 1, 2].map((k) => Math.round(position[i * 3 + k]!) + 0),
				...[0, 1, 2].map((k) => Math.round(normal[i * 3 + k]! * 127) + 0),
			];
			if (row.some((v) => Math.abs(v) > MOST))
				throw new RangeError("a corner is too many steps away");
			const name = row.join();
			const at = names.get(name) ?? own.push(row) - 1;
			names.set(name, at);
			return at;
		});
		const kinds: number[][][] = [[], [], []];
		for (let t = 0; t < local.length; t += 3) {
			const face = local.slice(t, t + 3);
			const all = face.map((i) => own[i]!);
			// (In whole steps, a very small one may have come to nothing.)
			if (new Set(all.map((row) => row.slice(0, 3).join())).size < 3) continue;
			kinds[apart[piece] ? kindOf(all.map((row) => row.slice(3))) : 0]!.push(
				face,
			);
		}
		return kinds.flatMap(ordered).map((i) => {
			const name = own[i]!.join();
			const at = known.get(name) ?? rows.push(own[i]!) - 1;
			known.set(name, at);
			return at;
		});
	});
	return { rows, spans };
}

/** `size`: metres to a step; `up`: how many steps over its foot the middle is that places are counted from. */
export function packedForWeb(
	name: string,
	pieces: readonly Piece[],
	size: number,
	up: number,
) {
	// (Whether the kinds of its faces are better apart is another matter for each piece: both are tried.)
	const apart = pieces.map(() => true);
	const tried = () => written(name, pieces, size, up, listed(pieces, apart));
	let best = tried();
	for (const i of pieces.keys()) {
		apart[i] = false;
		const other = tried();
		if (other.length < best.length) best = other;
		else apart[i] = true;
	}
	return best;
}

function written(
	name: string,
	pieces: readonly Piece[],
	size: number,
	up: number,
	{ rows, spans }: ReturnType<typeof listed>,
) {
	const corners = new DataView(new ArrayBuffer(rows.length * STRIDE));
	for (const [i, row] of rows.entries())
		for (let k = 0; k < 3; k++) {
			corners.setInt16(i * STRIDE + k * 2, row[k]!, true);
			corners.setInt8(i * STRIDE + 8 + k, row[k + 3]!);
		}
	const faces = Uint16Array.from(spans.flat());
	const stuffs = [...new Set(pieces.map(({ stuff }) => stuff))];
	const pictures = stuffs.flatMap(({ picture }) => picture ?? []);

	const chunks: Uint8Array[] = [];
	let length = 0;
	const add = (bytes: Uint8Array) => {
		const byteOffset = length;
		const padded = new Uint8Array(Math.ceil(bytes.length / 4) * 4);
		padded.set(bytes);
		chunks.push(padded);
		length += padded.length;
		return {
			buffer: 0,
			...(byteOffset && { byteOffset }),
			byteLength: bytes.length,
		};
	};
	const packed = (
		bytes: Uint8Array,
		count: number,
		byteStride: number,
		mode: string,
	) => ({ ...add(bytes), byteStride, count, mode });
	const whole = [corners.byteLength, faces.byteLength];
	const bufferViews: object[] = [
		{
			buffer: 1,
			byteLength: whole[0],
			byteStride: STRIDE,
			extensions: {
				KHR_meshopt_compression: packed(
					MeshoptEncoder.encodeVertexBufferLevel(
						bytesOf(corners),
						rows.length,
						STRIDE,
						3,
						1,
					),
					rows.length,
					STRIDE,
					"ATTRIBUTES",
				),
			},
		},
		{
			buffer: 1,
			byteOffset: whole[0],
			byteLength: whole[1],
			extensions: {
				KHR_meshopt_compression: packed(
					MeshoptEncoder.encodeGltfBuffer(
						bytesOf(faces),
						faces.length,
						2,
						"TRIANGLES",
						1,
					),
					faces.length,
					2,
					"TRIANGLES",
				),
			},
		},
		...pictures.map(({ bytes }) => add(bytes)),
	];

	const every = { bufferView: 0, count: rows.length };
	const end = (of: (...all: number[]) => number) =>
		[0, 1, 2].map((k) => of(...rows.map((row) => row[k]!)));
	const accessors: object[] = [
		{
			...every,
			componentType: 5122,
			type: "VEC3",
			min: end(Math.min),
			max: end(Math.max),
		},
		{
			...every,
			byteOffset: 8,
			componentType: 5120,
			normalized: true,
			type: "VEC3",
		},
		// (Where a corner is on a picture is where it is: the same numbers, but for the last.)
		...(pictures.length
			? [{ ...every, componentType: 5122, type: "VEC2" }]
			: []),
	];
	const first = accessors.length;
	let before = 0;
	for (const { length: count } of spans) {
		accessors.push({
			bufferView: 1,
			...(before && { byteOffset: before * 2 }),
			componentType: 5123,
			count,
			type: "SCALAR",
		});
		before += count;
	}
	const copies = pieces.flatMap(({ name, copies }, mesh) =>
		copies.map(({ over, by }, i) => ({
			...(!i && { name }),
			mesh,
			...(over.some((v) => v < 0) && { scale: over }),
			...(by.some(Boolean) && { translation: by }),
		})),
	);
	const extensions = [
		"KHR_meshopt_compression",
		"KHR_mesh_quantization",
		...(pictures.length ? ["EXT_texture_webp", "KHR_texture_transform"] : []),
	];
	const isLit = stuffs.some(({ lit }) => lit);
	const text = JSON.stringify({
		asset: { version: "2.0" },
		extensionsUsed: [...extensions, ...(isLit ? ["KHR_materials_unlit"] : [])],
		extensionsRequired: extensions,
		scene: 0,
		scenes: [{ nodes: [0] }],
		nodes: [
			{
				name,
				...(up && { translation: [0, short(up * size, 6), 0] }),
				scale: [size, size, size],
				children: copies.map((_, i) => i + 1),
			},
			...copies,
		],
		meshes: pieces.map(({ stuff }, i) => ({
			primitives: [
				{
					attributes: {
						POSITION: 0,
						NORMAL: 1,
						...(stuff.picture && { TEXCOORD_0: 2 }),
					},
					indices: first + i,
					material: stuffs.indexOf(stuff),
				},
			],
		})),
		materials: stuffs.map(
			({ name, color, rough, metal, thin, lit, picture }) => ({
				name,
				pbrMetallicRoughness: {
					...(color.some((v) => v !== 1) && {
						baseColorFactor: color.map((v) => short(v, 3)),
					}),
					...(picture && {
						baseColorTexture: {
							index: pictures.indexOf(picture),
							extensions: {
								KHR_texture_transform: {
									offset: [
										short(-picture.at[0] / picture.size[0], 4),
										short(picture.at[1] / picture.size[1], 4),
									],
									scale: [
										short(1 / picture.size[0], 4),
										short(-1 / picture.size[1], 4),
									],
								},
							},
						},
					}),
					...(!metal && { metallicFactor: 0 }),
					roughnessFactor: rough,
				},
				...(thin && { doubleSided: true }),
				...(lit && { extensions: { KHR_materials_unlit: {} } }),
				...(color[3]! < 1 && { alphaMode: "BLEND" }),
			}),
		),
		...(pictures.length && {
			textures: pictures.map((_, source) => ({
				extensions: { EXT_texture_webp: { source } },
			})),
			images: pictures.map((_, i) => ({
				bufferView: 2 + i,
				mimeType: "image/webp",
			})),
		}),
		accessors,
		bufferViews,
		buffers: [
			{ byteLength: length },
			{
				byteLength: whole[0]! + whole[1]!,
				extensions: { KHR_meshopt_compression: { fallback: true } },
			},
		],
	});
	return glb(text, chunks);
}

/** The two parts of a GLB behind its head. */
function glb(text: string, chunks: readonly Uint8Array[]) {
	const json = new TextEncoder().encode(text);
	const long = Math.ceil(json.length / 4) * 4;
	const length = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
	const out = new Uint8Array(28 + long + length).fill(32, 20, 20 + long);
	const head = new DataView(out.buffer);
	for (const [at, value] of [
		[0, 0x46546c67],
		[4, 2],
		[8, out.length],
		[12, long],
		[16, 0x4e4f534a],
		[20 + long, length],
		[24 + long, 0x004e4942],
	] as const)
		head.setUint32(at, value, true);
	out.set(json, 20);
	let to = 28 + long;
	for (const chunk of chunks) {
		out.set(chunk, to);
		to += chunk.length;
	}
	return out;
}
