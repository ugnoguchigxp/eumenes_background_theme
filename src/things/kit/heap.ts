/** Boxes that are asked for by name while a thing with many small parts is put together. */
import {
	type Flat,
	type Solid,
	bent,
	cornered,
	oval,
	scored,
	solid,
	spun,
} from "../../algorithms/solid";
import { triangulated } from "../../algorithms/triangles";
import {
	across,
	add,
	cross,
	dot,
	mix,
	scale,
	sub,
	unit,
	type V,
} from "../../algorithms/vector";
import type { StuffName } from "../../parts/household/kinds";
import { moved, partsOf, type To } from "./soft";
import type { Part } from "./thing";
import type { Wash } from "./washes";

/** The three other sides of a middle that something can be on. */
const OVER = [
	[-1, 1, 1],
	[1, 1, -1],
	[-1, 1, -1],
] as const;
type Boxed = { stuff: StuffName; box: Solid };
export type Heap = {
	/** The box that is called so, or a new one of that stuff; without a name it goes by its stuff. */
	of(stuff: StuffName, name?: string): Solid;
	/** Lays colours over a box: their places are where it is then, and go along with it into another heap. */
	wash(name: string, washes: readonly Wash[]): void;
	/** Moves all that `make` puts in, whatever it goes into, and the colours that it lays over it. */
	moved(make: () => void, to: To): void;
	/** What `make` puts in beside the middle and ahead of it is there on all four sides, each the other way round than the next. */
	onAllSides(make: () => void): void;
	/** Puts all of another heap in, moved, and the colours that lie on it as well. */
	take(other: Heap, to: To): void;
	/** Cuts all there is wherever it is to bend: so far along `way`. */
	cut(way: V, fars: readonly number[]): void;
	/** From where to where all of it goes along x, y or z. */
	reach(axis: 0 | 1 | 2): readonly [low: number, high: number];
	boxes(): (readonly [
		name: string,
		Boxed & { washes: readonly Wash[] | undefined },
	])[];
	parts(): Part[];
};
/** Colours moved along with what they lie on. (One that goes only up or down is not seen from the front any more on what is laid flat: it has no place there.) */
function movedWith(washes: readonly Wash[], to: To): Wash[] {
	const flat = ([x, y]: Flat): Flat => {
		const [a, b] = to([x, y, 0]);
		return [a, b];
	};
	return washes
		.map((wash) => ({ ...wash, from: flat(wash.from), to: flat(wash.to) }))
		.filter(
			({ from, to }) => Math.hypot(to[0] - from[0], to[1] - from[1]) > 1e-6,
		);
}
/** An empty one. All that is of one stuff goes in one box, if it is not to have colours of its own: so there is little to draw. */
export function heap(): Heap {
	const all = new Map<string, Boxed>();
	const washed = new Map<string, readonly Wash[]>();
	const own: Heap = {
		of(stuff, name = stuff) {
			const found = all.get(name);
			if (found) return found.box;
			const box = solid();
			all.set(name, { stuff, box });
			return box;
		},
		wash(name, washes) {
			if (washes.length) washed.set(name, washes);
			else washed.delete(name);
		},
		moved(make, to) {
			const were = new Map(
				[...all].map(([name, { box }]) => [name, box.position.length / 3]),
			);
			const lay = new Map(washed);
			make();
			for (const [name, { box }] of all) bent(box, to, were.get(name) ?? 0);
			for (const [name, washes] of washed)
				if (washes !== lay.get(name)) own.wash(name, movedWith(washes, to));
		},
		onAllSides(make) {
			const were = new Map(
				[...all].map(([name, { box }]) => [
					name,
					[box.position.length, box.index.length] as const,
				]),
			);
			make();
			for (const [name, { box }] of all) {
				const [from, begun] = were.get(name) ?? [0, 0];
				const [places, looks] = [
					box.position.slice(from),
					box.normal.slice(from),
				];
				const faces = box.index.slice(begun);
				for (const [i, over] of OVER.entries()) {
					const on = ((i + 1) * places.length) / 3;
					for (const [k, v] of places.entries())
						box.position.push(v * over[k % 3]!);
					for (const [k, v] of looks.entries())
						box.normal.push(v * over[k % 3]!);
					// (Turned over along one axis only, a face runs round the other way.)
					const isOther = over[0] * over[2] < 0;
					for (let k = 0; k < faces.length; k++)
						box.index.push(
							faces[isOther ? k - (k % 3) + 2 - (k % 3) : k]! + on,
						);
				}
			}
		},
		take(other, to) {
			for (const [name, { stuff, box, washes }] of other.boxes()) {
				const out = own.of(stuff, name);
				const first = out.position.length / 3;
				for (const v of box.position) out.position.push(v);
				for (const v of box.normal) out.normal.push(v);
				for (const i of box.index) out.index.push(i + first);
				bent(out, to, first);
				if (washes) own.wash(name, movedWith(washes, to));
			}
		},
		boxes: () =>
			[...all].map(
				([name, it]) => [name, { ...it, washes: washed.get(name) }] as const,
			),
		cut(way, fars) {
			for (const { box } of all.values())
				for (const far of fars) scored(box, way, far);
		},
		reach(axis) {
			let [low, high] = [Infinity, -Infinity];
			for (const { box } of all.values())
				for (let i = axis; i < box.position.length; i += 3) {
					low = Math.min(low, box.position[i]!);
					high = Math.max(high, box.position[i]!);
				}
			return [low, high];
		},
		parts: () =>
			partsOf(
				[...all].map(([name, { stuff, box }]) => [name, stuff, box] as const),
			).map((part) => {
				const washes = washed.get(part.name);
				return washes ? { ...part, washes } : part;
			}),
	};
	return own;
}

/**
 * Something flat without a back or an edge that looks along +z, at `far` along it: an outline as [x, y], and the holes in
 * it. What is printed, shines or lies in something else needs no more.
 */
export function sheet(
	out: Solid,
	rings: readonly (readonly Flat[])[],
	far: number,
	look: 1 | -1 = 1,
) {
	const first = out.position.length / 3;
	const places = rings.flat();
	for (const [x, y] of places) {
		out.position.push(x, y, far);
		out.normal.push(0, 0, look);
	}
	const cut = triangulated(rings.map((ring) => ring.flat()));
	for (let t = 0; t < cut.length; t += 3) {
		const own = [cut[t]!, cut[t + 1]!, cut[t + 2]!] as const;
		const [[a, b], [c, d], [e, f]] = own.map((i) => places[i]!) as [
			Flat,
			Flat,
			Flat,
		];
		const area = (c - a) * (f - b) - (e - a) * (d - b);
		if (Math.abs(area) < 1e-14) continue;
		const [p, q, r] = own.map((i) => i + first) as [number, number, number];
		if (area * look > 0) out.index.push(p, q, r);
		else out.index.push(p, r, q);
	}
}
/** The same, of a rectangle from one corner to the other. */
export const patch = (
	out: Solid,
	[a, b]: Flat,
	[c, d]: Flat,
	far: number,
	look: 1 | -1 = 1,
) =>
	sheet(
		out,
		[
			[
				[a, b],
				[c, b],
				[c, d],
				[a, d],
			],
		],
		far,
		look,
	);
/** Places on a circle. */
export const ringOf = ([x, y]: Flat, far: number, many: number): Flat[] =>
	oval(2 * far, 2 * far, many)(0).map(({ at: [a, b] }) => [x + a, y + b]);
/** A rectangle with round corners about a place, `steps` to each corner. */
export function roundOf(
	[x, y]: Flat,
	[wide, high]: Flat,
	round: number,
	steps = 3,
): Flat[] {
	// (Two places are never one.)
	const r = Math.min(round, wide * 0.49, high * 0.49);
	return cornered(
		wide,
		high,
		r,
		steps,
	)(0).map(({ at: [a, b] }) => [x + a, y + b]);
}

/**
 * Something thin that stands upright from one height to another, without ends, or with one above that is seen; `through`:
 * how far aside it goes on its way, and at which share of its height. With few sides each of them is flat: a file need not
 * say then how it looks.
 */
export function thin(
	out: Solid,
	[x, z]: readonly [x: number, z: number],
	[from, to]: readonly [number, number],
	far: number,
	{
		sides = 3,
		lid = false,
		through = [],
	}: {
		sides?: 3 | 4;
		lid?: boolean;
		through?: readonly (readonly [share: number, x: number, z: number])[];
	} = {},
) {
	const ring = ringOf([x, z], far, sides);
	const rows = [[0, 0, 0] as const, ...through, [1, 0, 0] as const].map(
		([t, a, b]) => ring.map(([x, z]): V => [x + a, mix(from, to, t), z + b]),
	);
	for (const [i, above] of rows.entries())
		for (let k = 0; i && k < sides; k++) {
			const [under, next] = [rows[i - 1]!, (k + 1) % sides];
			flat(out, [under[k]!, above[k]!, above[next]!, under[next]!]);
		}
	if (lid) flat(out, rows.at(-1)!.toReversed());
}
/** All of its faces are flat, whatever they looked like before: of such a shape a file need not say how it looks. */
export function faceted(out: Solid) {
	const { position, index } = out;
	const faces = Array.from({ length: index.length / 3 }, (_, i) =>
		index
			.slice(i * 3, i * 3 + 3)
			.map((k) => position.slice(k * 3, k * 3 + 3) as never as V),
	);
	[out.position, out.normal, out.index] = [[], [], []];
	for (const face of faces) flat(out, face);
}
/** One flat face, with corners of its own. */
function flat(out: Solid, corners: readonly V[]) {
	const [a, b, c] = corners as [V, V, V];
	const look = unit(cross(sub(b, a), sub(c, a)));
	const first = out.position.length / 3;
	for (const at of corners) {
		out.position.push(...at);
		out.normal.push(...look);
	}
	for (let k = 2; k < corners.length; k++)
		out.index.push(first, first + k - 1, first + k);
}
/** A cord from place to place, so thick. It has three sides, all of them flat, and no ends. */
export function cord(out: Solid, places: readonly V[], thick: number) {
	let [side] = across(sub(places[1]!, places[0]!));
	const rings = places.map((at, i) => {
		const ahead = unit(
			sub(
				places[Math.min(places.length - 1, i + 1)]!,
				places[Math.max(0, i - 1)]!,
			),
		);
		side = unit(sub(side, scale(ahead, dot(side, ahead))));
		const over = cross(ahead, side);
		return ringOf([0, 0], thick * 0.62, 3).map(([a, b]) =>
			add(add(at, side, a), over, b),
		);
	});
	for (const [i, next] of rings.entries())
		for (let k = 0; i && k < 3; k++) {
			const [a, b] = [rings[i - 1]![k]!, rings[i - 1]![(k + 1) % 3]!];
			const [c, d] = [next[k]!, next[(k + 1) % 3]!];
			flat(out, [a, b, c]);
			flat(out, [b, d, c]);
		}
}
/** A round one, that looks round as well. */
export function round(
	out: Solid,
	[x, z]: readonly [x: number, z: number],
	[from, to]: readonly [number, number],
	far: number,
	{ sides, lid = false }: { sides: number; lid?: boolean },
) {
	const first = out.position.length / 3;
	spun(
		out,
		[
			[far, from, 1, 0],
			[far, to, 1, 0],
		],
		sides,
	);
	if (lid) {
		const on = out.position.length / 3;
		for (const [k, [a, b]] of ringOf([0, 0], far, sides).entries()) {
			out.position.push(a, to, b);
			out.normal.push(0, 1, 0);
			if (k > 1) out.index.push(on, on + k, on + k - 1);
		}
	}
	bent(out, moved(x, 0, z), first);
}

/** What looks up looks along +z, and what lies ahead is down; its foot at z = 0: so what is made on the floor hangs on a wall. */
export const toFront =
	([x, y, z]: V): To =>
	([a, b, c]) => [x + a, y - c, z + b];
/** What looks along +z looks along -x, and its right is ahead: as on the wall to the right of whoever comes in. */
export const toLeft =
	([x, y, z]: V): To =>
	([a, b, c]) => [x - c, y + b, z + a];
/** What looks along +z looks up, and its upper side is behind; so what looks up looks back, along -z. */
export const toUp =
	([x, y, z]: V): To =>
	([a, b, c]) => [x + a, y + c, z - b];
/** Turned half round: it looks back. */
export const toRear =
	([x, y, z]: V): To =>
	([a, b, c]) => [x - a, y + b, z - c];
