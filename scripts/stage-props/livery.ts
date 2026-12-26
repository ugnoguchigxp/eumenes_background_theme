/**
 * Paints the airliner (../../src/props/modelled/livery.ts), whose model is plain.
 *   bun scripts/stage-props/livery.ts                         which values there are
 *   bun scripts/stage-props/livery.ts page                    one HTML to try them on by hand: it opens without a server
 *   bun scripts/stage-props/livery.ts --<value>=<number or word>... [--does=<lands or flies>]
 *                                                             the airliner alone, painted so and as large as a real one, as a
 *                                                             GLB that any program reads
 * All go to verification-reports/stage-props (not kept by git). No Blender and no server is needed.
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { type Document, getBounds, Logger, NodeIO } from "@gltf-transform/core";
import {
	EXTMeshoptCompression,
	EXTTextureWebP,
	KHRMeshQuantization,
} from "@gltf-transform/extensions";
import { dequantize, prune } from "@gltf-transform/functions";
import { MeshoptDecoder } from "meshoptimizer";
import sharp from "sharp";
import { Color } from "three";
import { choiceOf, understood, type Values } from "../../src/algorithms/values";
import { livery, liveryOf } from "../../src/props/modelled/livery";
import { fileOf, models } from "../../src/props/modelled/plans";
import { faultsOfFile } from "../models/check";
import { carried } from "../play/worker";

const root = join(import.meta.dir, "../..");
const out = join(root, "verification-reports/stage-props");
/** How long it is on a stage, as jetliner.py has it, and how long a real one is. */
const [LONG, REAL] = [4.75, 2702 * 0.0254];

export async function liveryPage() {
	const [built, text, style] = await Promise.all([
		Bun.build({
			entrypoints: [join(import.meta.dir, "livery-page.ts")],
			target: "browser",
			minify: true,
		}),
		Bun.file(join(import.meta.dir, "livery-page.html")).text(),
		Bun.file(join(root, "scripts/trying/page.css")).text(),
	]);
	const code = await built.outputs[0]!.text();
	// (No other model is shown.)
	const others = [...code.matchAll(/"\.\/assets\/([\w-]+\.glb)[?"]/g)]
		.map(([, name]) => name!)
		.filter((name) => !name.startsWith("jetliner-"));
	const all: Record<string, string> = {
		"/*style*/": style,
		"/*worker*/": await carried(root, code, others),
		"/*code*/": code.replaceAll("</script", "<\\/script"),
	};
	return text.replace(/\/\*\w+\*\//g, (sign) => all[sign] ?? sign);
}

/** It alone, painted, level, its wheels on the ground, in metres of a real one. */
export async function paintedAirliner(
	asked: Readonly<Record<string, unknown>>,
): Promise<Uint8Array> {
	const io = new NodeIO()
		.registerExtensions([
			EXTMeshoptCompression,
			EXTTextureWebP,
			KHRMeshQuantization,
		])
		.registerDependencies({ "meshopt.decoder": MeshoptDecoder });
	const document: Document = await io.read(
		join(root, `src/props/modelled/assets/${fileOf("jetliner", asked)}.glb`),
	);
	document.setLogger(new Logger(Logger.Verbosity.WARN));
	const gltf = document.getRoot();
	const scene = gltf.listScenes()[0]!;
	const stands = document.createNode("airliner-real-size");
	for (const node of scene.listChildren())
		// (It was made level, and then turned aside and its nose up: that turn is all that its node has.)
		if (node.getName() === "airliner")
			stands.addChild(node.setRotation([0, 0, 0, 1]));
		else node.dispose();
	const large = REAL / LONG;
	stands.setScale([large, large, large]);
	scene.addChild(stands);
	const { min, max } = getBounds(scene);
	stands.setTranslation([
		-(min[0]! + max[0]!) / 2,
		-min[1]!,
		-(min[2]! + max[2]!) / 2,
	]);
	const { pictures, colours } = liveryOf(asked);
	const webp = document.createExtension(EXTTextureWebP).setRequired(true);
	for (const material of gltf.listMaterials()) {
		const name = material.getName();
		const picture = Object.entries(pictures).find(([it]) => it === name)?.[1];
		if (picture) {
			const { data, width, height } = picture;
			const image = await sharp(data, { raw: { width, height, channels: 4 } })
				.webp({ quality: 90 })
				.toBuffer();
			const texture = document
				.createTexture(name)
				.setMimeType("image/webp")
				.setImage(new Uint8Array(image));
			material.setBaseColorTexture(texture).setBaseColorFactor([1, 1, 1, 1]);
		}
		const rgb = Object.entries(colours).find(([it]) => it === name)?.[1];
		if (rgb) {
			const { r, g, b } = new Color().setRGB(...rgb, "srgb");
			material.setBaseColorFactor([r, g, b, 1]);
		}
	}
	if (!gltf.listTextures().length) webp.dispose();
	await document.transform(dequantize(), prune({ keepAttributes: true }));
	for (const used of gltf.listExtensionsUsed())
		if (used instanceof EXTMeshoptCompression) used.dispose();
	return io.writeBinary(document);
}

if (import.meta.main) {
	const args = process.argv.slice(2);
	const { of } = models.jetliner;
	const values: Values = { [of.name]: of, ...livery };
	if (!args.length) {
		for (const [name, own] of Object.entries(values))
			console.log(`--${name}=${own.usual} (${choiceOf(own)}): ${own.means}`);
		process.exit();
	}
	mkdirSync(out, { recursive: true });
	if (args[0] === "page") {
		const to = join(out, "livery.html");
		await Bun.write(to, await liveryPage());
		console.log(to);
		process.exit();
	}
	const asked = Object.fromEntries(
		args.map((arg) => {
			const [, name, text = ""] = /^--([\w-]+)=(.+)$/.exec(arg) ?? [];
			if (!name) throw new Error(`not --<value>=<number or word>: ${arg}`);
			return [name, Number.isNaN(Number(text)) ? text : Number(text)];
		}),
	);
	understood(values, asked);
	await MeshoptDecoder.ready;
	const bytes = await paintedAirliner({ [of.name]: "lands", ...asked });
	const faults = await faultsOfFile(bytes);
	const to = join(out, "airliner.glb");
	await Bun.write(to, bytes);
	console.log(`${to}: ${bytes.length} bytes`);
	for (const fault of faults) console.error(fault);
	if (faults.length) process.exit(1);
}
