/**
 * Things of a household put together into one shape, for a whole room to be drawn at once: what every file of this part
 * agrees on. Nothing here needs three.js or a page.
 */
import { isClear, stuffNames } from "./kinds";

export type Xyz = readonly [x: number, y: number, z: number];
/** One shape of a thing, all of one stuff, in the thing's own metres: y up, its foot (or what it hangs by) at 0. */
export type Part = {
	/** Its name, and those of what it belongs to. */
	names: readonly string[];
	stuff: number;
	position: Float32Array;
	normal: Float32Array;
	/** The place that its look is drawn by, in millimetres: on the shape itself, or on the cloth it is cut from. */
	on: Float32Array;
	index: Uint32Array;
};
export type Thing = {
	parts: readonly Part[];
	/** Places in it that have a name, and nothing there: where the dew hangs. */
	marks: Readonly<Record<string, Xyz>>;
};

/** Corners as the shader (./skin-glsl.ts) reads them. */
export type Heap = {
	position: Float32Array;
	/** The way it faces, and how much it moves in the wind: 127 to 1. */
	normal: Int8Array;
	/** `Part.on`, in steps of `ON` mm; its stuff's number and `OWN` times one of its own, from 0 to 127, counted from `LEAST`. */
	on: Int16Array;
	index: Uint32Array;
};
export const ON = 0.2;
/** More than there are stuffs, those that others add after the household's (../rooms/kinds.ts) among them. */
export const OWN = 512;
export const LEAST = -32768;

/** How a part is put down. */
export type Laid = {
	/** Four by four numbers, column by column: from the thing's metres to the pile's. */
	to: ArrayLike<number>;
	/** Another stuff in place of its own. */
	stuff?: number;
	/** 0 to 127: what tells it from the others of its kind. */
	own?: number;
	/** How much a corner moves in the wind, 0 to 1, by its place on the thing. */
	sways?: (at: Xyz) => number;
	/** What reaches beyond these two places along the pile's z is cut off there: a floor laid of whole pieces. */
	within?: readonly [low: number, high: number];
};

/** A list of numbers that grows. */
function growing<A extends Float32Array | Int8Array | Int16Array | Uint32Array>(
	make: (length: number) => A,
) {
	let held = make(4096);
	let length = 0;
	return {
		get length() {
			return length;
		},
		/** Room for `more` numbers: the list, and where they begin. */
		more(more: number): [A, number] {
			if (length + more > held.length) {
				const next = make(Math.max(length + more, held.length * 2));
				next.set(held as never);
				held = next;
			}
			const from = length;
			length += more;
			return [held, from];
		},
		taken: () => held.slice(0, length) as A,
	};
}

/** Moves corners from `first` on that reach beyond the two places back to them: the triangles that are not wholly beyond one. */
function cutOff(
	position: Float32Array,
	first: number,
	count: number,
	index: Uint32Array,
	ends: readonly [number, number],
) {
	const sides = Int8Array.from({ length: count }, (_, i) => {
		const z = position[first + i * 3 + 2]!;
		const side = z <= ends[0] ? -1 : z >= ends[1] ? 1 : 0;
		if (side) position[first + i * 3 + 2] = ends[side < 0 ? 0 : 1];
		return side;
	});
	const kept: number[] = [];
	for (let i = 0; i < index.length; i += 3) {
		const [a, b, c] = [index[i]!, index[i + 1]!, index[i + 2]!];
		const side = sides[a]!;
		if (!side || sides[b] !== side || sides[c] !== side) kept.push(a, b, c);
	}
	return Uint32Array.from(kept);
}

/** Puts parts together, all of them in the pile's metres; with `mirrored`, as in a mirror that stands along y and z. */
export function createPile(mirrored = false) {
	const position = growing((n) => new Float32Array(n));
	const normal = growing((n) => new Int8Array(n));
	const on = growing((n) => new Int16Array(n));
	const index = growing((n) => new Uint32Array(n));
	const side = mirrored ? -1 : 1;
	return {
		/** How many triangles there are. */
		get triangles() {
			return index.length / 3;
		},
		add(
			part: Omit<Part, "names">,
			{ to: m, stuff, own = 0, sways, within }: Laid,
		) {
			const count = part.position.length / 3;
			const first = position.length / 3;
			const [p, atP] = position.more(count * 3);
			const [n, atN] = normal.more(count * 4);
			const [o, atO] = on.more(count * 4);
			const kind = LEAST + (stuff ?? part.stuff) + OWN * own;
			// (Set down turned over, as in a mirror, it would show its inside.)
			const turned =
				m[0]! * (m[5]! * m[10]! - m[6]! * m[9]!) -
				m[4]! * (m[1]! * m[10]! - m[2]! * m[9]!) +
				m[8]! * (m[1]! * m[6]! - m[2]! * m[5]!);
			const { position: at, normal: faces, on: places } = part;
			for (let i = 0; i < count; i++) {
				const [x, y, z] = [at[i * 3]!, at[i * 3 + 1]!, at[i * 3 + 2]!];
				p[atP + i * 3] = side * (m[0]! * x + m[4]! * y + m[8]! * z + m[12]!);
				p[atP + i * 3 + 1] = m[1]! * x + m[5]! * y + m[9]! * z + m[13]!;
				p[atP + i * 3 + 2] = m[2]! * x + m[6]! * y + m[10]! * z + m[14]!;
				const [a, b, c] = [faces[i * 3]!, faces[i * 3 + 1]!, faces[i * 3 + 2]!];
				const u = side * (m[0]! * a + m[4]! * b + m[8]! * c);
				const v = m[1]! * a + m[5]! * b + m[9]! * c;
				const w = m[2]! * a + m[6]! * b + m[10]! * c;
				const by = 127 / (Math.hypot(u, v, w) || 1);
				n[atN + i * 4] = Math.round(u * by);
				n[atN + i * 4 + 1] = Math.round(v * by);
				n[atN + i * 4 + 2] = Math.round(w * by);
				n[atN + i * 4 + 3] = sways ? Math.round(127 * sways([x, y, z])) : 0;
				for (let k = 0; k < 3; k++)
					o[atO + i * 4 + k] = Math.max(
						-32767,
						Math.min(32767, Math.round(places[i * 3 + k]! / ON)),
					);
				o[atO + i * 4 + 3] = kind;
			}
			const over = turned * side < 0;
			const kept = within
				? cutOff(p, atP, count, part.index, within)
				: part.index;
			const [all, from] = index.more(kept.length);
			for (let i = 0; i < kept.length; i += 3) {
				all[from + i] = first + kept[i]!;
				all[from + i + 1] = first + kept[i + (over ? 2 : 1)]!;
				all[from + i + 2] = first + kept[i + (over ? 1 : 2)]!;
			}
		},
		/** All of it. */
		heap: (): Heap => ({
			position: position.taken(),
			normal: normal.taken(),
			on: on.taken(),
			index: index.taken(),
		}),
	};
}
export type Pile = ReturnType<typeof createPile>;

/** Whether one sees through a part of that stuff: such parts are drawn after all others. */
export const seenThrough = (stuff: number) => isClear(stuffNames[stuff]!);

/**
 * A plain board between two corners, in millimetres, its edges broken by `edge`: the one shape that a house is built of
 * besides its things. Its grain runs along the `along`th of its axes.
 */
export function boardOf(
	stuff: number,
	low: Xyz,
	high: Xyz,
	edge = 0,
	along: 0 | 1 | 2 = 0,
): Omit<Part, "names"> {
	const position: number[] = [];
	const normal: number[] = [];
	const on: number[] = [];
	const index: number[] = [];
	const least = Math.min(...[0, 1, 2].map((k) => high[k]! - low[k]!));
	const cut = Math.min(edge, least * 0.45);
	/** The corner on the side `s` of each axis, as it belongs to the face across the axis `k`. */
	const corner = (s: readonly number[], k: number) => {
		const at = s.map((side, axis) => {
			const inwards = axis === k ? 0 : cut;
			return side > 0 ? high[axis]! - inwards : low[axis]! + inwards;
		});
		position.push(...at);
		normal.push(...[0, 1, 2].map((axis) => (axis === k ? s[k]! : 0)));
		on.push(at[along]!, at[(along + 1) % 3]!, at[(along + 2) % 3]!);
		return position.length / 3 - 1;
	};
	const ids = new Map<string, number>();
	const id = (s: readonly number[], k: number) => {
		const key = `${s.join()} ${k}`;
		const there = ids.get(key) ?? corner(s, k);
		ids.set(key, there);
		return there;
	};
	/** A face round `out`, its corners in any order. */
	const face = (out: readonly number[], ...all: number[]) => {
		const at = (i: number) => position.slice(i * 3, i * 3 + 3);
		const [a, b, c] = [at(all[0]!), at(all[1]!), at(all[2]!)];
		const [u, v] = [b, c].map((p) => p.map((q, k) => q - a[k]!));
		const way = [0, 1, 2].reduce(
			(sum, k) =>
				sum +
				out[k]! *
					(u![(k + 1) % 3]! * v![(k + 2) % 3]! -
						u![(k + 2) % 3]! * v![(k + 1) % 3]!),
			0,
		);
		const round = way < 0 ? all.toReversed() : all;
		for (let i = 2; i < round.length; i++)
			index.push(round[0]!, round[i - 1]!, round[i]!);
	};
	const both = [-1, 1] as const;
	for (const k of [0, 1, 2]) {
		const [a, b] = [(k + 1) % 3, (k + 2) % 3];
		const made = (sides: [number, number, number]) => {
			const s = [0, 0, 0];
			s[k] = sides[0];
			s[a] = sides[1];
			s[b] = sides[2];
			return s;
		};
		for (const side of both)
			face(
				made([side, 0, 0]),
				id(made([side, -1, -1]), k),
				id(made([side, 1, -1]), k),
				id(made([side, 1, 1]), k),
				id(made([side, -1, 1]), k),
			);
		if (!cut) continue;
		// The broken edges that run along this axis.
		for (const p of both)
			for (const q of both)
				face(
					made([0, p, q]),
					id(made([-1, p, q]), a),
					id(made([1, p, q]), a),
					id(made([1, p, q]), b),
					id(made([-1, p, q]), b),
				);
	}
	if (cut)
		for (const x of both)
			for (const y of both)
				for (const z of both)
					face([x, y, z], id([x, y, z], 0), id([x, y, z], 1), id([x, y, z], 2));
	return {
		stuff,
		position: Float32Array.from(position, (v) => v / 1000),
		normal: Float32Array.from(normal),
		on: Float32Array.from(on),
		index: Uint32Array.from(index),
	};
}
