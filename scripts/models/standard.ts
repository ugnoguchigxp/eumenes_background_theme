/**
 * Writes a baked thing as a GLB that any program reads: three.js' and Blender's own materials, its pattern
 * in pictures.
 */
import { Document, Logger, NodeIO, type Node } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTTextureWebP } from "@gltf-transform/extensions";
import { dedup, prune, quantize, weld } from "@gltf-transform/functions";
import sharp from "sharp";
import { sub, type V } from "../../src/parts/vector";
import type { Baked } from "./bake-page";
import { unpacked } from "./sent";
import type { Shape } from "./shape";

/** A picture at `detail` of its width. */
async function drawnIn(file: Uint8Array, detail: number) {
	const { width } = await sharp(file).metadata();
	return sharp(file).resize(Math.round(width * detail));
}

/** The same as a file, pressed harder than it was; at 1 it stays as it was baked. */
async function lighter(file: Uint8Array, detail: number, quality: number) {
	if (detail === 1) return file;
	const drawn = await drawnIn(file, detail);
	return new Uint8Array(await drawn.webp({ quality, effort: 6 }).toBuffer());
}

/** The colours with what is cut out left clear: the pictures come out of the page apart, for a canvas forgets a clear place's colour. */
async function clearAt(
	colour: Uint8Array,
	mask: Uint8Array,
	soft: boolean,
	detail: number,
) {
	const raw = async (file: Uint8Array) =>
		(await drawnIn(file, detail))
			.ensureAlpha()
			.raw()
			.toBuffer({ resolveWithObject: true });
	const [seen, there] = await Promise.all([raw(colour), raw(mask)]);
	const { width, height } = seen.info;
	for (let i = 0; i < seen.data.length; i += 4)
		seen.data[i + 3] = soft ? there.data[i]! : there.data[i]! > 127 ? 255 : 0;
	return new Uint8Array(
		await sharp(seen.data, { raw: { width, height, channels: 4 } })
			.webp({
				quality: detail === 1 ? 85 : 80,
				alphaQuality: soft ? 40 : 100,
				exact: true,
			})
			.toBuffer(),
	);
}

/** What the library warns of, but for what is meant to be: places on pictures that lie side by side go beyond 0 and 1, and are left as they are. */
const said = new Logger(Logger.Verbosity.WARN);
said.warn = (text) => {
	if (!text.startsWith("quantize: Skipping TEXCOORD_0")) console.warn(text);
};

/**
 * The shares of the width they were baked at that pictures go into a file at, over 0 and up to 1. Without `normal`
 * its picture is left out: then the faces are as smooth as their corners say. `quality`: that of the colours, 80 if
 * not given; it goes for nothing where they are left as they were baked, or where something is cut out of them.
 */
export type Detail = {
	colour: number;
	made: number;
	normal?: number;
	quality?: number;
};

/** The pictures as they go into a file. */
async function pressed(baked: Baked, detail: Detail) {
	const drawn = (
		called: "colour" | "normal" | "made" | "glow",
		share: number,
		quality = 80,
	) => lighter(unpacked(baked[called]!), share, quality);
	const { colour, mask, soft } = baked;
	const [seen, normal, made, glow] = await Promise.all([
		mask
			? clearAt(unpacked(colour), unpacked(mask), soft, detail.colour)
			: drawn("colour", detail.colour, detail.quality),
		detail.normal ? drawn("normal", detail.normal) : undefined,
		drawn("made", detail.made, 65),
		baked.glow ? drawn("glow", detail.colour) : undefined,
	]);
	return { colour: seen, normal, made, glow };
}

/** One thing in a file, in a material of its own; both are called `name`. */
export type Piece = {
	name: string;
	/**
	 * `uv` are places on `pictures`, which lie side by side beyond 0 and 1. What is in `extra.tint`, three numbers a corner or four, is laid over them:
	 * colours in linear light, and how much is there.
	 */
	shape: Shape;
	pictures: Baked;
	/** One sees through it, as far as `tint` says. */
	clear?: boolean;
	/** What is less there than this is cut away; a half if not given. */
	cutoff?: number;
};

/**
 * A place that a part of the thing turns about or slides from: a node of its own, for a program to move. The piece
 * called as it is hangs on it; without one it is a place to hang something on.
 */
export type Joint = {
	name: string;
	/** Metres, where the thing stands as its shapes are given. */
	at: V;
	/** The joint it goes along with, which comes before it. */
	on?: string;
};

/**
 * The file of `pieces`. A number for `detail` goes for all their pictures alike.
 * All shapes are given as the thing stands, those that hang on one of `joints` too. `ways`: the bits the way a
 * corner faces is told in; with 8 a corner weighs a fifth less, and is up to half a degree off.
 */
export async function standard(
	name: string,
	pieces: readonly Piece[],
	detail: number | Detail,
	joints: readonly Joint[] = [],
	ways = 10,
) {
	const doc = new Document().setLogger(said);
	doc.createExtension(EXTTextureWebP).setRequired(true);
	const buffer = doc.createBuffer();
	// (three.js names the scene first, and a joint of the same name then something else.)
	const scene = doc.createScene(joints.length ? "" : name);
	const hung = new Map<string, { at: V; node: Node }>();
	for (const { name, at, on } of joints) {
		if (hung.has(name)) throw new Error(`two joints are called ${name}`);
		const from = on === undefined ? undefined : hung.get(on);
		if (on !== undefined && !from)
			throw new Error(`${name} hangs on ${on}, which does not come before it`);
		const node = doc
			.createNode(name)
			.setTranslation([...(from ? sub(at, from.at) : at)]);
		(from?.node ?? scene).addChild(node);
		hung.set(name, { at, node });
	}
	const written = await Promise.all(
		pieces.map(({ pictures }) =>
			pressed(
				pictures,
				typeof detail === "number"
					? { colour: detail, made: detail, normal: detail }
					: detail,
			),
		),
	);
	for (const [
		i,
		{ name, shape, pictures, clear, cutoff = 0.5 },
	] of pieces.entries()) {
		const files = written[i]!;
		const picture = (called: string, file: Uint8Array) =>
			doc
				.createTexture(`${name}-${called}`)
				.setMimeType("image/webp")
				.setImage(new Uint8Array(file));
		const made = picture("made", files.made);
		const material = doc
			.createMaterial(name)
			.setBaseColorTexture(picture("colour", files.colour))
			.setNormalTexture(files.normal ? picture("normal", files.normal) : null)
			.setOcclusionTexture(made)
			.setMetallicRoughnessTexture(made)
			.setRoughnessFactor(1)
			.setMetallicFactor(1);
		if (clear) material.setAlphaMode("BLEND");
		else if (pictures.mask)
			material.setAlphaMode("MASK").setAlphaCutoff(cutoff);
		if (files.glow)
			material
				.setEmissiveTexture(picture("glow", files.glow))
				.setEmissiveFactor([1, 1, 1]);
		const joint = hung.get(name);
		const position = joint
			? shape.position.map((v, k) => v - joint.at[k % 3]!)
			: shape.position;
		const list = (type: "VEC2" | "VEC3" | "VEC4", array: Shape["position"]) =>
			doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
		const primitive = doc
			.createPrimitive()
			.setMaterial(material)
			.setAttribute("POSITION", list("VEC3", position))
			.setAttribute("NORMAL", list("VEC3", shape.normal))
			.setAttribute("TEXCOORD_0", list("VEC2", shape.uv!))
			.setIndices(
				doc
					.createAccessor()
					.setType("SCALAR")
					.setArray(shape.index)
					.setBuffer(buffer),
			);
		const { tint } = shape.extra;
		if (tint)
			primitive.setAttribute(
				"COLOR_0",
				list(tint.size === 4 ? "VEC4" : "VEC3", tint.data),
			);
		// (What makes a file small moves the node a shape is on: a joint has to stay where it is.)
		(joint?.node ?? scene).addChild(
			doc
				.createNode(joint ? `${name}-shape` : name)
				.setMesh(doc.createMesh(name).addPrimitive(primitive)),
		);
	}
	await doc.transform(
		weld(),
		dedup(),
		prune({ keepLeaves: joints.length > 0 }),
		quantize({
			quantizePosition: 14,
			quantizeTexcoord: 14,
			quantizeNormal: ways,
		}),
	);
	return new NodeIO().registerExtensions(ALL_EXTENSIONS).writeBinary(doc);
}
