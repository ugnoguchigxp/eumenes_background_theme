/**
 * Writes a GLB as small as one of a few thousand corners gets: all corners in two lists, and all faces in another, packed
 * by meshopt. A corner is a place in whole steps, and in the first list the way it looks as well; what is flat is in the
 * second, since a reader reckons out itself how a face without such ways looks. What is there several times is in it once.
 */
import { MeshoptEncoder } from "meshoptimizer";
import { cross, dot, length, sub, type V } from "../../src/algorithms/vector";

export const { ready } = MeshoptEncoder;
/** The most steps that a place may be from the middle of all. */
const MOST = 32767;
/** So much, as a share of the longest side, such a box may reach out on each side where every byte counts. */
const LARGER = 0.06;
/** So much of the way a corner looks is that of its face, if that is flat. */
const FLAT = 0.9998;

export type Stuff = {
	/** None, if several are in one. */
	name?: string;
	/** Red, green, blue and how much it hides, as light has them; if several are in one, the most there is of each. */
	color: readonly number[];
	rough: number;
	metal: boolean;
	/** Seen from both sides. */
	thin: boolean;
	/** It has its own light: it looks the same wherever it is. */
	lit: boolean;
	/**
	 * A WebP that lies on it, as seen from the front if its corners do not say where they lie: where its upper left corner
	 * is, and how far it goes to the right and down from there, in steps. `wraps`: what is there beyond its edge.
	 */
	picture?: {
		bytes: Uint8Array;
		at: readonly [number, number];
		size: readonly [number, number];
		wraps?: number;
	};
	/** The light in its fluff. */
	sheen?: readonly number[];
};
export type Body = {
	/** In steps. */
	position: ArrayLike<number>;
	normal: ArrayLike<number>;
	index: readonly number[];
	/** Red, green and blue, as light has them. */
	color: readonly number[];
	/** Where each corner lies on the picture, two numbers each, in steps. */
	lies?: ArrayLike<number>;
};
export type Piece = {
	name?: string;
	stuff: Stuff;
	bodies: readonly Body[];
	/** Each time that it is there: how much larger it is along each axis, less than 0 if it is turned over, and then moved, in steps. */
	copies: readonly { over: V; by: V }[];
	/** Which of the joints it moves with. */
	on?: number;
	/** How many of its own steps there are to a step: more than 1, if in it one thing lies closely over another. */
	fine?: number;
};
/** A place that pieces move about, in steps, and what a reader is told of that. */
export type Hinge = { name: string; at: V; extras?: object };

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

/** Which faces are flat with all that hangs together with them. */
function flatOf(faces: readonly (readonly number[])[], own: readonly V[][]) {
	const root = new Map<number, number>();
	const rootOf = (i: number): number => {
		const up = root.get(i) ?? i;
		if (up === i) return i;
		const top = rootOf(up);
		root.set(i, top);
		return top;
	};
	for (const [a, b, c] of faces) {
		root.set(rootOf(a!), rootOf(b!));
		root.set(rootOf(b!), rootOf(c!));
	}
	const round = new Set<number>();
	for (const face of faces) {
		const [a, b, c] = face.map((i) => own[i]![0]!);
		const look = cross(sub(b!, a!), sub(c!, a!));
		const long = length(look);
		if (face.some((i) => dot(look, own[i]![1]!) < long * FLAT))
			round.add(rootOf(face[0]!));
	}
	return faces.map(([a]) => !round.has(rootOf(a!)));
}

/** What is tried for each piece: whether the kinds of its faces are apart, and whether what is flat is in the other list. */
type Way = { apart: boolean; flat: boolean };
type Row = readonly number[];
/** The least and the most of what is told of three at a time. */
type Box = readonly [V, V];
function boxOf(all: Iterable<ArrayLike<number>>): Box {
	const [least, most]: [number[], number[]] = [
		[Infinity, Infinity, Infinity],
		[-Infinity, -Infinity, -Infinity],
	];
	for (const at of all)
		for (let i = 0; i < at.length; i++) {
			least[i % 3] = Math.min(least[i % 3]!, at[i]!);
			most[i % 3] = Math.max(most[i % 3]!, at[i]!);
		}
	return [least, most] as never as Box;
}
/** (Of corners that no face has there may be some: they do not count.) */
const placesOf = (pieces: readonly Piece[]) =>
	boxOf(
		pieces.flatMap(({ bodies }) =>
			bodies.map(({ position, index }) =>
				index.flatMap((i) => [
					position[i * 3]!,
					position[i * 3 + 1]!,
					position[i * 3 + 2]!,
				]),
			),
		),
	);
/** What is there of it all, when it is turned over and moved. */
const turned = (box: Box, { copies }: Piece) =>
	boxOf(
		copies.flatMap(({ over, by }) =>
			box.map((at) => at.map((v, k) => v * over[k]! + by[k]!)),
		),
	);
/**
 * Those that share their corners with others, and those that have some of their own. (A reader takes the box round all
 * corners that a piece might have for the box round that piece: turned over with it, that of others would reach out of
 * the thing, which then is shown too small. If it `isLarger`, that is put up with to some degree: each list takes room.)
 */
export function sharing(pieces: readonly Piece[], isLarger = false) {
	const others = pieces.filter(
		({ on, fine = 1 }) => on === undefined && fine === 1,
	);
	const whole = boxOf(
		others.flatMap((piece) => turned(placesOf([piece]), piece)),
	);
	const spare = isLarger ? LARGER * Math.max(...sub(whole[1], whole[0])) : 2;
	const fits = (all: readonly Piece[]) => {
		const box = placesOf(all);
		return all.every((piece) => {
			const [least, most] = turned(box, piece);
			return [0, 1, 2].every(
				(k) =>
					least[k]! >= whole[0][k]! - spare && most[k]! <= whole[1][k]! + spare,
			);
		});
	};
	const shared: Piece[] = [];
	for (const piece of others.toSorted(
		(a, b) => a.copies.length - b.copies.length,
	))
		if (fits([...shared, piece])) shared.push(piece);
	return {
		pieces: [...shared, ...pieces.filter((it) => !shared.includes(it))],
		shared: shared.length,
	};
}

/** The two lists of corners, in the order in which the faces come to them, and the faces of each piece in each of them: the first so many share theirs. */
function listed(
	pieces: readonly Piece[],
	shared: number,
	ways: readonly Way[],
) {
	const lists = [0, 1].map(() => ({
		rows: [] as Row[],
		known: new Map<string, number>(),
		/** From where on they are those of a piece, or of all that share theirs. */
		from: 0,
	}));
	const froms: number[][] = [];
	const spans = pieces.map(({ stuff, bodies }, piece) => {
		if (piece >= shared)
			for (const list of lists) {
				list.known.clear();
				list.from = list.rows.length;
			}
		froms.push(lists.map(({ from }) => from));
		const { apart, flat } = ways[piece]!;
		const tinted = isTinted({ bodies });
		const out: [number[], number[]] = [[], []];
		for (const { position, normal, index, color, lies } of bodies) {
			const tint = [0, 1, 2].map((k) =>
				tinted && stuff.color[k]
					? Math.round((color[k]! / stuff.color[k]!) * 255)
					: 255,
			);
			const own: Row[] = [];
			const looks: V[][] = [];
			const names = new Map<string, number>();
			const local = index.map((i) => {
				const [at, look] = [position, normal].map((list): V => [
					list[i * 3]!,
					list[i * 3 + 1]!,
					list[i * 3 + 2]!,
				]) as [V, V];
				const row = [
					...at.map((v) => Math.round(v) + 0),
					...look.map((v) => Math.round(v * 127) + 0),
					...[0, 1].map((k) => Math.round(lies?.[i * 2 + k] ?? 0) + 0),
				];
				if (row.some((v) => Math.abs(v) > MOST))
					throw new RangeError("a corner is too many steps away");
				const name = row.join();
				const to = names.get(name) ?? own.push(row) - 1;
				if (!names.has(name)) looks.push([at, look]);
				names.set(name, to);
				return to;
			});
			// (In whole steps, a very small one may have come to nothing.)
			const faces = Array.from({ length: local.length / 3 }, (_, t) =>
				local.slice(t * 3, t * 3 + 3),
			).filter(
				(face) =>
					new Set(face.map((i) => own[i]!.slice(0, 3).join())).size === 3,
			);
			// (What has its own light looks the same whichever way it looks.)
			const isFlat = flat
				? stuff.lit
					? faces.map(() => true)
					: flatOf(faces, looks)
				: faces.map(() => false);
			for (const [which, { rows, known, from }] of lists.entries()) {
				const kinds: number[][][] = [[], [], []];
				for (const [t, face] of faces.entries())
					if (isFlat[t] === Boolean(which))
						kinds[
							apart ? kindOf(face.map((i) => own[i]!.slice(3, 6))) : 0
						]!.push(face);
				// (Without the way they look, corners at one place are the same one.)
				const rowOf = (i: number) => [
					...own[i]!.slice(0, which ? 3 : 6),
					...own[i]!.slice(6),
					...tint,
				];
				out[which]!.push(
					...kinds
						.map((all) => welded(all, (i) => rowOf(i).join()))
						.flatMap(ordered)
						.map((i) => {
							const name = rowOf(i).join();
							const to = known.get(name) ?? rows.push(rowOf(i)) - 1 - from;
							known.set(name, to);
							return to;
						}),
				);
			}
		}
		return out;
	});
	return { lists: lists.map(({ rows }) => rows), spans, froms };
}
/** The same faces, with one corner for all that are called the same. */
function welded(
	faces: readonly (readonly number[])[],
	called: (i: number) => string,
) {
	const first = new Map<string, number>();
	return faces.map((face) =>
		face.map((i) => {
			const name = called(i);
			if (!first.has(name)) first.set(name, i);
			return first.get(name)!;
		}),
	);
}
/** Whether its corners say where they lie on its picture. */
const isLaid = ({ bodies }: Piece) => bodies.some(({ lies }) => lies);
/** Whether it has more than one colour. */
const isTinted = ({ bodies }: Pick<Piece, "bodies">) =>
	new Set(bodies.map(({ color }) => color.slice(0, 3).join())).size > 1;

/** `size`: metres to a step; `up`: how many steps over its foot the middle is that places are counted from. */
type Whole = {
	name: string;
	size: number;
	up: number;
	hinges: readonly Hinge[];
};
export function packedForWeb(
	whole: Whole,
	all: readonly Piece[],
	{
		draft = false,
		isLarger = false,
	}: {
		/** Only about as small as it gets: many times faster. */
		draft?: boolean;
		isLarger?: boolean;
	} = {},
) {
	const { pieces, shared } = sharing(all, isLarger);
	const ways = pieces.map((): Way => ({ apart: true, flat: true }));
	const tried = () => written(whole, pieces, listed(pieces, shared, ways));
	let best = tried();
	if (draft) return best;
	// (What is better for a piece is another matter each time: both are tried.)
	for (const way of ways)
		for (const what of ["apart", "flat"] as const) {
			way[what] = false;
			const other = tried();
			if (other.length < best.length) best = other;
			else way[what] = true;
		}
	return best;
}

function written(
	{ name, size, up, hinges }: Whole,
	pieces: readonly Piece[],
	{ lists, spans, froms }: ReturnType<typeof listed>,
) {
	const stuffs = [...new Set(pieces.map(({ stuff }) => stuff))];
	const pictures = stuffs.flatMap(({ picture }) => picture ?? []);
	const tinted = pieces.map(isTinted);
	const laid = pieces.map(isLaid);
	const corners = lists.map((rows, which) => {
		// (Two bytes for each of a place and two empty ones; one for each of the way it looks and an empty one; and so its colour; and two for each of where it lies on a picture.)
		const looks = which ? 0 : 4;
		const isHere = (it: boolean, i: number) =>
			it && spans[i]![which]!.length > 0;
		const isTinted = tinted.some(isHere);
		const isLaid = laid.some(isHere);
		const lies = 8 + looks + (isTinted ? 4 : 0);
		const stride = lies + (isLaid ? 4 : 0);
		const bytes = new DataView(new ArrayBuffer(rows.length * stride));
		for (const [i, row] of rows.entries()) {
			for (let k = 0; k < 3; k++) {
				bytes.setInt16(i * stride + k * 2, row[k]!, true);
				if (looks) bytes.setInt8(i * stride + 8 + k, row[3 + k]!);
				if (isTinted)
					bytes.setUint8(i * stride + 8 + looks + k, row.at(k - 3)!);
			}
			if (isLaid)
				for (let k = 0; k < 2; k++)
					bytes.setInt16(i * stride + lies + k * 2, row.at(k - 5)!, true);
		}
		return { rows, bytes, stride, looks, lies };
	});
	const faces = Uint16Array.from(spans.flat(2));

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
	let whole = 0;
	const view = (byteLength: number, extension: object, more: object = {}) => {
		const byteOffset = whole;
		whole += byteLength;
		return {
			buffer: 1,
			...(byteOffset && { byteOffset }),
			byteLength,
			...more,
			extensions: { KHR_meshopt_compression: extension },
		};
	};
	const bufferViews: object[] = [];
	const accessors: object[] = [];
	const views = corners.map(({ rows, bytes, stride }) => {
		if (rows.length)
			bufferViews.push(
				view(
					bytes.byteLength,
					packed(
						MeshoptEncoder.encodeVertexBufferLevel(
							bytesOf(bytes),
							rows.length,
							stride,
							3,
							1,
						),
						rows.length,
						stride,
						"ATTRIBUTES",
					),
					{ byteStride: stride },
				),
			);
		return bufferViews.length - 1;
	});
	/** What a piece is told of its corners in a list: those that share theirs, the same. */
	const told = new Map<string, Record<string, number>>();
	const attributesOf = (piece: number, which: number) => {
		const from = froms[piece]![which]!;
		const to =
			froms.find((all) => all[which]! > from)?.[which] ?? lists[which]!.length;
		const { rows, stride, looks, lies } = corners[which]!;
		const { stuff } = pieces[piece]!;
		const add = (what: string, byteOffset: number, more: () => object) => {
			const name = [what, which, from].join();
			const own = told.get(name) ?? {
				[what]:
					accessors.push({
						bufferView: views[which],
						...(from * stride + byteOffset && {
							byteOffset: from * stride + byteOffset,
						}),
						count: to - from,
						type: "VEC3",
						...more(),
					}) - 1,
			};
			told.set(name, own);
			return own;
		};
		return {
			...add("POSITION", 0, () => {
				const [min, max] = boxOf(
					rows.slice(from, to).map((row) => row.slice(0, 3)),
				);
				return { componentType: 5122, min, max };
			}),
			...(looks &&
				!stuff.lit &&
				add("NORMAL", 8, () => ({ componentType: 5120, normalized: true }))),
			// (Where a corner is on a picture is where it is, if it does not say otherwise: the same numbers, but for the last.)
			...(stuff.picture &&
				add("TEXCOORD_0", laid[piece] ? lies : 0, () => ({
					componentType: 5122,
					type: "VEC2",
				}))),
			...(tinted[piece] &&
				add("COLOR_0", 8 + looks, () => ({
					componentType: 5121,
					normalized: true,
				}))),
		};
	};
	const listOfFaces = bufferViews.length;
	bufferViews.push(
		view(
			faces.byteLength,
			packed(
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
		),
	);
	const firstPicture = bufferViews.length;
	bufferViews.push(...pictures.map(({ bytes }) => add(bytes)));

	let before = 0;
	const meshes = pieces.map(({ stuff }, i) => ({
		primitives: spans[i]!.flatMap(({ length: count }, which) => {
			if (!count) return [];
			const indices =
				accessors.push({
					bufferView: listOfFaces,
					...(before && { byteOffset: before * 2 }),
					componentType: 5123,
					count,
					type: "SCALAR",
				}) - 1;
			before += count;
			return {
				attributes: attributesOf(i, which),
				indices,
				material: stuffs.indexOf(stuff),
			};
		}),
	}));
	/** The node of all, those of the joints, and then one for each time that a piece is there. */
	const nodes: { children?: number[] }[] = [
		{
			name,
			...(up && { translation: [0, short(up * size, 6), 0] }),
			scale: [size, size, size],
		},
		...hinges.map(({ name, at, extras }) => ({
			name,
			...(at.some(Boolean) && { translation: at }),
			...(extras && { extras }),
		})),
	] as { children?: number[] }[];
	const under = (parent: number, child: number) =>
		(nodes[parent]!.children ??= []).push(child);
	for (const i of hinges.keys()) under(0, 1 + i);
	for (const [mesh, { name, copies, on, fine = 1 }] of pieces.entries())
		for (const [i, { over, by }] of copies.entries())
			under(
				on === undefined ? 0 : 1 + on,
				nodes.push({
					...(!i && name && { name }),
					mesh,
					...((fine !== 1 || over.some((v) => v !== 1)) && {
						scale: over.map((v) => short(v / fine, 4)),
					}),
					...(by.some(Boolean) && { translation: by }),
				} as object) - 1,
			);
	const extensions = [
		"KHR_meshopt_compression",
		"KHR_mesh_quantization",
		...(pictures.length ? ["EXT_texture_webp", "KHR_texture_transform"] : []),
	];
	const isLit = stuffs.some(({ lit }) => lit);
	const hasSheen = stuffs.some(({ sheen }) => sheen);
	const wraps = [...new Set(pictures.flatMap(({ wraps }) => wraps ?? []))];
	const text = JSON.stringify({
		asset: { version: "2.0" },
		extensionsUsed: [
			...extensions,
			...(isLit ? ["KHR_materials_unlit"] : []),
			...(hasSheen ? ["KHR_materials_sheen"] : []),
		],
		extensionsRequired: extensions,
		scene: 0,
		scenes: [{ nodes: [0] }],
		nodes,
		meshes,
		materials: stuffs.map(
			({ name, color, rough, metal, thin, lit, picture, sheen }) => ({
				...(name && { name }),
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
				...(sheen && {
					extensions: {
						KHR_materials_sheen: {
							sheenColorFactor: sheen.map((v) => short(v, 3)),
							sheenRoughnessFactor: 0.6,
						},
					},
				}),
				...(color[3]! < 1 && { alphaMode: "BLEND" }),
			}),
		),
		...(pictures.length && {
			textures: pictures.map(({ wraps: own }, source) => ({
				...(own && { sampler: wraps.indexOf(own) }),
				extensions: { EXT_texture_webp: { source } },
			})),
			...(wraps.length && {
				samplers: wraps.map((it) => ({ wrapS: it, wrapT: it })),
			}),
			images: pictures.map((_, i) => ({
				bufferView: firstPicture + i,
				mimeType: "image/webp",
			})),
		}),
		accessors,
		bufferViews,
		buffers: [
			{ byteLength: length },
			{
				byteLength: whole,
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
