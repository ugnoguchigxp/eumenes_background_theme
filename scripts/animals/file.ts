/**
 * Exports a parametric quadruped as a single compressed GLB file with:
 *   - 45-bone skeleton (41 deform + 4 ground-contact toe reference nodes)
 *   - Skinned body + eyes + horns + fur Pieces
 *   - WebP procedural coat texture (512x512, non-overlapping UV)
 *   - Baked 2-step cel shade + size-adaptive inside-out outline shell (omitted with `--plain`)
 *   - All 6 animation clips (`idle`, `walk`, `trot`, `run`, `sit`, `graze`) with `extras.speed`
 *   - KHR_materials_unlit (default), KHR_mesh_quantization, EXT_texture_webp
 */
import { Document, WebIO } from "@gltf-transform/core";
import {
	EXTTextureWebP,
	KHRMaterialsUnlit,
	KHRMeshQuantization,
} from "@gltf-transform/extensions";
import { dedup, prune, quantize } from "@gltf-transform/functions";
import { Quaternion } from "three";
import type { MadeAnimal } from "./animal";
import type { AnimalBank } from "./model";
import { buildAllMotions } from "./motion";
import { paintAnimalTexture } from "./paint";
import { BONE_COUNT, BONE_NAMES, BONE_PARENTS } from "./rig";
import { outlineWidthFor } from "./toon";

function toWebpBytes(
	rgba: Uint8ClampedArray,
	width: number,
	height: number,
	quality = 0.88,
): Promise<Uint8Array> {
	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;
	const ctx = canvas.getContext("2d")!;
	ctx.putImageData(
		new ImageData(new Uint8ClampedArray(rgba), width, height),
		0,
		0,
	);
	return new Promise((resolve, reject) => {
		canvas.toBlob(
			async (blob) => {
				if (!blob) return reject(new Error("WebP encode failed"));
				resolve(new Uint8Array(await blob.arrayBuffer()));
			},
			"image/webp",
			quality,
		);
	});
}

function drawArtToWebp(
	art: {
		width: number;
		height: number;
		draw: (ctx: CanvasRenderingContext2D) => void;
	},
	quality = 0.85,
): Promise<Uint8Array> {
	const canvas = document.createElement("canvas");
	canvas.width = art.width;
	canvas.height = art.height;
	const ctx = canvas.getContext("2d")!;
	art.draw(ctx);
	return new Promise((resolve, reject) => {
		canvas.toBlob(
			async (blob) => {
				if (!blob) return reject(new Error("Art WebP encode failed"));
				resolve(new Uint8Array(await blob.arrayBuffer()));
			},
			"image/webp",
			quality,
		);
	});
}

function eulerXYZToQuat([rx, ry, rz]: [number, number, number]): [
	number,
	number,
	number,
	number,
] {
	const cx = Math.cos(rx * 0.5);
	const sx = Math.sin(rx * 0.5);
	const cy = Math.cos(ry * 0.5);
	const sy = Math.sin(ry * 0.5);
	const cz = Math.cos(rz * 0.5);
	const sz = Math.sin(rz * 0.5);
	return [
		sx * cy * cz + cx * sy * sz,
		cx * sy * cz - sx * cy * sz,
		cx * cy * sz + sx * sy * cz,
		cx * cy * cz - sx * sy * sz,
	];
}

/** Light direction matching Three.js preview for baked 2-step cel shade. */
const LIGHT_DIR = [-0.42, 0.72, 0.55] as const;
const LIGHT_LEN = Math.hypot(LIGHT_DIR[0], LIGHT_DIR[1], LIGHT_DIR[2]);

function bakedCelColors(
	normal: Float32Array,
	plain: boolean,
): Float32Array | null {
	if (plain) return null;
	const n = normal.length / 3;
	const out = new Float32Array(n * 3);
	for (let v = 0; v < n; v++) {
		const nx = normal[v * 3]!;
		const ny = normal[v * 3 + 1]!;
		const nz = normal[v * 3 + 2]!;
		const ndl =
			(nx * LIGHT_DIR[0] + ny * LIGHT_DIR[1] + nz * LIGHT_DIR[2]) / LIGHT_LEN;
		const lit = ndl > 0.16;
		const r = lit ? 1.0 : 0.62;
		const g = lit ? 0.99 : 0.6;
		const b = lit ? 0.97 : 0.6;
		out[v * 3] = r;
		out[v * 3 + 1] = g;
		out[v * 3 + 2] = b;
	}
	return out;
}

function flipWinding(index: Uint32Array): Uint32Array {
	const out = new Uint32Array(index.length);
	for (let i = 0; i < index.length; i += 3) {
		out[i] = index[i]!;
		out[i + 1] = index[i + 2]!;
		out[i + 2] = index[i + 1]!;
	}
	return out;
}

function toUint16Joints(of: Uint8Array): Uint16Array {
	const out = new Uint16Array(of.length);
	for (let i = 0; i < of.length; i++) out[i] = of[i]!;
	return out;
}

function toFloatWeights(hold: Uint8Array): Float32Array {
	const out = new Float32Array(hold.length);
	for (let i = 0; i < hold.length; i += 4) {
		const sum = hold[i]! + hold[i + 1]! + hold[i + 2]! + hold[i + 3]!;
		const inv = sum > 0 ? 1 / sum : 1;
		out[i] = hold[i]! * inv;
		out[i + 1] = hold[i + 1]! * inv;
		out[i + 2] = hold[i + 2]! * inv;
		out[i + 3] = hold[i + 3]! * inv;
	}
	return out;
}

export async function exportAnimalGlb(
	bank: AnimalBank,
	animal: MadeAnimal,
	plain = false,
): Promise<Uint8Array> {
	const family = bank.families[animal.family];
	const doc = new Document();
	doc.createExtension(KHRMeshQuantization);
	doc.createExtension(EXTTextureWebP).setRequired(true);
	if (!plain) doc.createExtension(KHRMaterialsUnlit);

	const buffer = doc.createBuffer();
	const scene = doc.createScene(animal.species);
	const rootWrapper = doc.createNode("animal_root");
	scene.addChild(rootWrapper);

	// Build 45-bone node hierarchy (positions relative to parent head)
	const joints = BONE_NAMES.map((name, j) => {
		const node = doc.createNode(name);
		const p = BONE_PARENTS[j]!;
		if (p < 0) {
			node.setTranslation([
				animal.rest.head[j * 3]!,
				animal.rest.head[j * 3 + 1]!,
				animal.rest.head[j * 3 + 2]!,
			]);
		} else {
			node.setTranslation([
				animal.rest.head[j * 3]! - animal.rest.head[p * 3]!,
				animal.rest.head[j * 3 + 1]! - animal.rest.head[p * 3 + 1]!,
				animal.rest.head[j * 3 + 2]! - animal.rest.head[p * 3 + 2]!,
			]);
		}
		return node;
	});
	for (let j = 0; j < BONE_COUNT; j++) {
		const p = BONE_PARENTS[j]!;
		if (p < 0) rootWrapper.addChild(joints[j]!);
		else joints[p]!.addChild(joints[j]!);
	}

	// Inverse bind matrices (pure translation to -rest.head[j])
	const ibmData = new Float32Array(BONE_COUNT * 16);
	for (let j = 0; j < BONE_COUNT; j++) {
		const o = j * 16;
		ibmData[o] = 1;
		ibmData[o + 5] = 1;
		ibmData[o + 10] = 1;
		ibmData[o + 15] = 1;
		ibmData[o + 12] = -animal.rest.head[j * 3]!;
		ibmData[o + 13] = -animal.rest.head[j * 3 + 1]!;
		ibmData[o + 14] = -animal.rest.head[j * 3 + 2]!;
	}
	const skin = doc.createSkin("quadruped_skin");
	skin.setInverseBindMatrices(
		doc
			.createAccessor("ibm")
			.setType("MAT4")
			.setArray(ibmData)
			.setBuffer(buffer),
	);
	for (const node of joints) skin.addJoint(node);

	// Paint coat WebP texture
	const lenZ = Math.max(
		0.2,
		animal.rest.tail[8 * 3 + 2]! - animal.rest.head[1 * 3 + 2]!,
	);
	const rgba = paintAnimalTexture(
		family,
		animal.settled,
		lenZ / animal.shoulderHeight,
		512,
	);
	const webp = await toWebpBytes(rgba, 512, 512, 0.88);
	const coatTex = doc
		.createTexture("coat")
		.setImage(webp)
		.setMimeType("image/webp");

	const makeMaterial = (
		name: string,
		tex: ReturnType<typeof doc.createTexture> | null,
		baseColour?: [number, number, number, number],
		doubleSided = false,
	) => {
		const mat = doc
			.createMaterial(name)
			.setRoughnessFactor(0.92)
			.setMetallicFactor(0)
			.setDoubleSided(doubleSided);
		if (tex) mat.setBaseColorTexture(tex);
		if (baseColour) mat.setBaseColorFactor(baseColour);
		if (!plain) {
			mat.setExtension(
				"KHR_materials_unlit",
				doc.createExtension(KHRMaterialsUnlit).createUnlit(),
			);
		}
		return mat;
	};

	const coatMat = makeMaterial("coat_mat", coatTex);
	const outlineMat = !plain
		? makeMaterial("outline_mat", null, [0.23, 0.2, 0.17, 1.0])
		: null;
	if (outlineMat) {
		outlineMat.setDoubleSided(false);
	}

	const addSkinnedMesh = (
		name: string,
		at: Float32Array,
		normal: Float32Array,
		uv: Float32Array,
		index: Uint32Array,
		of: Uint8Array,
		hold: Uint8Array,
		material: ReturnType<typeof makeMaterial>,
		withOutline: boolean,
	) => {
		const mesh = doc.createMesh(name);
		const posAcc = doc
			.createAccessor()
			.setType("VEC3")
			.setArray(new Float32Array(at))
			.setBuffer(buffer);
		const nrmAcc = doc
			.createAccessor()
			.setType("VEC3")
			.setArray(new Float32Array(normal))
			.setBuffer(buffer);
		const uvAcc = doc
			.createAccessor()
			.setType("VEC2")
			.setArray(new Float32Array(uv))
			.setBuffer(buffer);
		const jntAcc = doc
			.createAccessor()
			.setType("VEC4")
			.setArray(new Uint16Array(toUint16Joints(of)))
			.setBuffer(buffer);
		const wtAcc = doc
			.createAccessor()
			.setType("VEC4")
			.setArray(new Float32Array(toFloatWeights(hold)))
			.setBuffer(buffer);
		const idxAcc = doc
			.createAccessor()
			.setType("SCALAR")
			.setArray(new Uint32Array(index))
			.setBuffer(buffer);

		const prim = doc
			.createPrimitive()
			.setAttribute("POSITION", posAcc)
			.setAttribute("NORMAL", nrmAcc)
			.setAttribute("TEXCOORD_0", uvAcc)
			.setAttribute("JOINTS_0", jntAcc)
			.setAttribute("WEIGHTS_0", wtAcc)
			.setIndices(idxAcc)
			.setMaterial(material);

		const baked = bakedCelColors(normal, plain);
		if (baked) {
			prim.setAttribute(
				"COLOR_0",
				doc
					.createAccessor()
					.setType("VEC3")
					.setArray(new Float32Array(baked))
					.setBuffer(buffer),
			);
		}
		mesh.addPrimitive(prim);

		if (withOutline && outlineMat) {
			const w = outlineWidthFor(animal.shoulderHeight);
			const outAt = new Float32Array(at.length);
			for (let i = 0; i < at.length; i++) outAt[i] = at[i]! + normal[i]! * w;
			const outPrim = doc
				.createPrimitive()
				.setAttribute(
					"POSITION",
					doc
						.createAccessor()
						.setType("VEC3")
						.setArray(outAt)
						.setBuffer(buffer),
				)
				.setAttribute("JOINTS_0", jntAcc)
				.setAttribute("WEIGHTS_0", wtAcc)
				.setIndices(
					doc
						.createAccessor()
						.setType("SCALAR")
						.setArray(new Uint32Array(flipWinding(index)))
						.setBuffer(buffer),
				)
				.setMaterial(outlineMat);
			mesh.addPrimitive(outPrim);
		}

		const node = doc.createNode(name).setMesh(mesh).setSkin(skin);
		rootWrapper.addChild(node);
	};

	// Combined skin + eyes mesh shares exact same coat WebP texture
	const bodyIndices = new Uint32Array(animal.skin.length + animal.eye.length);
	bodyIndices.set(animal.skin, 0);
	bodyIndices.set(animal.eye, animal.skin.length);
	addSkinnedMesh(
		"body",
		animal.at,
		animal.normal,
		animal.uv,
		bodyIndices,
		animal.of,
		animal.hold,
		coatMat,
		true,
	);

	// Attached Pieces (horns, mane, ruff, wool, beard, tail fluff, whiskers)
	for (const piece of animal.pieces) {
		const pWebp = await drawArtToWebp(piece.art, 0.85);
		const pTex = doc
			.createTexture(piece.name)
			.setImage(pWebp)
			.setMimeType("image/webp");
		const pMat = makeMaterial(
			`${piece.name}_mat`,
			pTex,
			undefined,
			!!piece.thin,
		);
		addSkinnedMesh(
			piece.name,
			piece.at,
			piece.normal,
			piece.uv,
			piece.index,
			piece.of,
			piece.hold,
			pMat,
			!piece.thin,
		);
	}

	// Animations (6 motions, all sampled densely at 24fps to avoid key-interp foot slip!)
	const motions = buildAllMotions(
		animal.rest,
		animal.family,
		animal.shoulderHeight,
	);
	const tmpQ = new Quaternion();
	for (const m of motions) {
		const anim = doc.createAnimation(m.name);
		anim.setExtras({
			speed: Number(m.speed.toFixed(4)),
			seconds: Number(m.seconds.toFixed(4)),
		});
		const fps = 24;
		const frames = Math.max(12, Math.round(m.seconds * fps));
		const times = new Float32Array(frames + 1);
		const rootTrans = new Float32Array((frames + 1) * 3);
		const activeBones = new Set<number>();
		const samples: ReturnType<typeof m.at>[] = [];
		for (let f = 0; f <= frames; f++) {
			const sec = (f / frames) * m.seconds;
			times[f] = sec;
			const st = m.at(sec);
			samples.push(st);
			rootTrans[f * 3] = animal.rest.head[0]!;
			rootTrans[f * 3 + 1] = animal.rest.head[1]! + st.rootOffsetY;
			rootTrans[f * 3 + 2] = animal.rest.head[2]!;
			for (const bStr of Object.keys(st.rotations)) {
				activeBones.add(Number(bStr));
			}
		}
		const timeAcc = doc
			.createAccessor()
			.setType("SCALAR")
			.setArray(times)
			.setBuffer(buffer);

		// Root Y translation track
		const rtSampler = doc
			.createAnimationSampler()
			.setInput(timeAcc)
			.setOutput(
				doc
					.createAccessor()
					.setType("VEC3")
					.setArray(rootTrans)
					.setBuffer(buffer),
			)
			.setInterpolation("LINEAR");
		anim.addSampler(rtSampler);
		anim.addChannel(
			doc
				.createAnimationChannel()
				.setTargetNode(joints[0]!)
				.setTargetPath("translation")
				.setSampler(rtSampler),
		);

		for (const j of activeBones) {
			const quats = new Float32Array((frames + 1) * 4);
			for (let f = 0; f <= frames; f++) {
				const r = samples[f]!.rotations[j] ?? [0, 0, 0];
				const q = eulerXYZToQuat(r);
				tmpQ.set(q[0], q[1], q[2], q[3]).normalize();
				quats[f * 4] = tmpQ.x;
				quats[f * 4 + 1] = tmpQ.y;
				quats[f * 4 + 2] = tmpQ.z;
				quats[f * 4 + 3] = tmpQ.w;
			}
			const qSampler = doc
				.createAnimationSampler()
				.setInput(timeAcc)
				.setOutput(
					doc
						.createAccessor()
						.setType("VEC4")
						.setArray(quats)
						.setBuffer(buffer),
				)
				.setInterpolation("LINEAR");
			anim.addSampler(qSampler);
			anim.addChannel(
				doc
					.createAnimationChannel()
					.setTargetNode(joints[j]!)
					.setTargetPath("rotation")
					.setSampler(qSampler),
			);
		}
	}

	await doc.transform(dedup(), prune(), quantize());
	const io = new WebIO().registerExtensions([
		KHRMeshQuantization,
		KHRMaterialsUnlit,
		EXTTextureWebP,
	]);
	return io.writeBinary(doc);
}
