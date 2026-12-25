/**
 * Builds the props of the theatre that are modelled in Blender (./build.py), packs them small, checks them and puts them
 * where the stage reads them (src/props/modelled).
 *   bun scripts/stage-props/make.ts [<model>...]    no name: all of them; a wrong name: the names there are
 * What is made on the way goes to verification-reports/stage-props (not kept by git); a model with a fault stays there.
 * The .blend of each goes beside this file, to go on from. ./look.ts draws them as the stage does.
 */
import { copyFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { type Document, NodeIO } from "@gltf-transform/core";
import {
	EXTMeshoptCompression,
	EXTTextureWebP,
	KHRMeshQuantization,
} from "@gltf-transform/extensions";
import {
	getBounds,
	meshopt,
	prune,
	textureCompress,
	weld,
} from "@gltf-transform/functions";
import { validateBytes } from "gltf-validator";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import sharp from "sharp";
import { fileNames } from "../../src/props/modelled/load";
import { type Model, models } from "../../src/props/modelled/plans";
import { keep } from "../models/keep";
import { buildProps } from "../workshop";
import { pictures } from "./pictures";

const root = join(import.meta.dir, "../..");
const work = join(root, "verification-reports/stage-props");
const assets = join(root, "src/props/modelled/assets");
/** Bytes that a file may have at the most: a page carries all of those that its work asks for. */
const MOST = 90_000;
/** Metres that a model may be larger or smaller than ./plans.ts says. */
const LOOSE = 0.004;

const sizeOf = (document: Document) => {
	const { min, max } = getBounds(document.getRoot().listScenes()[0]!);
	return { min, size: max.map((it, i) => it - min[i]!) };
};
async function packed(name: string) {
	const io = new NodeIO()
		.registerExtensions([
			EXTMeshoptCompression,
			EXTTextureWebP,
			KHRMeshQuantization,
		])
		.registerDependencies({
			"meshopt.decoder": MeshoptDecoder,
			"meshopt.encoder": MeshoptEncoder,
		});
	const document = await io.read(join(work, `${name}.glb`));
	document.setLogger({
		debug() {},
		info() {},
		warn: console.warn,
		error: console.error,
	});
	const { min, size } = sizeOf(document);
	const faults: string[] = [];
	const most = (Object.entries(models) as [string, Model][]).find(
		([own]) => name === own || name.startsWith(`${own}-`),
	)![1].size;
	for (const [i, much] of size.entries())
		if (much > most[i]! + LOOSE)
			faults.push(`${much.toFixed(3)} along ${"xyz"[i]}, over ${most[i]}`);
	if (Math.abs(min[1]!) > LOOSE) faults.push(`its foot is at ${min[1]}`);
	await document.transform(
		weld(),
		prune({ keepAttributes: true }),
		textureCompress({ encoder: sharp, targetFormat: "webp", quality: 72 }),
		meshopt({ encoder: MeshoptEncoder, level: "high", quantizePosition: 13 }),
	);
	const bytes = await io.writeBinary(document);
	if (bytes.length > MOST) faults.push(`${bytes.length} bytes, over ${MOST}`);
	const { issues } = await validateBytes(bytes);
	for (const { severity, code, pointer } of issues.messages)
		if (severity === 0) faults.push(`${code} at ${pointer}`);
	const triangles = document
		.getRoot()
		.listMeshes()
		.flatMap((mesh) => mesh.listPrimitives())
		.reduce((sum, it) => sum + it.getIndices()!.getCount() / 3, 0);
	return { bytes, faults, triangles, size };
}

mkdirSync(work, { recursive: true });
const asked = process.argv.slice(2);
for (const name of asked)
	if (!(fileNames as string[]).includes(name))
		throw new Error(
			`no such model: ${name}; there are ${fileNames.join(", ")}`,
		);
const names = asked.length ? asked : fileNames;
await MeshoptEncoder.ready;
await Promise.all(names.map((name) => pictures[name]?.(work)));
await buildProps(join(import.meta.dir, "build.py"), work, ...names);
let bad = false;
for (const name of names) {
	const { bytes, faults, triangles, size } = await packed(name);
	console.log(
		`${name}: ${bytes.length} bytes, ${triangles} triangles, ${size.map((it) => it.toFixed(3)).join(" × ")} m`,
	);
	if (!keep(name, bytes, faults, { assets, aside: join(work, "faulty") })) {
		bad = true;
		continue;
	}
	copyFileSync(
		join(work, `${name}.blend`),
		join(import.meta.dir, `${name}.blend`),
	);
}
if (bad) process.exit(1);
