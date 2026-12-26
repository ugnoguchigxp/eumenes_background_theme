/** A skin that is of more than one stuff: cut where one goes over into another, and not laid over it. */
import { scored, type Solid } from "../../algorithms/solid";
import {
	across,
	add,
	cross,
	dot,
	length,
	scale,
	sub,
	unit,
	type V,
} from "../../algorithms/vector";
import type { StuffName } from "../../parts/household/kinds";
import type { Heap } from "./heap";
import type { To } from "./soft";

const placeOf = ({ position }: Solid, i: number) =>
	position.slice(i * 3, i * 3 + 3) as never as V;
const middleOf = (from: Solid, face: readonly number[]): V => {
	const [a, b, c] = face.map((i) => placeOf(from, i)) as [V, V, V];
	return [0, 1, 2].map((k) => (a[k]! + b[k]! + c[k]!) / 3) as never as V;
};
const facesOf = ({ index }: Solid) =>
	Array.from({ length: index.length / 3 }, (_, i) =>
		index.slice(i * 3, i * 3 + 3),
	);

/** Cuts a shape where it is `far` along `way`: only those of its faces that have their middle where `isIn` says. */
export function cut(
	out: Solid,
	way: V,
	fars: readonly number[],
	isIn: (at: V) => boolean = () => true,
) {
	for (const far of fars) {
		const own = Map.groupBy(facesOf(out), (face) => isIn(middleOf(out, face)));
		out.index = (own.get(true) ?? []).flat();
		scored(out, way, far);
		out.index = [...out.index, ...(own.get(false) ?? []).flat()];
	}
}
/** Puts each face of a shape into the box of what it is of, by where its middle is. */
export function sharedOut(
	from: Solid,
	into: Heap,
	stuffAt: (at: V) => StuffName | readonly [StuffName, name: string],
) {
	const known = new Map<string, number>();
	for (const face of facesOf(from)) {
		const of = stuffAt(middleOf(from, face));
		const [stuff, name] = typeof of === "string" ? [of, of] : of;
		const out = into.of(stuff, name);
		for (const i of face) {
			const called = `${i} ${name}`;
			let on = known.get(called);
			if (on === undefined) {
				on = out.position.length / 3;
				known.set(called, on);
				out.position.push(...placeOf(from, i));
				out.normal.push(...from.normal.slice(i * 3, i * 3 + 3));
			}
			out.index.push(on);
		}
	}
}

/** The other way round, its left at its right. */
export function mirrored(all: Heap) {
	for (const [, { box }] of all.boxes()) {
		for (const list of [box.position, box.normal])
			for (let i = 0; i < list.length; i += 3) list[i] = -list[i]!;
		for (let i = 0; i < box.index.length; i += 3)
			[box.index[i], box.index[i + 1]] = [box.index[i + 1]!, box.index[i]!];
	}
}

/** The three places that hold up what goes down along `down`: `from` is over what is between them, and no other place is lower. */
function heldBy(places: readonly V[], from: V, down: V): readonly [V, V, V] {
	const [side, over] = across(down);
	type Seen = { at: V; x: number; y: number; low: number };
	const seen = (at: V): Seen => {
		const off = sub(at, from);
		return { at, x: dot(off, side), y: dot(off, over), low: dot(off, down) };
	};
	const all = places.map(seen);
	/** Twice the area that the middle has with two of them: more than 0, if it is to their left. */
	const left = (a: Seen, b: Seen) => a.x * b.y - a.y * b.x;
	// (To begin with it is held by three that are far off and high up: each is left for one that is lower.)
	const far = 1e3;
	let held = [
		[-far, -far],
		[far, -far],
		[0, far],
	].map(([x, y]) => ({ at: from, x: x!, y: y!, low: -far * far })) as [
		Seen,
		Seen,
		Seen,
	];
	for (let step = 0; step < 500; step++) {
		const [a, b, c] = held;
		const [ab, ac] = [
			[b.x - a.x, b.y - a.y, b.low - a.low],
			[c.x - a.x, c.y - a.y, c.low - a.low],
		] as const;
		const whole = ab[0] * ac[1] - ab[1] * ac[0];
		const [p, q] = [
			(ab[2] * ac[1] - ac[2] * ab[1]) / whole,
			(ac[2] * ab[0] - ab[2] * ac[0]) / whole,
		];
		const under = ({ x, y, low }: Seen) =>
			low - a.low - p * (x - a.x) - q * (y - a.y);
		const next = all.reduce((least, it) =>
			under(it) > under(least) ? it : least,
		);
		if (under(next) < 1e-9) break;
		// (The middle stays between them: that is so with one of the three left out.)
		const tried = [
			[next, b, c],
			[a, next, c],
			[a, b, next],
		] as (typeof held)[];
		const roomIn = ([a, b, c]: typeof held) =>
			Math.min(left(a, b), left(b, c), left(c, a));
		held = tried.reduce((best, it) => (roomIn(it) > roomIn(best) ? it : best));
	}
	return [held[0].at, held[1].at, held[2].at];
}
/**
 * How something comes to lie that is let go as it is: it rolls on to the flat side that is right under its middle, and
 * from that to the next, until its middle is over the one it lies on. (Each time that is lower: so it comes to an end.)
 */
export function settled(all: Heap): To {
	const [places, skins]: [V[], [V, number][]] = [[], []];
	for (const [, { box }] of all.boxes())
		for (const face of facesOf(box)) {
			const [a, b, c] = face.map((i) => placeOf(box, i)) as [V, V, V];
			places.push(a, b, c);
			skins.push([middleOf(box, face), length(cross(sub(b, a), sub(c, a)))]);
		}
	const whole = skins.reduce((sum, [, skin]) => sum + skin, 0);
	const middle = [0, 1, 2].map((k) =>
		skins.reduce((sum, [at, skin]) => sum + (at[k]! * skin) / whole, 0),
	) as never as V;
	let down: V = [0, -1, 0];
	for (let i = 0; i < 50; i++) {
		const [a, b, c] = heldBy(places, middle, down);
		const look = unit(cross(sub(b, a), sub(c, a)));
		const next = dot(look, down) < 0 ? scale(look, -1) : look;
		if (length(sub(next, down)) < 1e-9) break;
		down = next;
	}
	// Turned the shortest way, until that looks down.
	const axis = cross(down, [0, -1, 0]);
	const c = -down[1];
	const turned: To = (at) =>
		add(
			add(scale(at, c), cross(axis, at)),
			axis,
			dot(axis, at) / (1 + Math.max(c, -0.999999)),
		);
	const foot = places.reduce(
		(low, at) => Math.min(low, turned(at)[1]),
		Infinity,
	);
	return (at) => {
		const [x, y, z] = turned(at);
		return [x, y - foot, z];
	};
}
/** Which way something looks that looked along `way`, after it has been moved. */
export const wayBy = (to: To, at: V, way: V): V =>
	unit(sub(to(at.map((v, k) => v + way[k]! * 1e-3) as never as V), to(at)));
