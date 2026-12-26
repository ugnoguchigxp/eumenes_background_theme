/**
 * Exports a parametric quadruped as a compact Web-ready GLB file:
 *   - 45-bone skeleton (41 deform + 4 ground-contact toe reference nodes)
 *   - MeshoptSimplifier vertex reduction + merged vertex-colored attachments
 *   - Single 512x512 WebP coat texture (eyes + stripes/markings + hooves)
 *   - Baked 2-step cel shade + combined simplified inside-out outline shell (omitted with `--plain`)
 *   - All 6 animation clips (`idle`, `walk`, `trot`, `run`, `sit`, `graze`) with `extras.speed`
 *     and Int16 quaternions (constant tracks collapsed to 2 keyframes)
 *   - Default: EXT_meshopt_compression + KHR_mesh_quantization + KHR_materials_unlit + EXT_texture_webp
 *   - `--plain`: standard glTF quantization without meshopt or unlit (Blender/plain tool friendly)
 */
import { Document, WebIO } from "@gltf-transform/core";
import {
	EXTMeshoptCompression,
	EXTTextureWebP,
	KHRMaterialsUnlit,
	KHRMeshQuantization,
} from "@gltf-transform/extensions";
import { dedup, meshopt, prune, quantize } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import { Quaternion } from "three";
import type { MadeAnimal } from "./animal";
import type { AnimalBank } from "./model";
import { buildAllMotions, type AnimalMotion } from "./motion";
import { paintAnimalTexture } from "./paint";
import { BONE_COUNT, BONE_NAMES, BONE_PARENTS } from "./rig";
import { ANIMAL_OUTLINE_COLOUR, outlineWidthFor } from "./toon";

function toWebpBytes(
	rgba: Uint8ClampedArray,
	width: number,
	height: number,
	quality = 0.78,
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

function srgbToLinear(c: number): number {
	return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function hexToLinearRgb(hex: string): [number, number, number] {
	const v = Number.parseInt(hex.slice(1), 16);
	return [
		srgbToLinear(((v >> 16) & 255) / 255),
		srgbToLinear(((v >> 8) & 255) / 255),
		srgbToLinear((v & 255) / 255),
	];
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

function celShadeFactor(
	nx: number,
	ny: number,
	nz: number,
): [number, number, number] {
	const ndl =
		(nx * LIGHT_DIR[0] + ny * LIGHT_DIR[1] + nz * LIGHT_DIR[2]) / LIGHT_LEN;
	return ndl > 0.16 ? [1.0, 0.99, 0.97] : [0.62, 0.6, 0.6];
}

/** Keep top `maxBones` influences per vertex, quantized to steps of 8 summing to 255. */
function cleanWeights(
	of: Uint8Array,
	hold: Uint8Array,
	maxBones = 2,
): { of: Uint8Array; hold: Uint8Array } {
	const nV = of.length / 4;
	const oOf = new Uint8Array(of.length);
	const oHold = new Uint8Array(hold.length);
	for (let v = 0; v < nV; v++) {
		const pairs: Array<[number, number]> = [];
		for (let k = 0; k < 4; k++) {
			const w = hold[v * 4 + k]!;
			if (w > 0) pairs.push([of[v * 4 + k]!, w]);
		}
		pairs.sort((a, b) => b[1] - a[1]);
		const kept = pairs.slice(0, maxBones);
		if (kept.length === 0) {
			oHold[v * 4] = 255;
			continue;
		}
		const sum = kept.reduce((s, p) => s + p[1], 0) || 1;
		let rem = 255;
		for (let k = 0; k < kept.length; k++) {
			const q =
				k === kept.length - 1
					? rem
					: Math.min(rem, Math.round((kept[k]![1] / sum) * 32) * 8);
			kept[k]![1] = q;
			rem -= q;
		}
		kept.sort((a, b) => a[0] - b[0]);
		for (let k = 0; k < kept.length; k++) {
			oOf[v * 4 + k] = kept[k]![0];
			oHold[v * 4 + k] = kept[k]![1];
		}
	}
	return { of: oOf, hold: oHold };
}

interface SimplifiedMesh {
	at: Float32Array;
	normal: Float32Array;
	uv: Float32Array | null;
	index: Uint16Array | Uint32Array;
	of: Uint8Array;
	hold: Uint8Array;
}

function simplifyIndices(
	at: Float32Array,
	normal: Float32Array,
	uv: Float32Array,
	index: Uint32Array,
	targetTris: number,
): Uint32Array {
	if (index.length / 3 <= targetTris) return new Uint32Array(index);
	const nV = at.length / 3;
	const attrs = new Float32Array(nV * 5);
	for (let v = 0; v < nV; v++) {
		attrs[v * 5] = uv[v * 2]!;
		attrs[v * 5 + 1] = uv[v * 2 + 1]!;
		attrs[v * 5 + 2] = normal[v * 3]!;
		attrs[v * 5 + 3] = normal[v * 3 + 1]!;
		attrs[v * 5 + 4] = normal[v * 3 + 2]!;
	}
	const target = Math.max(48, Math.floor(targetTris) * 3);
	const [rawIdx] = MeshoptSimplifier.simplifyWithAttributes(
		index,
		at,
		3,
		attrs,
		5,
		[1.5, 1.5, 0.4, 0.4, 0.4],
		null,
		target,
		0.018,
		["LockBorder", "Regularize"],
	);
	return rawIdx;
}

function reorderMeshData(
	at: Float32Array,
	normal: Float32Array,
	uv: Float32Array | null,
	rawIdx: Uint32Array,
	of: Uint8Array,
	hold: Uint8Array,
): SimplifiedMesh {
	const nV = at.length / 3;
	const [remap, outN] = MeshoptEncoder.reorderMesh(rawIdx, true, true);
	const compactIdx =
		outN <= 65535
			? new Uint16Array(rawIdx.length)
			: new Uint32Array(rawIdx.length);
	for (let i = 0; i < rawIdx.length; i++) compactIdx[i] = rawIdx[i]!;

	const oAt = new Float32Array(outN * 3);
	const oNrm = new Float32Array(outN * 3);
	const oUv = uv ? new Float32Array(outN * 2) : null;
	const oOf = new Uint8Array(outN * 4);
	const oHold = new Uint8Array(outN * 4);
	const limit = Math.min(nV, remap.length);
	for (let v = 0; v < limit; v++) {
		const nv = remap[v]!;
		if (nv === 0xffffffff || nv >= outN) continue;
		oAt.set(at.subarray(v * 3, v * 3 + 3), nv * 3);
		oNrm.set(normal.subarray(v * 3, v * 3 + 3), nv * 3);
		if (uv && oUv) oUv.set(uv.subarray(v * 2, v * 2 + 2), nv * 2);
		oOf.set(of.subarray(v * 4, v * 4 + 4), nv * 4);
		oHold.set(hold.subarray(v * 4, v * 4 + 4), nv * 4);
	}
	const cw = cleanWeights(oOf, oHold, 2);
	return {
		at: oAt,
		normal: oNrm,
		uv: oUv,
		index: compactIdx,
		of: cw.of,
		hold: cw.hold,
	};
}

/** Reorders a procedural Piece without collapsing disconnected tines, locks, or puffs. */
function reorderPiece(
	at: Float32Array,
	normal: Float32Array,
	uv: Float32Array | null,
	index: Uint32Array,
	of: Uint8Array,
	hold: Uint8Array,
): SimplifiedMesh {
	return reorderMeshData(at, normal, uv, new Uint32Array(index), of, hold);
}

/** Strips redundant default fields from the GLB JSON chunk (matching scripts/birds/pack.ts). */
function slimGlb(glb: Uint8Array): Uint8Array {
	const view = new DataView(glb.buffer, glb.byteOffset, glb.byteLength);
	const jsonLen = view.getUint32(12, true);
	const jsonBytes = glb.subarray(20, 20 + jsonLen);
	const rest = glb.subarray(20 + jsonLen);
	const json = JSON.parse(new TextDecoder().decode(jsonBytes)) as {
		accessors?: Array<Record<string, unknown>>;
		bufferViews?: Array<{
			byteOffset?: number;
			extensions?: { EXT_meshopt_compression?: { byteOffset?: number } };
		}>;
		nodes?: Array<Record<string, unknown>>;
		animations?: Array<{
			samplers: Array<{
				input: number;
				output: number;
				interpolation?: string;
			}>;
			channels: Array<{ sampler: number }>;
		}>;
		meshes?: Array<{
			primitives: Array<{ attributes: Record<string, number>; mode?: number }>;
		}>;
	};

	// Preserve exact bounds for positions and clip times. Rounding only
	// the JSON mismatches the binary float samples in uncompressed GLBs.
	const keepMinMax = new Set<number>();
	for (const m of json.meshes ?? []) {
		for (const p of m.primitives) {
			if (p.attributes.POSITION !== undefined) {
				keepMinMax.add(p.attributes.POSITION);
			}
		}
	}
	for (const a of json.animations ?? []) {
		for (const s of a.samplers) keepMinMax.add(s.input);
	}
	for (let i = 0; i < (json.accessors?.length ?? 0); i++) {
		const a = json.accessors![i]!;
		if (!a.normalized) delete a.normalized;
		if (!a.byteOffset) delete a.byteOffset;
		if (!keepMinMax.has(i)) {
			delete a.min;
			delete a.max;
		}
	}
	for (const v of json.bufferViews ?? []) {
		if (!v.byteOffset) delete v.byteOffset;
		const m = v.extensions?.EXT_meshopt_compression;
		if (m && !m.byteOffset) delete m.byteOffset;
	}
	for (const node of json.nodes ?? []) {
		for (const k of ["translation", "rotation", "scale"]) {
			if (Array.isArray(node[k])) {
				node[k] = (node[k] as number[]).map((x) => Number(x.toFixed(4)));
			}
		}
	}
	for (const a of json.animations ?? []) {
		// Mirrored legs often have identical constant rotations in rest
		// poses. Accessors are already deduplicated. Share the matching
		// samplers as well, keeping a channel for each target bone.
		const ids = new Map<string, number>();
		const unique: typeof a.samplers = [];
		const remap = a.samplers.map((s) => {
			if (s.interpolation === "LINEAR") delete s.interpolation;
			const key = JSON.stringify(s);
			const found = ids.get(key);
			if (found !== undefined) return found;
			ids.set(key, unique.length);
			return unique.push(s) - 1;
		});
		for (const channel of a.channels) channel.sampler = remap[channel.sampler]!;
		a.samplers = unique;
	}
	for (const m of json.meshes ?? []) {
		for (const p of m.primitives) {
			if (p.mode === 4) delete p.mode;
		}
	}

	const rawText = new TextEncoder().encode(JSON.stringify(json));
	const pad = (4 - (rawText.length % 4)) % 4;
	const paddedLen = rawText.length + pad;
	const out = new Uint8Array(20 + paddedLen + rest.length);
	out.set(glb.subarray(0, 20), 0);
	const outView = new DataView(out.buffer);
	outView.setUint32(8, out.length, true);
	outView.setUint32(12, paddedLen, true);
	out.set(rawText, 20);
	for (let i = 0; i < pad; i++) out[20 + rawText.length + i] = 0x20;
	out.set(rest, 20 + paddedLen);
	return out;
}

export async function exportAnimalGlb(
	bank: AnimalBank,
	animal: MadeAnimal,
	plain = false,
	extra: readonly AnimalMotion<string>[] = [],
): Promise<Uint8Array> {
	await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
	const family = bank.families[animal.family];
	const doc = new Document();
	doc.createExtension(KHRMeshQuantization);
	doc.createExtension(EXTTextureWebP).setRequired(true);
	const unlitExt = !plain ? doc.createExtension(KHRMaterialsUnlit) : null;

	const buffer = doc.createBuffer();
	const scene = doc.createScene(animal.species);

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
		if (p < 0) scene.addChild(joints[j]!);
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
	skin.setSkeleton(joints[0]!);
	skin.setInverseBindMatrices(
		doc
			.createAccessor("ibm")
			.setType("MAT4")
			.setArray(ibmData)
			.setBuffer(buffer),
	);
	for (const node of joints) skin.addJoint(node);

	// Paint single 512x512 WebP coat texture (eyes + markings + nose/hooves/ears)
	const lenZ = Math.max(
		0.2,
		animal.rest.tail[8 * 3 + 2]! - animal.rest.head[1 * 3 + 2]!,
	);
	const texSize = 512;
	const rgba = paintAnimalTexture(
		family,
		animal.settled,
		lenZ / animal.shoulderHeight,
		texSize,
	);
	const webp = await toWebpBytes(rgba, texSize, texSize, plain ? 0.88 : 0.6);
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
		if (unlitExt) {
			mat.setExtension("KHR_materials_unlit", unlitExt.createUnlit());
		}
		return mat;
	};

	const coatMat = makeMaterial("coat_mat", coatTex);
	const attachMat = makeMaterial("attach_mat", null);
	const thinMat = makeMaterial("thin_mat", null, undefined, true);
	const outRgb = hexToLinearRgb(ANIMAL_OUTLINE_COLOUR);
	const outlineMat = !plain
		? makeMaterial("outline_mat", null, [outRgb[0], outRgb[1], outRgb[2], 1.0])
		: null;

	// Combined single mesh & node directly under scene (NODE_SKINNED_MESH_NON_ROOT = 0)
	const bodyMesh = doc.createMesh("body");

	// Primitive 1: simplify skin & eyes separately with Regularize (no cross-body slivers, crisp eyes)
	const skinSimpIdx = simplifyIndices(
		animal.at,
		animal.normal,
		animal.uv,
		animal.skin,
		plain ? 6000 : 1580,
	);
	const eyeSimpIdx = simplifyIndices(
		animal.at,
		animal.normal,
		animal.uv,
		animal.eye,
		240,
	);
	const bodyRawIdx = new Uint32Array(skinSimpIdx.length + eyeSimpIdx.length);
	bodyRawIdx.set(skinSimpIdx, 0);
	bodyRawIdx.set(eyeSimpIdx, skinSimpIdx.length);
	const bodySimp = reorderMeshData(
		animal.at,
		animal.normal,
		animal.uv,
		bodyRawIdx,
		animal.of,
		animal.hold,
	);
	const bodyPrim = doc
		.createPrimitive()
		.setAttribute(
			"POSITION",
			doc
				.createAccessor()
				.setType("VEC3")
				.setArray(new Float32Array(bodySimp.at))
				.setBuffer(buffer),
		)
		.setAttribute(
			"TEXCOORD_0",
			doc
				.createAccessor()
				.setType("VEC2")
				.setArray(new Float32Array(bodySimp.uv!))
				.setBuffer(buffer),
		)
		.setAttribute(
			"JOINTS_0",
			doc
				.createAccessor()
				.setType("VEC4")
				.setArray(new Uint8Array(bodySimp.of))
				.setBuffer(buffer),
		)
		.setAttribute(
			"WEIGHTS_0",
			doc
				.createAccessor()
				.setType("VEC4")
				.setArray(new Uint8Array(bodySimp.hold))
				.setNormalized(true)
				.setBuffer(buffer),
		)
		.setIndices(
			doc
				.createAccessor()
				.setType("SCALAR")
				.setArray(
					bodySimp.index instanceof Uint16Array
						? new Uint16Array(bodySimp.index)
						: new Uint32Array(bodySimp.index),
				)
				.setBuffer(buffer),
		)
		.setMaterial(coatMat);
	if (plain) {
		bodyPrim.setAttribute(
			"NORMAL",
			doc
				.createAccessor()
				.setType("VEC3")
				.setArray(new Float32Array(bodySimp.normal))
				.setBuffer(buffer),
		);
	} else {
		const nV = bodySimp.at.length / 3;
		const col = new Uint8Array(nV * 3);
		for (let v = 0; v < nV; v++) {
			const [cr, cg, cb] = celShadeFactor(
				bodySimp.normal[v * 3]!,
				bodySimp.normal[v * 3 + 1]!,
				bodySimp.normal[v * 3 + 2]!,
			);
			col[v * 3] = Math.round(cr * 255);
			col[v * 3 + 1] = Math.round(cg * 255);
			col[v * 3 + 2] = Math.round(cb * 255);
		}
		bodyPrim.setAttribute(
			"COLOR_0",
			doc
				.createAccessor()
				.setType("VEC3")
				.setArray(col)
				.setNormalized(true)
				.setBuffer(buffer),
		);
	}
	bodyMesh.addPrimitive(bodyPrim);

	// Collectors for merged vertex-colored pieces (solid vs thin) and combined outline
	interface MergedBuf {
		pos: number[];
		nrm: number[];
		col: number[];
		of: number[];
		hold: number[];
		idx: number[];
	}
	const solidBuf: MergedBuf = {
		pos: [],
		nrm: [],
		col: [],
		of: [],
		hold: [],
		idx: [],
	};
	const thinBuf: MergedBuf = {
		pos: [],
		nrm: [],
		col: [],
		of: [],
		hold: [],
		idx: [],
	};
	const outBuf: {
		pos: number[];
		of: number[];
		hold: number[];
		idx: number[];
	} = { pos: [], of: [], hold: [], idx: [] };

	const baseLineW = outlineWidthFor(animal.shoulderHeight);
	const pushOutline = (mesh: SimplifiedMesh, width: number) => {
		const baseV = outBuf.pos.length / 3;
		const nV = mesh.at.length / 3;
		for (let v = 0; v < nV; v++) {
			outBuf.pos.push(
				mesh.at[v * 3]! + mesh.normal[v * 3]! * width,
				mesh.at[v * 3 + 1]! + mesh.normal[v * 3 + 1]! * width,
				mesh.at[v * 3 + 2]! + mesh.normal[v * 3 + 2]! * width,
			);
			outBuf.of.push(
				mesh.of[v * 4]!,
				mesh.of[v * 4 + 1]!,
				mesh.of[v * 4 + 2]!,
				mesh.of[v * 4 + 3]!,
			);
			outBuf.hold.push(
				mesh.hold[v * 4]!,
				mesh.hold[v * 4 + 1]!,
				mesh.hold[v * 4 + 2]!,
				mesh.hold[v * 4 + 3]!,
			);
		}
		for (let i = 0; i < mesh.index.length; i += 3) {
			outBuf.idx.push(
				baseV + mesh.index[i]!,
				baseV + mesh.index[i + 2]!,
				baseV + mesh.index[i + 1]!,
			);
		}
	};

	if (outlineMat) {
		// Reuse simplified body mesh directly so silhouette matches with zero sliver bridges
		pushOutline(bodySimp, baseLineW);
	}

	const fallbackTop = hexToLinearRgb(animal.settled.coat.baseColour);
	const fallbackBot = hexToLinearRgb(animal.settled.coat.subColour);
	for (const piece of animal.pieces) {
		const spm = reorderPiece(
			piece.at,
			piece.normal,
			piece.uv,
			piece.index,
			piece.of,
			piece.hold,
		);
		const dst = piece.thin ? thinBuf : solidBuf;
		const baseV = dst.pos.length / 3;
		const topRgb = piece.gradient
			? hexToLinearRgb(piece.gradient[0])
			: fallbackTop;
		const botRgb = piece.gradient
			? hexToLinearRgb(piece.gradient[1])
			: fallbackBot;
		const nV = spm.at.length / 3;
		for (let v = 0; v < nV; v++) {
			dst.pos.push(spm.at[v * 3]!, spm.at[v * 3 + 1]!, spm.at[v * 3 + 2]!);
			dst.nrm.push(
				spm.normal[v * 3]!,
				spm.normal[v * 3 + 1]!,
				spm.normal[v * 3 + 2]!,
			);
			const t = spm.uv ? Math.max(0, Math.min(1, spm.uv[v * 2 + 1]!)) : 0.5;
			const r = topRgb[0] + (botRgb[0] - topRgb[0]) * t;
			const g = topRgb[1] + (botRgb[1] - topRgb[1]) * t;
			const b = topRgb[2] + (botRgb[2] - topRgb[2]) * t;
			if (plain) {
				dst.col.push(
					Math.round(Math.min(1, r) * 255),
					Math.round(Math.min(1, g) * 255),
					Math.round(Math.min(1, b) * 255),
				);
			} else {
				const [cr, cg, cb] = celShadeFactor(
					spm.normal[v * 3]!,
					spm.normal[v * 3 + 1]!,
					spm.normal[v * 3 + 2]!,
				);
				dst.col.push(
					Math.round(Math.min(1, r * cr) * 255),
					Math.round(Math.min(1, g * cg) * 255),
					Math.round(Math.min(1, b * cb) * 255),
				);
			}
			dst.of.push(
				spm.of[v * 4]!,
				spm.of[v * 4 + 1]!,
				spm.of[v * 4 + 2]!,
				spm.of[v * 4 + 3]!,
			);
			dst.hold.push(
				spm.hold[v * 4]!,
				spm.hold[v * 4 + 1]!,
				spm.hold[v * 4 + 2]!,
				spm.hold[v * 4 + 3]!,
			);
		}
		for (let i = 0; i < spm.index.length; i++)
			dst.idx.push(baseV + spm.index[i]!);

		const pScale = piece.thin ? 0 : (piece.outlineScale ?? 0.78);
		if (outlineMat && pScale > 0) {
			pushOutline(spm, baseLineW * pScale);
		}
	}

	const addMergedPrim = (
		mb: MergedBuf,
		mat: ReturnType<typeof makeMaterial>,
	) => {
		if (mb.idx.length === 0) return;
		const use16 = mb.pos.length / 3 <= 65535;
		const prim = doc
			.createPrimitive()
			.setAttribute(
				"POSITION",
				doc
					.createAccessor()
					.setType("VEC3")
					.setArray(new Float32Array(mb.pos))
					.setBuffer(buffer),
			)
			.setAttribute(
				"COLOR_0",
				doc
					.createAccessor()
					.setType("VEC3")
					.setArray(new Uint8Array(mb.col))
					.setNormalized(true)
					.setBuffer(buffer),
			)
			.setAttribute(
				"JOINTS_0",
				doc
					.createAccessor()
					.setType("VEC4")
					.setArray(new Uint8Array(mb.of))
					.setBuffer(buffer),
			)
			.setAttribute(
				"WEIGHTS_0",
				doc
					.createAccessor()
					.setType("VEC4")
					.setArray(new Uint8Array(mb.hold))
					.setNormalized(true)
					.setBuffer(buffer),
			)
			.setIndices(
				doc
					.createAccessor()
					.setType("SCALAR")
					.setArray(use16 ? new Uint16Array(mb.idx) : new Uint32Array(mb.idx))
					.setBuffer(buffer),
			)
			.setMaterial(mat);
		if (plain) {
			prim.setAttribute(
				"NORMAL",
				doc
					.createAccessor()
					.setType("VEC3")
					.setArray(new Float32Array(mb.nrm))
					.setBuffer(buffer),
			);
		}
		bodyMesh.addPrimitive(prim);
	};
	addMergedPrim(solidBuf, attachMat);
	addMergedPrim(thinBuf, thinMat);

	if (outlineMat && outBuf.idx.length > 0) {
		const use16 = outBuf.pos.length / 3 <= 65535;
		bodyMesh.addPrimitive(
			doc
				.createPrimitive()
				.setAttribute(
					"POSITION",
					doc
						.createAccessor()
						.setType("VEC3")
						.setArray(new Float32Array(outBuf.pos))
						.setBuffer(buffer),
				)
				.setAttribute(
					"JOINTS_0",
					doc
						.createAccessor()
						.setType("VEC4")
						.setArray(new Uint8Array(outBuf.of))
						.setBuffer(buffer),
				)
				.setAttribute(
					"WEIGHTS_0",
					doc
						.createAccessor()
						.setType("VEC4")
						.setArray(new Uint8Array(outBuf.hold))
						.setNormalized(true)
						.setBuffer(buffer),
				)
				.setIndices(
					doc
						.createAccessor()
						.setType("SCALAR")
						.setArray(
							use16 ? new Uint16Array(outBuf.idx) : new Uint32Array(outBuf.idx),
						)
						.setBuffer(buffer),
				)
				.setMaterial(outlineMat),
		);
	}

	scene.addChild(doc.createNode("body").setMesh(bodyMesh).setSkin(skin));

	// Animations: compact Int16 quaternions, walk sampled in eighths of its cycle / 14fps trot,run / 6fps idle,sit,graze
	const motions = buildAllMotions(
		animal.rest,
		animal.family,
		animal.shoulderHeight,
	);
	const tmpQ = new Quaternion();
	for (const m of [...motions, ...extra]) {
		const precise = m.name === "walk" || extra.includes(m);
		const anim = doc.createAnimation(m.name);
		anim.setExtras({
			speed: Number(m.speed.toFixed(4)),
			seconds: Number(m.seconds.toFixed(4)),
		});
		const frames = precise
			? 8 *
				Math.max(m.name === "walk" ? 2 : 4, Math.round((m.seconds * 30) / 8))
			: Math.max(6, Math.round(m.seconds * (m.speed > 0 ? 14 : 6)));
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
		const time2Acc = doc
			.createAccessor()
			.setType("SCALAR")
			.setArray(new Float32Array([0, m.seconds]))
			.setBuffer(buffer);

		// Avoid encoding dozens of identical samples for a stationary root.
		const fixedRoot = samples.every(
			(s) => s.rootOffsetY === samples[0]!.rootOffsetY,
		);
		// Root Y translation track
		const rtSampler = doc
			.createAnimationSampler()
			.setInput(fixedRoot ? time2Acc : timeAcc)
			.setOutput(
				doc
					.createAccessor()
					.setType("VEC3")
					.setArray(fixedRoot ? rootTrans.slice(0, 6) : rootTrans)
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
			const r0 = samples[0]!.rotations[j] ?? [0, 0, 0];
			let isConst = true;
			let maxAng = Math.hypot(r0[0], r0[1], r0[2]);
			for (let f = 1; f <= frames; f++) {
				const rf = samples[f]!.rotations[j] ?? [0, 0, 0];
				maxAng = Math.max(maxAng, Math.hypot(rf[0], rf[1], rf[2]));
				if (
					Math.abs(rf[0] - r0[0]) > 1e-3 ||
					Math.abs(rf[1] - r0[1]) > 1e-3 ||
					Math.abs(rf[2] - r0[2]) > 1e-3
				) {
					isConst = false;
				}
			}
			if (maxAng < (precise ? 0.002 : 0.02)) continue;

			if (isConst) {
				const q = eulerXYZToQuat(r0);
				tmpQ.set(q[0], q[1], q[2], q[3]).normalize();
				const qx = Math.round(tmpQ.x * 32767);
				const qy = Math.round(tmpQ.y * 32767);
				const qz = Math.round(tmpQ.z * 32767);
				const qw = Math.round(tmpQ.w * 32767);
				const qSampler = doc
					.createAnimationSampler()
					.setInput(time2Acc)
					.setOutput(
						doc
							.createAccessor()
							.setType("VEC4")
							.setArray(new Int16Array([qx, qy, qz, qw, qx, qy, qz, qw]))
							.setNormalized(true)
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
				continue;
			}

			const quats = new Int16Array((frames + 1) * 4);
			let prevX = 0;
			let prevY = 0;
			let prevZ = 0;
			let prevW = 1;
			for (let f = 0; f <= frames; f++) {
				const r = samples[f]!.rotations[j] ?? [0, 0, 0];
				const q = eulerXYZToQuat(r);
				tmpQ.set(q[0], q[1], q[2], q[3]).normalize();
				if (
					f > 0 &&
					prevX * tmpQ.x + prevY * tmpQ.y + prevZ * tmpQ.z + prevW * tmpQ.w < 0
				) {
					tmpQ.set(-tmpQ.x, -tmpQ.y, -tmpQ.z, -tmpQ.w);
				}
				prevX = tmpQ.x;
				prevY = tmpQ.y;
				prevZ = tmpQ.z;
				prevW = tmpQ.w;
				quats[f * 4] = Math.round(tmpQ.x * 32767);
				quats[f * 4 + 1] = Math.round(tmpQ.y * 32767);
				quats[f * 4 + 2] = Math.round(tmpQ.z * 32767);
				quats[f * 4 + 3] = Math.round(tmpQ.w * 32767);
			}
			const qSampler = doc
				.createAnimationSampler()
				.setInput(timeAcc)
				.setOutput(
					doc
						.createAccessor()
						.setType("VEC4")
						.setArray(quats)
						.setNormalized(true)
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

	if (plain) {
		await doc.transform(
			dedup(),
			prune(),
			quantize({
				quantizePosition: 12,
				quantizeNormal: 8,
				quantizeTexcoord: 10,
			}),
		);
		const io = new WebIO().registerExtensions([
			KHRMeshQuantization,
			EXTTextureWebP,
		]);
		return slimGlb(await io.writeBinary(doc));
	}

	await doc.transform(
		dedup(),
		prune(),
		meshopt({
			encoder: MeshoptEncoder,
			level: "high",
			quantizePosition: 10,
			quantizeTexcoord: 9,
			quantizeWeight: 8,
			quantizeColor: 8,
		}),
	);
	const io = new WebIO()
		.registerExtensions([
			KHRMeshQuantization,
			KHRMaterialsUnlit,
			EXTTextureWebP,
			EXTMeshoptCompression,
		])
		.registerDependencies({ "meshopt.encoder": MeshoptEncoder });
	return slimGlb(await io.writeBinary(doc));
}
