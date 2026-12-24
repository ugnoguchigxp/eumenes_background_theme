/**
 * Writes a baked thing as a GLB that any program reads: three.js' and Blender's own materials, its pattern
 * in pictures.
 */
import { Document, Logger, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTTextureWebP } from "@gltf-transform/extensions";
import { dedup, prune, quantize, weld } from "@gltf-transform/functions";
import sharp from "sharp";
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

/** The pictures as they go into a file. */
async function pressed(baked: Baked, detail: number) {
	const drawn = (called: "colour" | "normal" | "made" | "glow", quality = 80) =>
		lighter(unpacked(baked[called]!), detail, quality);
	const { colour, mask, soft } = baked;
	const [seen, normal, made, glow] = await Promise.all([
		mask
			? clearAt(unpacked(colour), unpacked(mask), soft, detail)
			: drawn("colour"),
		drawn("normal"),
		drawn("made", 65),
		baked.glow ? drawn("glow") : undefined,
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

/** The file of `pieces`. Their pictures go into it at `detail` of the width they were baked at, over 0 and up to 1. */
export async function standard(
	name: string,
	pieces: readonly Piece[],
	detail: number,
) {
	const doc = new Document().setLogger(said);
	doc.createExtension(EXTTextureWebP).setRequired(true);
	const buffer = doc.createBuffer();
	const scene = doc.createScene(name);
	const written = await Promise.all(
		pieces.map(({ pictures }) => pressed(pictures, detail)),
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
			.setNormalTexture(picture("normal", files.normal))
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
		const list = (type: "VEC2" | "VEC3" | "VEC4", array: Shape["position"]) =>
			doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
		const primitive = doc
			.createPrimitive()
			.setMaterial(material)
			.setAttribute("POSITION", list("VEC3", shape.position))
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
		scene.addChild(
			doc
				.createNode(name)
				.setMesh(doc.createMesh(name).addPrimitive(primitive)),
		);
	}
	await doc.transform(
		weld(),
		dedup(),
		prune(),
		quantize({
			quantizePosition: 14,
			quantizeTexcoord: 14,
			quantizeNormal: 10,
		}),
	);
	return new NodeIO().registerExtensions(ALL_EXTENSIONS).writeBinary(doc);
}
