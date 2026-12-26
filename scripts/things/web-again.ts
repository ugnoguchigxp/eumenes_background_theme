/**
 * What is in a shape more than once (./web.ts): of what is there on the other side of its middle as well only one side is
 * kept, and of what is there again somewhere else only the first. (./web-least.ts folds a shape as a whole.)
 */
import { length, sub, type V } from "../../src/algorithms/vector";
import type { Part } from "../../src/things/kit/thing";
import {
	COPY,
	cornerOf,
	FACE,
	facesOf,
	type Faces,
	folded,
	type Least,
	type Move,
	step,
} from "./web-least";

/** So many bytes one more piece takes, with what a reader is told of its corners. */
const PIECE = 300;

/** In metres: two corners no further from each other are at one place. */
const SAME = 3e-5;

const middleOf = ({ position, index }: Faces) =>
	[0, 1, 2].map((k) => {
		let [least, most] = [Infinity, -Infinity];
		for (const i of index) {
			least = Math.min(least, position[i * 3 + k]!);
			most = Math.max(most, position[i * 3 + k]!);
		}
		return (least + most) / 2;
	}) as never as V;
const takenOf = (shape: Faces, faces: readonly (readonly number[])[]) => ({
	...shape,
	index: Uint32Array.from(faces.flat()),
});
const joined = (shape: Faces, all: readonly Faces[]) =>
	takenOf(
		shape,
		all.flatMap(({ index }) => facesOf(index)),
	);

/** The pieces of a shape that hang together at their corners. */
export function hanging(shape: Faces): Faces[] {
	const { position, index } = shape;
	const root = new Map<string, string>();
	const rootOf = (name: string): string => {
		let at = name;
		while (root.has(at)) at = root.get(at)!;
		if (at !== name) root.set(name, at);
		return at;
	};
	const placeOf = (i: number) =>
		cornerOf(position, i)
			.map((v) => step(v, 1e-5))
			.join();
	const faces = facesOf(index);
	for (const face of faces) {
		const [a, b, c] = face.map(placeOf) as [string, string, string];
		for (const other of [b, c]) {
			const [from, to] = [rootOf(other), rootOf(a)];
			if (from !== to) root.set(from, to);
		}
	}
	return [...Map.groupBy(faces, ([a]) => rootOf(placeOf(a!))).values()].map(
		(own) => takenOf(shape, own),
	);
}

type Look = { faces: number; middle: V; corners: number[][] };
/** Its corners as they are told from its middle, if it were as large as any other. */
const lookOf = (shape: Faces, middle: V, size = 1): Look => ({
	faces: shape.index.length,
	middle,
	corners: Array.from(new Set(shape.index), (i) => [
		...sub(cornerOf(shape.position, i), middle).map((v) => v / size),
		...cornerOf(shape.normal, i),
	]),
});
/** Whether each corner of one is one of the other's, but for so much. */
const isSame = (a: Look, b: Look, off: number) =>
	a.faces === b.faces &&
	a.corners.length === b.corners.length &&
	a.corners.every((one) =>
		b.corners.some((other) =>
			one.every((v, k) => Math.abs(v - other[k]!) < (k < 3 ? off : 0.03)),
		),
	);

/** Those that are there on both sides of a middle, one side of them, and the others. */
function onBothSides(all: readonly Faces[], k: number, middle: number) {
	const looks = all.map((it) => lookOf(it, middleOf(it)));
	const [half, others]: [Faces[], Faces[]] = [[], []];
	const found = new Set<number>();
	for (const [i, it] of all.entries()) {
		if (found.has(i)) continue;
		const { faces, middle: at, corners } = looks[i]!;
		const over = (row: readonly number[]) =>
			row.map((v, n) => (n % 3 === k ? -v : v));
		const other: Look = {
			faces,
			middle: at.map((v, n) => (n === k ? 2 * middle - v : v)) as never as V,
			corners: corners.map(over),
		};
		const isThere = (own: Look) =>
			length(sub(own.middle, other.middle)) < SAME && isSame(other, own, SAME);
		if (isThere(looks[i]!)) {
			const cut = folded(it, k, middle);
			if (cut) half.push(cut);
			else others.push(it);
			continue;
		}
		const to = looks.findIndex(
			(own, n) => n > i && !found.has(n) && isThere(own),
		);
		if (to < 0) others.push(it);
		else {
			found.add(to);
			half.push(at[k]! > middle ? it : all[to]!);
		}
	}
	return { half, others };
}
const count = (all: readonly Faces[]) =>
	all.reduce((sum, { index }) => sum + index.length / 3, 0);

type Several = { all: readonly Faces[] } & Pick<
	Least,
	"copies" | "middle" | "moves"
>;
function halved(first: Several, k: number, least: number): Several[] {
	const { all, copies, middle, moves = [] } = first;
	if (moves.length > 1) return [first];
	const whole = joined(all[0]!, all);
	const [best] = [0, middleOf(whole)[k]!]
		.map((at) => ({ at, ...onBothSides(all, k, at) }))
		.toSorted((a, b) => count(a.others) - count(b.others));
	const { at, half, others } = best!;
	if (!half.length || count(half) * FACE < least * copies.length)
		return [first];
	return [
		{
			...first,
			all: half,
			copies: [
				...copies,
				...copies.map(
					(over) => over.map((v, i) => (i === k ? -v : v)) as never as V,
				),
			],
			middle: middle.map((v, i) => (i === k ? at : v)) as never as V,
		},
		...(others.length ? [{ ...first, all: others }] : []),
	];
}

/** Of those that are the same but for their place and size only the first, and where each of them is from there. */
function repeated(first: Several): Several[] {
	const middles = first.all.map(middleOf);
	const sizes = first.all.map((it, i) => farthest(it, middles[i]!));
	const same: number[][] = [];
	const looks = first.all.map((it, i) => lookOf(it, middles[i]!, sizes[i]!));
	for (const i of first.all.keys()) {
		const known = same.find(([k]) => isSame(looks[k!]!, looks[i]!, 0.002));
		if (known) known.push(i);
		else same.push([i]);
	}
	const movesOf = (own: readonly number[]): Move[] =>
		own.map((i) => {
			const [from, to] = [middles[own[0]!]!, middles[i]!];
			const grown = +(sizes[i]! / sizes[own[0]!]!).toFixed(4);
			return {
				grown,
				by: to.map((v, k) => v - grown * from[k]!) as never as V,
			};
		});
	// (What is always there together, as all that a fan is made of, is one.)
	const ways = Map.groupBy(same, (own) =>
		movesOf(own)
			.map(({ grown, by }) => [grown, ...by.map((v) => step(v, 2e-4))].join())
			.join(" "),
	);
	const others: Faces[] = [];
	const again: Several[] = [];
	for (const own of ways.values()) {
		const all = own.map(([i]) => first.all[i!]!);
		const moves = movesOf(own[0]!);
		const nodes = moves.length * first.copies.length;
		if (count(all) * (moves.length - 1) * FACE > PIECE + nodes * COPY)
			again.push({ ...first, all, moves });
		else others.push(...own.flat().map((i) => first.all[i]!));
	}
	return [...again, ...(others.length ? [{ ...first, all: others }] : [])];
}
/** How far the farthest corner is from a place, in metres. */
const farthest = ({ position, index }: Faces, from: V) =>
	index.reduce(
		(most, i) => Math.max(most, length(sub(cornerOf(position, i), from))),
		0,
	);

/**
 * All of a part, as few of its pieces as there have to be. What is on both sides is taken for one if that saves at least so
 * many bytes each time that it is there: with 0 it always is, and it shows only when the parts are put together
 * (./web-group.ts) whether that is worth it.
 */
export function fewOf({ shape }: Part, least = COPY): Least[] {
	const whole: Several = {
		all: hanging(shape),
		copies: [[1, 1, 1]],
		middle: [0, 0, 0],
		moves: [{ grown: 1, by: [0, 0, 0] }],
	};
	const folded = (all: Several[]) =>
		all
			.flatMap((it) => halved(it, 0, least))
			.flatMap((it) => halved(it, 2, least));
	// (What is there again on the other side and elsewhere may be told in either way.)
	const [best] = [folded([whole]).flatMap(repeated), folded(repeated(whole))]
		.map((all) => ({ all, long: bytesOf(all) }))
		.toSorted((a, b) => a.long - b.long);
	return best!.all.map(({ all, ...rest }) => ({
		...rest,
		shape: all.length === 1 ? all[0]! : merged(all),
	}));
}
const bytesOf = (all: readonly Several[]) =>
	all.reduce(
		(sum, { all, copies, moves }) =>
			sum +
			count(all) * FACE +
			PIECE +
			copies.length * (moves?.length ?? 1) * COPY,
		0,
	);
/** Pieces of their own lists of corners as one shape. */
function merged(all: readonly Faces[]): Faces {
	const [position, normal, index]: number[][] = [[], [], []];
	for (const one of all) {
		const known = new Map<number, number>();
		for (const i of one.index) {
			if (!known.has(i)) {
				known.set(i, position!.length / 3);
				position!.push(...cornerOf(one.position, i));
				normal!.push(...cornerOf(one.normal, i));
			}
			index!.push(known.get(i)!);
		}
	}
	return {
		position: Float32Array.from(position!),
		normal: Float32Array.from(normal!),
		index: Uint32Array.from(index!),
	};
}
