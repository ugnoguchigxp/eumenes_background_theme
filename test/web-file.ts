/**
 * What a thing is as a whole, reckoned from the thing itself and from its file for a web page (scripts/things/web.ts): in
 * the file its shapes are cut in half, joined and there several times, so that only the two sums can be compared.
 */
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { cross, length, sub, type V } from "../src/algorithms/vector";
import { albedoOf, stuffOf } from "../src/parts/household/kinds";
import type { Thing } from "../src/things/kit/thing";

type Made = {
	/** None, if it has a picture. */
	color?: readonly number[];
	rough: number;
	metal: number;
};
/** Of all its skin: how large it is, where its middle is, its box, and of what it is on the average. */
function summed(faces: Iterable<readonly [V, V, V, Made]>) {
	const least = [Infinity, Infinity, Infinity];
	const most = [-Infinity, -Infinity, -Infinity];
	const middle = [0, 0, 0];
	const color = [0, 0, 0];
	let [area, rough, metal] = [0, 0, 0];
	for (const [a, b, c, made] of faces) {
		const own = length(cross(sub(b, a), sub(c, a))) / 2;
		area += own;
		rough += made.rough * own;
		metal += made.metal * own;
		for (let k = 0; k < 3; k++) {
			least[k] = Math.min(least[k]!, a[k]!, b[k]!, c[k]!);
			most[k] = Math.max(most[k]!, a[k]!, b[k]!, c[k]!);
			middle[k]! += ((a[k]! + b[k]! + c[k]!) / 3) * own;
			color[k]! += (made.color?.[k] ?? 0) * own;
		}
	}
	const each = (all: readonly number[]) => all.map((v) => v / area);
	return {
		area,
		box: [...least, ...most],
		middle: each(middle),
		made: [...each(color), rough / area, metal / area],
	};
}

export type Told = ReturnType<typeof summed> & {
	joints: { name: string; at: readonly number[]; turns: string }[];
};

export function toldOfThing({ parts, joints = [] }: Thing): Told {
	return {
		...summed(
			(function* () {
				for (const { shape, stuff, washes, laid } of parts) {
					const { rough, metal } = stuffOf(stuff);
					const { position, index } = shape;
					const made = {
						...(!washes && !laid && { color: albedoOf(stuff) }),
						rough: laid?.surface.rough ?? rough,
						metal: laid ? (laid.surface.metal ?? 0) : Number(Boolean(metal)),
					};
					const at = (i: number): V => [
						position[index[i]! * 3]!,
						position[index[i]! * 3 + 1]!,
						position[index[i]! * 3 + 2]!,
					];
					for (let i = 0; i < index.length; i += 3)
						yield [at(i), at(i + 1), at(i + 2), made] as const;
				}
			})(),
		),
		joints: joints.map(({ name, at, turns }) => ({
			name,
			at,
			turns: turns ? told(turns) : "",
		})),
	};
}
const told = ({ about, most }: { about: readonly number[]; most: number }) =>
	[...about, most].map((v) => v.toFixed(3)).join();

type Node = {
	name?: string;
	mesh?: number;
	children?: number[];
	translation?: V;
	scale?: V;
	extras?: { about: V; most: number };
};
type View = { byteOffset?: number; byteStride?: number; byteLength: number };
type File = {
	nodes: Node[];
	meshes: {
		primitives: {
			attributes: Record<string, number>;
			indices: number;
			material: number;
		}[];
	}[];
	materials: {
		pbrMetallicRoughness: {
			baseColorFactor?: number[];
			baseColorTexture?: object;
			roughnessFactor: number;
			metallicFactor?: number;
		};
	}[];
	accessors: { bufferView: number; byteOffset?: number; count: number }[];
	bufferViews: {
		extensions?: {
			KHR_meshopt_compression: View & { count: number; mode: string };
		};
	}[];
};

export async function toldOfFile(bytes: Uint8Array): Promise<Told> {
	await MeshoptDecoder.ready;
	const head = new DataView(bytes.buffer, bytes.byteOffset);
	const long = head.getUint32(12, true);
	const file = JSON.parse(
		new TextDecoder().decode(bytes.subarray(20, 20 + long)),
	) as File;
	const views = file.bufferViews.map(({ extensions }) => {
		if (!extensions) return undefined;
		const {
			byteOffset = 0,
			byteLength,
			byteStride = 2,
			count,
			mode,
		} = extensions.KHR_meshopt_compression;
		const out = new Uint8Array(count * byteStride);
		const from = 28 + long + byteOffset;
		MeshoptDecoder.decodeGltfBuffer(
			out,
			count,
			byteStride,
			bytes.subarray(from, from + byteLength),
			mode,
		);
		return { view: new DataView(out.buffer), stride: byteStride };
	});
	const read = (accessor: number) => {
		const { bufferView, byteOffset = 0 } = file.accessors[accessor]!;
		const { view, stride } = views[bufferView]!;
		return (i: number) => ({ view, at: byteOffset + i * stride });
	};
	const joints: Told["joints"] = [];
	function* facesOf(
		i: number,
		over: V,
		by: V,
	): Generator<readonly [V, V, V, Made]> {
		const node = file.nodes[i]!;
		const at = (node.translation ?? [0, 0, 0]).map(
			(v, k) => v * over[k]! + by[k]!,
		) as never as V;
		const grown = (node.scale ?? [1, 1, 1]).map(
			(v, k) => v * over[k]!,
		) as never as V;
		// (All but the first and the joints have a shape.)
		if (i && node.mesh === undefined)
			joints.push({
				name: node.name!,
				at,
				turns: node.extras ? told(node.extras) : "",
			});
		for (const { attributes, indices, material } of node.mesh === undefined
			? []
			: file.meshes[node.mesh]!.primitives) {
			const {
				baseColorFactor = [1, 1, 1],
				baseColorTexture,
				roughnessFactor,
				metallicFactor = 1,
			} = file.materials[material]!.pbrMetallicRoughness;
			const [places, faces] = [read(attributes.POSITION!), read(indices)];
			const tints =
				attributes.COLOR_0 === undefined ? undefined : read(attributes.COLOR_0);
			for (let t = 0; t < file.accessors[indices]!.count; t += 3) {
				const corners = [0, 1, 2].map((n) => {
					const { view, at } = faces(t + n);
					return view.getUint16(at, true);
				});
				const [a, b, c] = corners.map((corner) => {
					const { view, at: from } = places(corner);
					return grown.map(
						(v, k) => v * view.getInt16(from + k * 2, true) + at[k]!,
					) as never as V;
				}) as [V, V, V];
				const tint = tints?.(corners[0]!);
				yield [
					a,
					b,
					c,
					{
						...(!baseColorTexture && {
							color: [0, 1, 2].map(
								(k) =>
									baseColorFactor[k]! *
									(tint ? tint.view.getUint8(tint.at + k) / 255 : 1),
							),
						}),
						rough: roughnessFactor,
						metal: metallicFactor,
					},
				] as const;
			}
		}
		for (const child of node.children ?? []) yield* facesOf(child, grown, at);
	}
	const all = summed(facesOf(0, [1, 1, 1], [0, 0, 0]));
	return { ...all, joints };
}
