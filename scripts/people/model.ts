/**
 * What is known of people, as numbers: a standing body, the ways in which people differ from it, and
 * where on it everything is. ./reduce.ts makes it out of Google's GNM (Apache-2.0).
 */
import { finer } from "./finer";

/** How the numbers of one kind of difference change the corners from `first` on. */
interface Ways {
	count: number;
	corners: number;
	/** Metres in one step, for each way. */
	step: Float32Array;
	/** way × corner × 3 */
	by: Int8Array;
}
export interface Row {
	name: string;
	/** What one spread among people comes to, in metres. */
	spread: number;
	/** How much each number adds to the measure, in spreads. */
	by: Float32Array;
}
export interface Model {
	corners: number;
	/** The corners of the head and the eyes come first. */
	head: number;
	at: Float32Array;
	uv: Float32Array;
	/** The first corner at the same place: a seam in the picture is none in the light. */
	same: Uint16Array;
	parts: Record<"skin" | "eye", Uint16Array>;
	/** On an eyeball: how far from the middle of the iris, in its radii. */
	gaze: Float32Array;
	/** Of the head's corners: how far within the lips (128 on their edge, a step 0.05 mm), ear, inside of the mouth. */
	zones: Uint8Array;
	face: Ways;
	/** Over and above what the bones carry along (`bones.by`). */
	body: Ways;
	/** Whole expressions by name, each at its full. */
	moods: Ways & { names: string[] };
	/** The two upper lids, from the nose outward. */
	lids: [Uint16Array, Uint16Array];
	/** Corners with a name, `_l` being the person's own left. */
	marks: Record<string, number>;
	measures: { face: Row[]; body: Row[] };
	/** The middling face of each sex and origin, in the face's numbers. */
	origins: { names: string[]; female: Float32Array; male: Float32Array };
	/** What is left between two people of one sex and one origin: a triangle of numbers. */
	within: Float32Array;
	bones: {
		names: string[];
		parents: number[];
		at: Float32Array;
		/** body way × bone × 3 */
		by: Float32Array;
		/** Four bones a corner, and how much each holds, of 255. */
		of: Uint8Array;
		hold: Uint8Array;
	};
}

const kinds = { Float32Array, Int8Array, Uint8Array, Uint16Array };
type Kind = keyof typeof kinds;

/** A tree of plain values and arrays of numbers as one file. */
export function packed(tree: unknown): Uint8Array<ArrayBuffer> {
	const blocks: Uint8Array[] = [];
	let end = 0;
	const head = new TextEncoder().encode(
		JSON.stringify(tree, (_, value: unknown) => {
			if (!ArrayBuffer.isView(value)) return value;
			const kind = value.constructor.name as Kind;
			if (!(kind in kinds)) throw new Error(`cannot keep a ${kind}`);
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

export function readModel(bytes: Uint8Array): Model {
	const own = bytes.slice().buffer;
	const length = new DataView(own).getUint32(0, true);
	const start = 4 + Math.ceil(length / 4) * 4;
	const kept = JSON.parse(
		new TextDecoder().decode(new Uint8Array(own, 4, length)),
		(_, value: { kind?: Kind; from: number; length: number } | null) =>
			value && typeof value === "object" && value.kind
				? new kinds[value.kind](own, start + value.from, value.length)
				: value,
	) as Model;
	return finer(kept);
}
