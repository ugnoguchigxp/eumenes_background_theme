/**
 * Packs raw Blender outputs (`verification-reports/animals/raw/{carnivore,ungulate}.{json,bin}`)
 * into `verification-reports/animals/animals.bin`, storing affine-LBS residuals quantized to Int16Array.
 *
 *   bun scripts/animals/reduce.ts [rawDir] [outPath]
 *
 * Prints per-family quantization round-trip errors (head vs body, normalized to shoulderHeight = 1.0 m)
 * and final packed file size. Deterministic (byte-identical on repeated runs).
 */
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import {
	type AnimalBank,
	type FamilyModel,
	type FamilyName,
	packed,
	type ResidualShape,
	type SpeciesEntry,
} from "./model";
import { alike } from "./piece";
import {
	applyAffineLBS,
	BONE_NAMES,
	BONE_PARENTS,
	buildAffineMatrices,
} from "./rig";

interface BlobRef {
	offset: number;
	length: number;
	dtype: string;
}
interface RawMeta {
	family: FamilyName;
	baseSpecies: string;
	corners: number;
	at: BlobRef;
	uv: BlobRef;
	anat: BlobRef;
	skin: BlobRef;
	eye: BlobRef;
	boneHead: BlobRef;
	boneTail: BlobRef;
	boneUp: BlobRef;
	of: BlobRef;
	hold: BlobRef;
	species: Array<{
		name: string;
		shoulderHeight: number;
		baseColour: string;
		subColour: string;
		pos: BlobRef;
		boneHead: BlobRef;
		boneTail: BlobRef;
		boneUp: BlobRef;
		girth: BlobRef;
	}>;
	dials: Array<{
		name: string;
		pos: BlobRef;
		boneHead: BlobRef;
		boneTail: BlobRef;
		boneUp: BlobRef;
		girth: BlobRef;
	}>;
}

function sliceFloat32(buf: ArrayBuffer, ref: BlobRef): Float32Array {
	return new Float32Array(buf.slice(ref.offset, ref.offset + ref.length * 4));
}
function sliceUint32(buf: ArrayBuffer, ref: BlobRef): Uint32Array {
	return new Uint32Array(buf.slice(ref.offset, ref.offset + ref.length * 4));
}
function sliceUint8(buf: ArrayBuffer, ref: BlobRef): Uint8Array {
	return new Uint8Array(buf.slice(ref.offset, ref.offset + ref.length));
}

function quantizeInt16(raw: Float32Array): { step: number; data: Int16Array } {
	let maxAbs = 0;
	for (let i = 0; i < raw.length; i++) {
		const a = Math.abs(raw[i]!);
		if (a > maxAbs) maxAbs = a;
	}
	if (maxAbs < 1e-8) {
		return { step: 0, data: new Int16Array(raw.length) };
	}
	const step = maxAbs / 32767;
	const inv = 1 / step;
	const data = new Int16Array(raw.length);
	for (let i = 0; i < raw.length; i++) {
		data[i] = Math.max(-32767, Math.min(32767, Math.round(raw[i]! * inv)));
	}
	return { step, data };
}

function measureRoundTrip(
	rawResidual: Float32Array,
	step: number,
	q: Int16Array,
	anat: Float32Array,
): {
	headMaxMm: number;
	bodyMaxMm: number;
	headP99Mm: number;
	bodyP99Mm: number;
} {
	const headErrs: number[] = [];
	const bodyErrs: number[] = [];
	const n = q.length / 3;
	for (let v = 0; v < n; v++) {
		const dx = q[v * 3]! * step - rawResidual[v * 3]!;
		const dy = q[v * 3 + 1]! * step - rawResidual[v * 3 + 1]!;
		const dz = q[v * 3 + 2]! * step - rawResidual[v * 3 + 2]!;
		const mm = Math.hypot(dx, dy, dz) * 1000;
		const pid = Math.round(anat[v * 5 + 3]!);
		if (pid === 1 || pid === 2 || pid === 8) headErrs.push(mm);
		else bodyErrs.push(mm);
	}
	const stat = (arr: number[]) => {
		arr.sort((a, b) => a - b);
		return {
			max: arr[arr.length - 1] ?? 0,
			p99: arr[Math.floor(arr.length * 0.99)] ?? 0,
		};
	};
	const h = stat(headErrs);
	const b = stat(bodyErrs);
	return {
		headMaxMm: h.max,
		headP99Mm: h.p99,
		bodyMaxMm: b.max,
		bodyP99Mm: b.p99,
	};
}

async function packFamily(
	rawDir: string,
	name: FamilyName,
): Promise<FamilyModel> {
	const meta = (await Bun.file(join(rawDir, `${name}.json`)).json()) as RawMeta;
	const binBuf = await Bun.file(join(rawDir, `${name}.bin`)).arrayBuffer();

	const at0 = sliceFloat32(binBuf, meta.at);
	const uv0 = sliceFloat32(binBuf, meta.uv);
	const anat0 = sliceFloat32(binBuf, meta.anat);
	const skin0 = sliceUint32(binBuf, meta.skin);
	const eye0 = sliceUint32(binBuf, meta.eye);
	const baseRest = {
		head: sliceFloat32(binBuf, meta.boneHead),
		tail: sliceFloat32(binBuf, meta.boneTail),
		up: sliceFloat32(binBuf, meta.boneUp),
	};
	const of0 = sliceUint8(binBuf, meta.of);
	const hold0 = sliceUint8(binBuf, meta.hold);
	const same = alike(at0);

	const species: SpeciesEntry[] = [];
	let worstHead = 0;
	let worstBody = 0;
	for (const sp of meta.species) {
		const targetPos = sliceFloat32(binBuf, sp.pos);
		const targetRest = {
			head: sliceFloat32(binBuf, sp.boneHead),
			tail: sliceFloat32(binBuf, sp.boneTail),
			up: sliceFloat32(binBuf, sp.boneUp),
		};
		const girth = sliceFloat32(binBuf, sp.girth);
		const mats = buildAffineMatrices(baseRest, targetRest, girth);
		const pred = applyAffineLBS(at0, of0, hold0, mats);
		const residual = new Float32Array(targetPos.length);
		let maxRes = 0;
		for (let i = 0; i < targetPos.length; i++) {
			const r = targetPos[i]! - pred[i]!;
			residual[i] = r;
			if (Math.abs(r) > maxRes) maxRes = Math.abs(r);
		}
		const { step, data } = quantizeInt16(residual);
		const err = measureRoundTrip(residual, step, data, anat0);
		worstHead = Math.max(worstHead, err.headMaxMm);
		worstBody = Math.max(worstBody, err.bodyMaxMm);
		console.log(
			`  [${name}] species ${sp.name.padEnd(10)} maxRes=${(maxRes * 1000).toFixed(1)}mm  rtErr head=${err.headMaxMm.toFixed(4)}mm body=${err.bodyMaxMm.toFixed(4)}mm`,
		);
		species.push({
			name: sp.name,
			step,
			delta: data,
			boneHead: targetRest.head,
			boneTail: targetRest.tail,
			boneUp: targetRest.up,
			girth,
			shoulderHeight: sp.shoulderHeight,
			baseColour: sp.baseColour,
			subColour: sp.subColour,
		});
	}

	const dials: ResidualShape[] = [];
	for (const dl of meta.dials) {
		const targetPos = sliceFloat32(binBuf, dl.pos);
		const targetRest = {
			head: sliceFloat32(binBuf, dl.boneHead),
			tail: sliceFloat32(binBuf, dl.boneTail),
			up: sliceFloat32(binBuf, dl.boneUp),
		};
		const girth = sliceFloat32(binBuf, dl.girth);
		const mats = buildAffineMatrices(baseRest, targetRest, girth);
		const pred = applyAffineLBS(at0, of0, hold0, mats);
		const residual = new Float32Array(targetPos.length);
		for (let i = 0; i < targetPos.length; i++) {
			residual[i] = targetPos[i]! - pred[i]!;
		}
		const { step, data } = quantizeInt16(residual);
		const err = measureRoundTrip(residual, step, data, anat0);
		worstHead = Math.max(worstHead, err.headMaxMm);
		worstBody = Math.max(worstBody, err.bodyMaxMm);
		// Store additive bone deltas relative to base rest
		const dHead = new Float32Array(targetRest.head.length);
		const dTail = new Float32Array(targetRest.tail.length);
		const dUp = new Float32Array(targetRest.up.length);
		const dGirth = new Float32Array(girth.length);
		for (let i = 0; i < dHead.length; i++) {
			dHead[i] = targetRest.head[i]! - baseRest.head[i]!;
			dTail[i] = targetRest.tail[i]! - baseRest.tail[i]!;
			dUp[i] = targetRest.up[i]! - baseRest.up[i]!;
		}
		for (let i = 0; i < dGirth.length; i++) {
			dGirth[i] = girth[i]! - 1.0;
		}
		dials.push({
			name: dl.name,
			step,
			delta: data,
			boneHead: dHead,
			boneTail: dTail,
			boneUp: dUp,
			girth: dGirth,
		});
	}

	console.log(
		`[${name}] corners=${meta.corners} skinTris=${skin0.length / 3} eyeTris=${eye0.length / 3} worstErr head=${worstHead.toFixed(4)}mm body=${worstBody.toFixed(4)}mm`,
	);

	return {
		family: name,
		baseSpecies: meta.baseSpecies,
		corners: meta.corners,
		at: at0,
		uv: uv0,
		same,
		parts: { skin: skin0, eye: eye0 },
		anat: anat0,
		bones: {
			names: [...BONE_NAMES],
			parents: [...BONE_PARENTS],
			rest: baseRest,
			of: of0,
			hold: hold0,
		},
		species,
		dials,
	};
}

const rawDir = process.argv[2] ?? "verification-reports/animals/raw";
const outPath = process.argv[3] ?? "verification-reports/animals/animals.bin";
mkdirSync(dirname(outPath), { recursive: true });

const bank: AnimalBank = {
	version: 1,
	families: {
		carnivore: await packFamily(rawDir, "carnivore"),
		ungulate: await packFamily(rawDir, "ungulate"),
	},
};

const bytes = packed(bank);
await Bun.write(outPath, bytes);
console.log(`Wrote ${outPath}: ${(bytes.length / 1e6).toFixed(2)} MB`);
