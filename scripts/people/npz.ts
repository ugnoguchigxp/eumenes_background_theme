/** Reads the arrays out of a NumPy `.npz`: a zip of `.npy` files. Pickled objects are refused. */
import { inflateRawSync } from "node:zlib";

interface Table {
	shape: number[];
	/** Numbers; of a table of words, nothing. */
	data: Float32Array;
	words: string[];
}

const kinds: Record<
	string,
	[size: number, read: (v: DataView, at: number) => number]
> = {
	"<f4": [4, (v, at) => v.getFloat32(at, true)],
	"<f8": [8, (v, at) => v.getFloat64(at, true)],
	"<i4": [4, (v, at) => v.getInt32(at, true)],
	"<i8": [8, (v, at) => Number(v.getBigInt64(at, true))],
	"|b1": [1, (v, at) => v.getUint8(at)],
};

function table(bytes: Uint8Array): Table {
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	if (view.getUint32(1) !== 0x4e554d50) throw new Error("not a NumPy file");
	const long = bytes[6]! > 1;
	const start = long ? 12 : 10;
	const from =
		start + (long ? view.getUint32(8, true) : view.getUint16(8, true));
	const head = new TextDecoder().decode(bytes.subarray(start, from));
	const kind = /'descr': '([^']+)'/.exec(head)?.[1] ?? "";
	if (/'fortran_order': True/.test(head)) throw new Error("columns first");
	const shape = [
		.../'shape': \(([^)]*)\)/.exec(head)![1]!.matchAll(/\d+/g),
	].map(Number);
	const count = shape.reduce((a, b) => a * b, 1);
	const word = /^<U(\d+)$/.exec(kind);
	if (word) {
		const letters = Number(word[1]);
		return {
			shape,
			data: new Float32Array(),
			words: Array.from({ length: count }, (_, i) =>
				Array.from({ length: letters }, (_, k) =>
					view.getUint32(from + (i * letters + k) * 4, true),
				)
					.filter(Boolean)
					.map((c) => String.fromCodePoint(c))
					.join(""),
			),
		};
	}
	const known = kinds[kind];
	if (!known) throw new Error(`no numbers: ${kind}`);
	const [size, read] = known;
	const data = new Float32Array(count);
	for (let i = 0; i < count; i++) data[i] = read(view, from + i * size);
	return { shape, data, words: [] };
}

/** The named arrays of a file. */
export async function readNpz(path: string, names: string[]) {
	const bytes = new Uint8Array(await Bun.file(path).arrayBuffer());
	const view = new DataView(bytes.buffer);
	let end = bytes.length - 22;
	while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
	if (end < 0) throw new Error(`${path}: not a zip`);
	const found = new Map<string, Table>();
	let at = view.getUint32(end + 16, true);
	for (let left = view.getUint16(end + 10, true); left > 0; left--) {
		const packed = view.getUint16(at + 10, true);
		const size = view.getUint32(at + 20, true);
		const letters = view.getUint16(at + 28, true);
		const local = view.getUint32(at + 42, true);
		const name = new TextDecoder()
			.decode(bytes.subarray(at + 46, at + 46 + letters))
			.replace(/\.npy$/, "");
		if (names.includes(name)) {
			const from =
				local +
				30 +
				view.getUint16(local + 26, true) +
				view.getUint16(local + 28, true);
			const body = bytes.subarray(from, from + size);
			found.set(name, table(packed ? inflateRawSync(body) : body.slice()));
		}
		at +=
			46 +
			letters +
			view.getUint16(at + 30, true) +
			view.getUint16(at + 32, true);
	}
	return (name: string) => {
		const it = found.get(name);
		if (!it) throw new Error(`${path}: no ${name}`);
		return it;
	};
}
