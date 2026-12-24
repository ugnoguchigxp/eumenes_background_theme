/**
 * Makes the file of a thing from what ./kit.py wrote down: standard glTF that any reader with meshopt opens.
 * Its shapes share as few lists of corners as they can (see ./groups.ts). Places are whole steps from each
 * object's own origin, and an object's scale turns them into metres; what stands there over and over is drawn
 * as instances.
 */
import { MeshoptEncoder } from "meshoptimizer";
import { groupsOf } from "./groups";

export type Place = { at: number[]; turn: number[]; scale: number[] };
type Part = { position: number[]; normal: number[]; uv: number[] | null };
export type Raw = {
	materials: {
		name: string;
		color: number[];
		rough: number;
		metal: number;
		thin: boolean;
		alpha: number;
	}[];
	shapes: Record<string, Record<string, Part>>;
	nodes: ({
		id: string;
		name: string;
		parent: string | null;
		shape: string | null;
	} & Partial<Place> & { places?: Place[] })[];
};
export const ready = MeshoptEncoder.ready;
/** Millimetres to a step of a place on cloth. */
export const CLOTH = 0.5;

const bytesOf = ({ buffer, byteOffset, byteLength }: ArrayBufferView) =>
	new Uint8Array(buffer as ArrayBuffer, byteOffset, byteLength);
const short = (v: number, digits = 4) => +v.toFixed(digits);

/** `step`: millimetres to one step of a corner's place; `fine`: normals in 10 bits, not 7, for what mirrors. */
export function packed(raw: Raw, step: number, fine = false) {
	const cloth = Object.values(raw.shapes).some((parts) =>
		Object.values(parts).some((part) => part.uv),
	);
	// Every corner once: place, place on the cloth, normal.
	const seen = new Map<string, number>();
	const rows: number[][] = [];
	const runs: {
		group: number;
		shape: string;
		material: string;
		index: number[];
	}[] = [];
	const groups = groupsOf(raw);
	for (const [group, shape] of groups.flatMap((own, i) =>
		own.map((shape) => [i, shape] as const),
	))
		for (const [material, { position, normal, uv }] of Object.entries(
			raw.shapes[shape]!,
		)) {
			const corners = Array.from({ length: position.length / 3 }, (_, i) => {
				const place = [0, 1, 2].map((k) =>
					Math.round(position[3 * i + k]! / step),
				);
				const on = uv
					? [0, 1].map((k) => Math.round(uv[2 * i + k]! / CLOTH))
					: [0, 0];
				const n = normal.slice(3 * i, 3 * i + 3);
				const key = `${group}|${place}|${on}|${n.map((v) => Math.round(v * 80))}`;
				let at = seen.get(key);
				if (at === undefined) {
					at = rows.length;
					seen.set(key, at);
					rows.push([...place, 0, ...on, ...n]);
				}
				return at;
			});
			const index: number[] = [];
			const same = (a: number, b: number) =>
				[0, 1, 2].every((k) => rows[a]![k] === rows[b]![k]);
			for (let i = 0; i < corners.length; i += 3) {
				const [a, b, c] = corners.slice(i, i + 3) as [number, number, number];
				if (!same(a, b) && !same(b, c) && !same(c, a)) index.push(a, b, c);
			}
			runs.push({ group, shape, material, index });
		}
	// In the order that packs best: each run's triangles among themselves, then all corners as they come.
	const order: number[] = [];
	const placeOf = new Map<number, number>();
	const list: number[] = [];
	// (Where the corners of each group begin.)
	const starts: number[] = [];
	const spans = runs.map(({ group, index }) => {
		const start = (starts[group] ??= order.length);
		const own = [...new Set(index)];
		const local = new Map(own.map((v, i) => [v, i]));
		const mine = Uint32Array.from(index, (v) => local.get(v)!);
		const [remap] = MeshoptEncoder.reorderMesh(mine, true, true);
		const back: number[] = [];
		for (const [i, v] of own.entries()) back[remap[i]!] = v;
		const from = list.length;
		for (const v of mine) {
			const corner = back[v]!;
			let at = placeOf.get(corner);
			if (at === undefined) {
				at = order.length;
				placeOf.set(corner, at);
				order.push(corner);
			}
			list.push(at - start);
		}
		return { from, count: index.length };
	});
	const count = order.length;
	const sorted = order.map((i) => rows[i]!);

	const chunks: Uint8Array[] = [];
	const views: object[] = [];
	let length = 0;
	let whole = 0;
	const view = (
		data: Uint8Array,
		stride: number,
		mode: "ATTRIBUTES" | "TRIANGLES",
		filter?: "OCTAHEDRAL",
		plain = false,
	) => {
		const many = data.length / stride;
		const bytes =
			mode === "ATTRIBUTES"
				? MeshoptEncoder.encodeVertexBufferLevel(data, many, stride, 3, 1)
				: MeshoptEncoder.encodeGltfBuffer(data, many, stride, mode, 1);
		views.push({
			buffer: 1,
			...(whole && { byteOffset: whole }),
			byteLength: data.length,
			...(mode === "ATTRIBUTES" && !plain && { byteStride: stride }),
			extensions: {
				KHR_meshopt_compression: {
					buffer: 0,
					...(length && { byteOffset: length }),
					byteLength: bytes.length,
					byteStride: stride,
					count: many,
					mode,
					...(filter && { filter }),
				},
			},
		});
		whole += Math.ceil(data.length / 4) * 4;
		const padded = new Uint8Array(Math.ceil(bytes.length / 4) * 4);
		padded.set(bytes);
		chunks.push(padded);
		length += padded.length;
		return views.length - 1;
	};
	const wide = cloth ? 6 : 4;
	const places = view(
		bytesOf(Int16Array.from(sorted.flatMap((row) => row.slice(0, wide)))),
		wide * 2,
		"ATTRIBUTES",
	);
	const normals = view(
		MeshoptEncoder.encodeFilterOct(
			Float32Array.from(sorted.flatMap((row) => [...row.slice(6, 9), 0])),
			count,
			fine ? 8 : 4,
			fine ? 10 : 7,
		),
		fine ? 8 : 4,
		"ATTRIBUTES",
		"OCTAHEDRAL",
	);
	const accessors: object[] = [];
	const attributes = starts.map((start, i) => {
		const end = starts[i + 1] ?? count;
		const own = sorted.slice(start, end);
		const from = (stride: number, more = 0) => {
			const byteOffset = start * stride + more;
			return byteOffset ? { byteOffset } : {};
		};
		const add = (accessor: object) => accessors.push(accessor) - 1;
		return {
			POSITION: add({
				bufferView: places,
				...from(wide * 2),
				componentType: 5122,
				count: own.length,
				type: "VEC3",
				min: [0, 1, 2].map((k) => Math.min(...own.map((row) => row[k]!))),
				max: [0, 1, 2].map((k) => Math.max(...own.map((row) => row[k]!))),
			}),
			NORMAL: add({
				bufferView: normals,
				...from(fine ? 8 : 4),
				componentType: fine ? 5122 : 5120,
				normalized: true,
				count: own.length,
				type: "VEC3",
			}),
			...(cloth && {
				TEXCOORD_0: add({
					bufferView: places,
					...from(wide * 2, 8),
					componentType: 5122,
					count: own.length,
					type: "VEC2",
				}),
			}),
		};
	});
	const corners = view(bytesOf(Uint16Array.from(list)), 2, "TRIANGLES");
	const names = raw.materials.map(({ name }) => name);
	const shapes = Object.keys(raw.shapes);
	const meshes = shapes.map((shape) => ({
		primitives: runs.flatMap((run, i) =>
			run.shape === shape
				? [
						{
							attributes: attributes[run.group]!,
							indices:
								accessors.push({
									bufferView: corners,
									...(spans[i]!.from && { byteOffset: spans[i]!.from * 2 }),
									componentType: 5123,
									count: spans[i]!.count,
									type: "SCALAR",
								}) - 1,
							material: names.indexOf(run.material),
						},
					]
				: [],
		),
	}));

	const size = step / 1000;
	const metres = (at: number[]) => at.map((v) => short(v / 1000, 5));
	const still = (turn: number[]) => Math.abs(turn[3]!) > 0.999999;
	const placed = ({ at, turn, scale }: Place, drawn: boolean) => ({
		...(at.some((v) => Math.abs(v) > 1e-3) && { translation: metres(at) }),
		...(!still(turn) && { rotation: turn.map((v) => short(v)) }),
		...((drawn || scale.some((v) => v !== 1)) && {
			scale: scale.map((v) => +(v * (drawn ? size : 1)).toPrecision(4)),
		}),
	});
	const instanced = raw.nodes.some((node) => node.places);
	// (A quarter of a cup has to meet the next one: a few turns are kept exactly. Of many, 8 bits are enough.)
	const exact = raw.nodes.every(({ places = [] }) => places.length <= 8);
	// Where instances stand: all of them in one list of places and one of turns, and none twice.
	type Spots = {
		rows: number[][];
		users: Record<string, unknown>[];
		known: Map<string, number>;
		stride: number;
		kind: object;
	};
	const spots = (stride: number, kind: object): Spots => ({
		rows: [],
		users: [],
		known: new Map(),
		stride,
		kind,
	});
	const moved = spots(12, { componentType: 5126, type: "VEC3" });
	const turned = spots(exact ? 8 : 4, {
		componentType: exact ? 5122 : 5120,
		normalized: true,
		type: "VEC4",
	});
	const spot = (list: Spots, rows: number[][]) => {
		const key = JSON.stringify(rows);
		const known = list.known.get(key);
		if (known !== undefined) return known;
		const accessor = {
			bufferView: 0,
			...(list.rows.length && { byteOffset: list.rows.length * list.stride }),
			count: rows.length,
			...list.kind,
		};
		list.users.push(accessor);
		list.rows.push(...rows);
		const at = accessors.push(accessor) - 1;
		list.known.set(key, at);
		return at;
	};
	const nodes = raw.nodes.map((node) => {
		const children = raw.nodes.flatMap((other, i) =>
			other.parent === node.id ? [i] : [],
		);
		const base = {
			name: node.name,
			...(node.shape && { mesh: shapes.indexOf(node.shape) }),
			...(children.length && { children }),
		};
		if (!node.places)
			return { ...base, ...placed(node as Place, node.shape !== null) };
		const turns = node.places.some(({ turn }) => !still(turn));
		const scales = node.places.some(({ scale }) => scale.some((v) => v !== 1));
		// (An instance's own places are in the steps of the object that holds them.)
		return {
			...base,
			scale: [size, size, size],
			extensions: {
				EXT_mesh_gpu_instancing: {
					attributes: {
						TRANSLATION: spot(
							moved,
							node.places.map(({ at }) => at.map((v) => Math.round(v / step))),
						),
						...(turns && {
							ROTATION: spot(
								turned,
								node.places.map(({ turn }) =>
									turn.map((v) => Math.round(v * (exact ? 32767 : 127))),
								),
							),
						}),
						...(scales && {
							SCALE: spot(
								moved,
								node.places.map(({ scale }) =>
									scale.map((v) => Math.round(v * 256) / 256),
								),
							),
						}),
					},
				},
			},
		};
	});
	for (const list of [moved, turned])
		if (list.rows.length) {
			const data = list.rows.flat();
			const at = view(
				bytesOf(
					list === moved
						? Float32Array.from(data)
						: exact
							? Int16Array.from(data)
							: Int8Array.from(data),
				),
				list.stride,
				"ATTRIBUTES",
				undefined,
				true,
			);
			for (const accessor of list.users) accessor.bufferView = at;
		}
	const extensions = [
		"KHR_meshopt_compression",
		"KHR_mesh_quantization",
		...(instanced ? ["EXT_mesh_gpu_instancing"] : []),
	];
	const text = JSON.stringify({
		asset: { version: "2.0" },
		extensionsUsed: extensions,
		extensionsRequired: extensions,
		scene: 0,
		scenes: [
			{ nodes: raw.nodes.flatMap((node, i) => (node.parent ? [] : [i])) },
		],
		nodes,
		meshes,
		materials: raw.materials.map(
			({ name, color, rough, metal, thin, alpha }) => ({
				name,
				pbrMetallicRoughness: {
					baseColorFactor: [...color, alpha],
					...(!metal && { metallicFactor: 0 }),
					roughnessFactor: rough,
				},
				...(thin && { doubleSided: true }),
				...(alpha < 1 && { alphaMode: "BLEND" }),
			}),
		),
		accessors,
		bufferViews: views,
		buffers: [
			{ byteLength: length },
			{
				byteLength: whole,
				extensions: { KHR_meshopt_compression: { fallback: true } },
			},
		],
	});
	const json = new TextEncoder().encode(text);
	const jsonLength = Math.ceil(json.length / 4) * 4;
	const out = new Uint8Array(28 + jsonLength + length).fill(
		32,
		20,
		20 + jsonLength,
	);
	const head = new DataView(out.buffer);
	for (const [at, value] of [
		[0, 0x46546c67],
		[4, 2],
		[8, out.length],
		[12, jsonLength],
		[16, 0x4e4f534a],
		[20 + jsonLength, length],
		[24 + jsonLength, 0x004e4942],
	] as const)
		head.setUint32(at, value, true);
	out.set(json, 20);
	let to = 28 + jsonLength;
	for (const chunk of chunks) {
		out.set(chunk, to);
		to += chunk.length;
	}
	return out;
}
