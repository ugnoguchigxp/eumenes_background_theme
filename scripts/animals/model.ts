/**
 * Packed binary format for parametric quadruped models (`animals.bin`).
 * Follows the same 4-byte length + JSON header + 4-byte aligned typed-array block format
 * as `scripts/people/model.ts`, extended with Int16Array/Uint32Array for species/head precision
 * and per-vertex anatomical coordinates (`anat`).
 */
import type { BoneRest } from "./rig";

export type FamilyName = "carnivore" | "ungulate";

/** Per-vertex quantized residual shape after subtracting affine LBS prediction. */
export interface ResidualShape {
	name: string;
	/** Metres per Int16 step (at normalized shoulderHeight = 1.0 m). */
	step: number;
	/** corners * 3 signed 16-bit deltas. */
	delta: Int16Array;
	/** Target rest bones (head/tail/up, each BONE_COUNT * 3). For species: absolute rest; for dials: additive delta. */
	boneHead: Float32Array;
	boneTail: Float32Array;
	boneUp: Float32Array;
	/** Per-bone cross-section girth factor (1.0 = neutral for species, 0.0 = additive delta for dials). */
	girth: Float32Array;
}

export interface SpeciesEntry extends ResidualShape {
	/** Default real-world shoulder height in metres. */
	shoulderHeight: number;
	/** Default fur coat base/sub colours (muted sRGB hex). */
	baseColour: string;
	subColour: string;
}

export interface FamilyModel {
	family: FamilyName;
	baseSpecies: string;
	corners: number;
	/** Normalized base vertices (shoulderHeight = 1.0 m, standing on y = 0). */
	at: Float32Array;
	/** Non-overlapping UVs [0..1], corners * 2. */
	uv: Float32Array;
	/** First corner sharing the same 3D rest position (for smooth seam normals). */
	same: Uint32Array;
	/** Indexed triangles for body+ears+tail+feet (`skin`) and eyeballs (`eye`). */
	parts: {
		skin: Uint32Array;
		eye: Uint32Array;
	};
	/**
	 * Per-vertex anatomical coordinates (corners * 5 floats):
	 *   [0] s       : spine direction 0 (rump) -> 1 (nose)
	 *   [1] theta   : circumferential angle -pi..pi (0 dorsal, +-pi ventral)
	 *   [2] limb_t  : 0 (root) -> 1 (tip) on limbs/ears/tail, else 0
	 *   [3] part_id : 0 body, 1 neck/head, 2 ear, 3 tail, 4 front_l, 5 front_r, 6 hind_l, 7 hind_r, 8 eye
	 *   [4] side    : +1 left, -1 right, 0 midline
	 */
	anat: Float32Array;
	bones: {
		names: string[];
		parents: number[];
		rest: BoneRest;
		/** Up to 4 deform bones per corner, weights summing to 255. */
		of: Uint8Array;
		hold: Uint8Array;
	};
	species: SpeciesEntry[];
	dials: ResidualShape[];
}

export interface AnimalBank {
	version: number;
	families: Record<FamilyName, FamilyModel>;
}

const kinds = {
	Float32Array,
	Int16Array,
	Int8Array,
	Uint8Array,
	Uint16Array,
	Uint32Array,
};
type Kind = keyof typeof kinds;

export function packed(tree: unknown): Uint8Array<ArrayBuffer> {
	const blocks: Uint8Array[] = [];
	let end = 0;
	const head = new TextEncoder().encode(
		JSON.stringify(tree, (_, value: unknown) => {
			if (!ArrayBuffer.isView(value)) return value;
			const kind = value.constructor.name as Kind;
			if (!(kind in kinds)) throw new Error(`cannot pack ${kind}`);
			const from = end;
			blocks.push(
				new Uint8Array(value.buffer, value.byteOffset, value.byteLength),
			);
			end += Math.ceil(value.byteLength / 4) * 4;
			return { kind, from, length: (value as Uint8Array).length };
		}),
	);
	const start = 4 + Math.ceil(head.length / 4) * 4;
	const out = new Uint8Array(start + end);
	new DataView(out.buffer).setUint32(0, head.length, true);
	out.set(head, 4);
	let at = start;
	for (const block of blocks) {
		out.set(block, at);
		at += Math.ceil(block.length / 4) * 4;
	}
	return out;
}

export function readAnimalBank(bytes: Uint8Array): AnimalBank {
	const own = bytes.slice().buffer;
	const length = new DataView(own).getUint32(0, true);
	const start = 4 + Math.ceil(length / 4) * 4;
	return JSON.parse(
		new TextDecoder().decode(new Uint8Array(own, 4, length)),
		(_, value: { kind?: Kind; from: number; length: number } | null) =>
			value && typeof value === "object" && value.kind
				? new kinds[value.kind](own, start + value.from, value.length)
				: value,
	) as AnimalBank;
}
