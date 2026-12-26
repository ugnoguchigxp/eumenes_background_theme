/**
 * What a thing is as a whole, reckoned from the thing itself and from its file for a web page (scripts/things/web.ts): in
 * the file its shapes are cut in half, joined and there several times, so that only the two sums can be compared.
 */
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import sharp from "sharp";
import { seenAt } from "../src/algorithms/floors";
import { cross, dot, length, sub, type V } from "../src/algorithms/vector";
import { albedoOf, stuffOf } from "../src/parts/household/kinds";
import { layersOf, PICTURED, sunken } from "../scripts/things/web-layers";
import type { Part, Thing } from "../src/things/kit/thing";
import { colourAt } from "../src/things/kit/washes";

type Made = {
	/** Red, green and blue, as light has them; of what has a picture, those at a share of the way from the first corner to the second and to the third. */
	color: Rgb | ((toSecond: number, toThird: number) => Rgb);
	rough: number;
	metal: number;
	hides: number;
	thin: boolean;
	lit: boolean;
};
type Rgb = readonly number[];
/** Where on a face its picture is looked at: the same places, whichever of its corners is the first. */
const LOOKED = Array.from({ length: 12 }, (_, i) =>
	Array.from({ length: 12 - i }, (_, j) => [(i + 1) / 14, (j + 1) / 14]),
).flat() as [number, number][];

/** Of all its skin: how large it is, where its middle is, its box, what it is of on the average, and where its colours are. */
type Seen = readonly [V, V, V, Made];
function summed(faces: readonly Seen[]) {
	const least = [Infinity, Infinity, Infinity];
	const most = [-Infinity, -Infinity, -Infinity];
	const middle = [0, 0, 0];
	const made = [0, 0, 0, 0, 0, 0, 0, 0];
	const colours = Array.from({ length: 9 }, () => 0);
	let [area, inside] = [0, 0];
	for (const [a, b, c, own] of faces) {
		const skin = length(cross(sub(b, a), sub(c, a))) / 2;
		area += skin;
		inside += dot(a, cross(b, c)) / 6;
		for (let k = 0; k < 3; k++) {
			least[k] = Math.min(least[k]!, a[k]!, b[k]!, c[k]!);
			most[k] = Math.max(most[k]!, a[k]!, b[k]!, c[k]!);
			middle[k]! += ((a[k]! + b[k]! + c[k]!) / 3) * skin;
		}
		const { color, rough, metal, hides, thin, lit } = own;
		for (const [k, v] of [rough, metal, hides, +thin, +lit].entries())
			made[3 + k]! += v * skin;
		const seen: readonly (readonly [Rgb, number, number])[] =
			typeof color === "function"
				? LOOKED.map(([q, r]) => [color(q, r), q, r])
				: [[color, 1 / 3, 1 / 3]];
		for (const [rgb, q, r] of seen)
			for (let n = 0; n < 3; n++) {
				const much = (rgb[n]! * skin) / seen.length;
				made[n]! += much;
				for (let k = 0; k < 3; k++)
					colours[n * 3 + k]! +=
						much * (a[k]! * (1 - q - r) + b[k]! * q + c[k]! * r);
			}
	}
	const each = (all: readonly number[]) => all.map((v) => v / area);
	return {
		area,
		/** Less than 0, if it looks inwards. */
		inside: inside / area,
		box: [...least, ...most],
		middle: each(middle),
		made: each(made),
		colours: each(colours),
	};
}

type Told = ReturnType<typeof summed> & {
	faces: readonly Seen[];
	joints: { name: string; at: readonly number[]; turns: string }[];
};

/** A colour as a picture has it, from 0 to 1, as light has it. */
const lightOf = (v: number) =>
	v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
/** The colour at a place of a part, and at a place of its face, if it is a floor. */
function coloursOf({ stuff, washes, laid }: Part) {
	if (washes) {
		const at = colourAt(stuff, washes, albedoOf);
		return ([x, y]: V) => at(x, y);
	}
	const { surface } = laid ?? {};
	if (!surface || !(surface.laid || surface.plan || surface.line))
		return undefined;
	const at = seenAt(surface);
	return (_: V, [x, z]: readonly number[]) => {
		const [tone, light] = at(x!, z!);
		return stuffOf(laid!.tones[tone]!).colour.map((v) =>
			lightOf(Math.min(1, (v / 255) * light ** (1 / 2.2))),
		);
	};
}

function toldOfThing({ parts, joints = [] }: Thing): Told {
	const faces = [
		...(function* () {
			for (const part of parts) {
				const { shape, stuff, laid } = part;
				const { rough, metal, thin, lit, hides = 1 } = stuffOf(stuff);
				const { position, index, extra } = shape;
				const made = {
					color: albedoOf(stuff) as Rgb,
					rough: laid?.surface.rough ?? rough,
					metal: laid ? (laid.surface.metal ?? 0) : Number(Boolean(metal)),
					hides: laid ? 1 : hides,
					thin: Boolean(thin) && !laid,
					lit: Boolean(lit) && !laid,
				};
				const colours = coloursOf(part);
				const on = extra.on?.data;
				const at = (i: number): V => [
					position[index[i]! * 3]!,
					position[index[i]! * 3 + 1]!,
					position[index[i]! * 3 + 2]!,
				];
				for (let i = 0; i < index.length; i += 3)
					yield [
						at(i),
						at(i + 1),
						at(i + 2),
						colours
							? {
									...made,
									color: (q: number, r: number) => {
										const mixed = (of: (n: number) => readonly number[]) => {
											const [b, c] = [of(i + 1), of(i + 2)];
											return of(i).map(
												(v, k) => v * (1 - q - r) + b[k]! * q + c[k]! * r,
											);
										};
										return colours(
											mixed(at) as never as V,
											on
												? mixed((n) => {
														const from = index[n]! * 4;
														return [on[from]!, on[from + 1]!];
													})
												: [],
										);
									},
								}
							: made,
					] as const;
			}
		})(),
	];
	return {
		...summed(faces),
		faces,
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
			baseColorTexture?: {
				index: number;
				extensions: {
					KHR_texture_transform: { offset: number[]; scale: number[] };
				};
			};
			roughnessFactor: number;
			metallicFactor?: number;
		};
		doubleSided?: boolean;
		alphaMode?: string;
		extensions?: { KHR_materials_unlit?: object };
	}[];
	textures?: {
		sampler?: number;
		extensions: { EXT_texture_webp: { source: number } };
	}[];
	samplers?: { wrapS: number }[];
	images?: { bufferView: number }[];
	accessors: { bufferView: number; byteOffset?: number; count: number }[];
	bufferViews: {
		byteOffset?: number;
		byteLength: number;
		extensions?: {
			KHR_meshopt_compression: View & { count: number; mode: string };
		};
	}[];
};

async function toldOfFile(bytes: Uint8Array): Promise<Told> {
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
	const pictures = await Promise.all(
		(file.images ?? []).map(async ({ bufferView }) => {
			const { byteOffset = 0, byteLength } = file.bufferViews[bufferView]!;
			const from = 28 + long + byteOffset;
			return sharp(Buffer.from(bytes.subarray(from, from + byteLength)))
				.removeAlpha()
				.raw()
				.toBuffer({ resolveWithObject: true });
		}),
	);
	/** The colour of a material's picture at a place that its corners tell. */
	const pictureOf = (material: number) => {
		const { baseColorTexture: own } =
			file.materials[material]!.pbrMetallicRoughness;
		if (!own) return undefined;
		const { sampler, extensions } = file.textures![own.index]!;
		const { data, info } = pictures[extensions.EXT_texture_webp.source]!;
		const isMirrored =
			sampler !== undefined && file.samplers![sampler]!.wrapS === 33648;
		const { offset, scale } = own.extensions.KHR_texture_transform;
		return (at: readonly number[]) => {
			const [x, y] = [info.width, info.height].map((many, k) => {
				const v = at[k]! * scale[k]! + offset[k]!;
				const on = isMirrored ? 1 - Math.abs((Math.abs(v) % 2) - 1) : v;
				return Math.min(many - 1, Math.max(0, Math.floor(on * many)));
			}) as [number, number];
			return [0, 1, 2].map((k) =>
				lightOf(data[(y * info.width + x) * 3 + k]! / 255),
			);
		};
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
		const isTurned = grown[0] * grown[1] * grown[2] < 0;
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
			const { pbrMetallicRoughness, doubleSided, alphaMode, extensions } =
				file.materials[material]!;
			const {
				baseColorFactor = [1, 1, 1, 1],
				roughnessFactor,
				metallicFactor = 1,
			} = pbrMetallicRoughness;
			const picture = pictureOf(material);
			const lies = picture && read(attributes.TEXCOORD_0!);
			const [places, faces] = [read(attributes.POSITION!), read(indices)];
			const tints =
				attributes.COLOR_0 === undefined ? undefined : read(attributes.COLOR_0);
			for (let t = 0; t < file.accessors[indices]!.count; t += 3) {
				// (Turned over, it would look the other way: a reader goes round it backwards then.)
				const corners = (isTurned ? [0, 2, 1] : [0, 1, 2]).map((n) => {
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
						color: picture
							? (q: number, r: number) => {
									const [a, b, c] = corners.map((corner) => {
										const { view, at } = lies!(corner);
										return [0, 2].map((k) => view.getInt16(at + k, true));
									}) as [number[], number[], number[]];
									return picture(
										a.map((v, k) => v * (1 - q - r) + b[k]! * q + c[k]! * r),
									);
								}
							: [0, 1, 2].map(
									(k) =>
										baseColorFactor[k]! *
										(tint ? tint.view.getUint8(tint.at + k) / 255 : 1),
								),
						rough: roughnessFactor,
						metal: metallicFactor,
						hides: alphaMode === "BLEND" ? baseColorFactor[3]! : 1,
						thin: Boolean(doubleSided),
						lit: Boolean(extensions?.KHR_materials_unlit),
					},
				] as const;
			}
		}
		for (const child of node.children ?? []) yield* facesOf(child, grown, at);
	}
	const all = [...facesOf(0, [1, 1, 1], [0, 0, 0])];
	return { ...summed(all), faces: all, joints };
}

/** How far a small file may be off: what is thin is a step thinner there, or thicker, and a picture is packed. Of places, as a share of the longest side. */
const LOOSE = {
	area: 0.04,
	inside: 0.0005,
	box: 0.001,
	middle: 0.002,
	color: 0.02,
	stuff: 0.005,
	colours: 0.002,
	joints: 0.001,
	/** Of what lies closely over something else, the share that is no longer over it. */
	sunken: 0.02,
} as const;
/** Two things are looked at together if they are as close as that, as a share of the longest side, and not if it is less than that: they are one then. */
const [NEAR, LEAST] = [1 / 300, 1e-5];
const layered = ({ faces }: Told) =>
	faces.map(([a, b, c, { color, hides, thin }]) => ({
		at: [a, b, c] as const,
		color: typeof color === "function" ? PICTURED : [...color, hides],
		thin,
	}));
/** How much of what is on top of something else in one is under it in the other. */
function sunkenIn(was: Told, now: Told, long: number) {
	const near = NEAR * long;
	const layers = layersOf(layered(now), long, { least: long * 1e-4, near });
	const all = layers.reduce((sum, { skin }) => sum + skin, 0);
	const least = LEAST * long;
	return all && sunken(layers, layered(was), long, { least, near }) / all;
}
const farthest = (a: readonly number[], b: readonly number[]) =>
	Math.max(0, ...a.map((it, i) => Math.abs(it - b[i]!)));
/** In what a file is not as the thing is made now. */
export async function changed(thing: Thing, bytes: Uint8Array) {
	const [was, now] = [await toldOfFile(bytes), toldOfThing(thing)];
	const long = Math.max(...thing.size);
	const named = ({ joints }: Told) =>
		joints.map(({ name, turns }) => name + turns).join();
	if (named(was) !== named(now)) return ["joints"];
	const placesOf = ({ joints }: Told) => joints.flatMap(({ at }) => at);
	const off: Record<keyof typeof LOOSE, number> = {
		area: Math.abs(was.area / now.area - 1),
		inside: Math.abs(was.inside - now.inside) / long,
		box: farthest(was.box, now.box) / long,
		middle: farthest(was.middle, now.middle) / long,
		color: farthest(was.made.slice(0, 3), now.made.slice(0, 3)),
		stuff: farthest(was.made.slice(3), now.made.slice(3)),
		colours: farthest(was.colours, now.colours) / long,
		joints: farthest(placesOf(was), placesOf(now)) / long,
		sunken: sunkenIn(was, now, long),
	};
	return (Object.keys(LOOSE) as (keyof typeof LOOSE)[])
		.filter((what) => !(off[what] <= LOOSE[what]))
		.map((what) => `${what}: ${off[what].toFixed(4)} off`);
}
