/** The pieces that things are put together from. Each is added to a box; metres, +y up. */
import { counted, listed, placed, positive, within } from "../limits";
import { triangulated } from "../triangles";
import {
	across,
	add,
	cross,
	dot,
	length,
	mix,
	scale,
	sub,
	unit,
	type V,
} from "../vector";
import { between, fit, type Way } from "./lines";
import type { Flat, Outline, Row } from "./sections";

/** A box of pieces: corners with the way each looks, and triangles. */
export type Solid = {
	position: number[];
	normal: number[];
	index: number[];
};
export const solid = (): Solid => ({ position: [], normal: [], index: [] });

/** The most sides, rows or places of one piece: beyond, it is a slip. */
const MANY = 1000;
const TAU = Math.PI * 2;

export const taken = (list: readonly number[], i: number): V => [
	list[i * 3]!,
	list[i * 3 + 1]!,
	list[i * 3 + 2]!,
];
export function corner(out: Solid, at: V, look: V) {
	out.position.push(...at);
	out.normal.push(...unit(look));
	return out.position.length / 3 - 1;
}
/** A triangle, turned to where its corners look. One that has come to nothing is left out. */
export function face(out: Solid, a: number, b: number, c: number) {
	const [p, q, r] = [a, b, c].map((i) => taken(out.position, i)) as [V, V, V];
	const way = cross(sub(q, p), sub(r, p));
	if (length(way) < 1e-14) return;
	const looks = [a, b, c].reduce(
		(sum, i) => sum + dot(way, taken(out.normal, i)),
		0,
	);
	if (looks < 0) out.index.push(a, c, b);
	else out.index.push(a, b, c);
}
/** Four corners, one after another round it, cut the shorter way across. */
export function four(out: Solid, a: number, b: number, c: number, d: number) {
	const far = (i: number, k: number) =>
		length(sub(taken(out.position, i), taken(out.position, k)));
	if (far(a, c) <= far(b, d)) {
		face(out, a, b, c);
		face(out, a, c, d);
	} else {
		face(out, a, b, d);
		face(out, b, c, d);
	}
}
/** Rows of as many corners, each joined to the next; of a `whole` row the last corner is joined to the first. */
function joined(
	out: Solid,
	rows: readonly (readonly number[])[],
	whole: boolean,
) {
	for (const [i, high] of rows.entries()) {
		const low = rows[i - 1];
		if (!low) continue;
		for (let k = whole ? 0 : 1; k < high.length; k++) {
			const j = (k + high.length - 1) % high.length;
			four(out, low[j]!, low[k]!, high[k]!, high[j]!);
		}
	}
}

/** A section turned round the upright line through the middle, as on a wheel. */
export function spun(out: Solid, rows: readonly Row[], sides = 36) {
	listed("rows of a section", rows, 2, MANY);
	counted("sides", sides, 3, MANY);
	for (const [far] of rows) within("how far out a section is", far, 0, 1e9);
	joined(
		out,
		rows.map(([far, up, lookOut, lookUp]) =>
			Array.from({ length: sides }, (_, k) => {
				const [c, s] = [
					Math.cos((k / sides) * TAU),
					Math.sin((k / sides) * TAU),
				];
				return corner(
					out,
					[far * c, up, far * s],
					[lookOut * c, lookUp, lookOut * s],
				);
			}),
		),
		true,
	);
}

/** A flat face, level, of an outline: one that has bays needs more care. */
function level(
	out: Solid,
	ring: readonly Flat[],
	up: number,
	look: 1 | -1,
	bays: boolean,
) {
	const own = ring.map(([x, z]) => corner(out, [x, up, z], [0, look, 0]));
	if (bays) {
		const cut = triangulated([ring.flat()]);
		for (let t = 0; t < cut.length; t += 3)
			face(out, own[cut[t]!]!, own[cut[t + 1]!]!, own[cut[t + 2]!]!);
		return;
	}
	for (let i = 2; i < own.length; i++) face(out, own[0]!, own[i - 1]!, own[i]!);
}
/**
 * A section carried round an outline: how far out of it (less than 0: in), and how high. It is closed below its first row
 * and above its last, if it is not to be `open` there. `bays`: its outline goes in again somewhere.
 */
export function boxed(
	out: Solid,
	outline: Outline,
	rows: readonly Row[],
	{ open, bays = false }: { open?: "below" | "both"; bays?: boolean } = {},
) {
	listed("rows of a section", rows, 2, MANY);
	joined(
		out,
		rows.map(([far, up, lookOut, lookUp]) =>
			outline(-far).map(({ at: [x, z], look }) =>
				corner(out, [x, up, z], [look[0] * lookOut, lookUp, look[1] * lookOut]),
			),
		),
		true,
	);
	const end = ([far, up]: Row, look: 1 | -1) =>
		level(
			out,
			outline(-far).map(({ at }) => at),
			up,
			look,
			bays,
		);
	if (!open) end(rows[0]!, -1);
	if (open !== "both") end(rows.at(-1)!, 1);
}

/** The ways that are square to a line all along it, `side` and `over`, without a twist. */
function frames(way: Way, up: V) {
	const dense = 240;
	const at = Array.from({ length: dense + 1 }, (_, i) => way(i / dense));
	const ahead = at.map((_, i) =>
		unit(sub(at[Math.min(dense, i + 1)]!, at[Math.max(0, i - 1)]!)),
	);
	const first = cross(ahead[0]!, up);
	let side = length(first) > 1e-6 ? unit(first) : across(ahead[0]!)[0];
	const rows = ahead.map((d) => {
		side = unit(sub(side, scale(d, dot(side, d))));
		return { side, over: cross(side, d) };
	});
	return (t: number) => {
		const far = Math.min(1, Math.max(0, t)) * dense;
		const i = Math.min(dense - 1, Math.floor(far));
		const [a, b] = [rows[i]!, rows[i + 1]!];
		return {
			at: way(t),
			side: unit(between(a.side, b.side, far - i)),
			over: unit(between(a.over, b.over, far - i)),
		};
	};
}
/** How thick something is: the same all along, or at every `t`. */
export type Thick = number | ((t: number) => number);
const thickOf = (thick: Thick) => (t: number) =>
	typeof thick === "number" ? thick : thick(t);

/**
 * An oval carried along a line, closed at both ends. `wide`: along `up`, as far as that is square to the line; `thick`: square to
 * both. `rows`: steps along it, `sides`: round it. With `open`, its far end is that of a pipe: so thick is its wall there, and
 * so far in one sees, as a share of its length.
 */
export function swept(
	out: Solid,
	way: Way,
	[wide, thick]: readonly [Thick, Thick],
	how: {
		up?: V;
		rows?: number;
		sides?: number;
		even?: number;
		open?: { wall: number; deep: number };
	} = {},
) {
	const { up = [0, 1, 0], rows = 12, sides = 8, even = 0.45, open } = how;
	counted("sides", sides, 3, MANY);
	const frame = frames(way, up);
	const [breadth, depth] = [thickOf(wide), thickOf(thick)];
	const steps = fit(way, rows, even);
	for (const t of steps) {
		positive("how wide a piece is", breadth(t));
		positive("how thick a piece is", depth(t));
	}
	/** `t` past 1 goes back again, inside. */
	const on = (t: number, turn: number): V => {
		const inside = t > 1;
		const own = inside ? 2 - t : t;
		const { at, side, over } = frame(own);
		const wall = inside ? open!.wall * 2 : 0;
		const [b, d] = [breadth(own) - wall, depth(own) - wall];
		return add(
			add(at, over, (b / 2) * Math.cos(turn)),
			side,
			(d / 2) * Math.sin(turn),
		);
	};
	const ring = (t: number, inward: 1 | -1) =>
		Array.from({ length: sides }, (_, k) => {
			const turn = (k / sides) * TAU;
			const own = t > 1 ? 2 - t : t;
			const { side, over } = frame(own);
			// Square to the line, an oval looks more to where it is flat.
			const [b, d] = [breadth(own), depth(own)];
			const plain = unit(
				add(scale(over, Math.cos(turn) / b), side, Math.sin(turn) / d),
			);
			const e = 2e-3;
			const [low, high] =
				t > 1
					? [Math.max(1 + 1e-9, t - e), t + e]
					: [Math.max(0, t - e), Math.min(1, t + e)];
			const ahead = sub(on(high, turn), on(low, turn));
			const about = sub(on(t, turn + 1e-3), on(t, turn - 1e-3));
			const look = unit(cross(ahead, about));
			// (On the inner side of a sharp bend the surface runs back for a moment: there only the oval counts.)
			const turned = scale(look, Math.sign(dot(look, plain)) || 1);
			const good = dot(turned, plain) > 0.35 ? turned : plain;
			return corner(out, on(t, turn), scale(good, inward));
		});
	const outer = steps.map((t) => ring(t, 1));
	joined(out, outer, true);
	const end = (t: number, look: 1 | -1) => {
		const { side, over } = frame(Math.min(t, 1));
		const d = scale(cross(over, side), look);
		const own = Array.from({ length: sides }, (_, k) =>
			corner(out, on(t, (k / sides) * TAU), d),
		);
		return { own, d };
	};
	const closed = (own: readonly number[]) => {
		for (let i = 2; i < own.length; i++)
			face(out, own[0]!, own[i - 1]!, own[i]!);
	};
	closed(end(0, -1).own);
	if (!open) {
		closed(end(1, 1).own);
		return;
	}
	positive("a pipe's wall", open.wall);
	within("how far one sees into a pipe", open.deep, 0.01, 1);
	if (open.wall * 2 >= Math.min(breadth(1), depth(1)))
		throw new RangeError("a pipe's wall leaves no hole in it");
	const lip = end(1, 1);
	const inner = Array.from({ length: sides }, (_, k) =>
		corner(out, on(1 + 1e-9, (k / sides) * TAU), lip.d),
	);
	joined(out, [lip.own, inner], true);
	const into = [0, 0.5, 1].map((t) => 1 + 1e-9 + t * open.deep);
	joined(
		out,
		into.map((t) => ring(t, -1)),
		true,
	);
	const { side, over } = frame(1 - open.deep);
	const back = cross(over, side);
	closed(
		Array.from({ length: sides }, (_, k) =>
			corner(out, on(into.at(-1)!, (k / sides) * TAU), back),
		),
	);
}

/** A round leg or a bar from `a` to `b`, so thick at each; `bevel`: metres taken off its ends' edges. */
export function post(
	out: Solid,
	a: V,
	b: V,
	[from, to]: readonly [number, number],
	{ sides = 12, bevel = 0.0015 }: { sides?: number; bevel?: number } = {},
) {
	positive("how thick a post is", Math.min(from, to));
	counted("sides", sides, 3, MANY);
	const long = length(sub(b, a));
	positive("how long a post is", long);
	within("a post's bevel", bevel, 0, Math.min(from, to, long) / 2);
	const ahead = unit(sub(b, a));
	const [side, over] = across(ahead);
	const lean = (from - to) / 2 / long;
	const ring = (t: number, less: number, look: (outward: V) => V) =>
		Array.from({ length: sides }, (_, k) => {
			const turn = (k / sides) * TAU;
			const outward = add(scale(side, Math.cos(turn)), over, Math.sin(turn));
			const far = mix(from, to, t) / 2 - less;
			return corner(
				out,
				add(add(a, ahead, t * long), outward, far),
				look(outward),
			);
		});
	const own = (outward: V) => add(outward, ahead, lean);
	const e = bevel / long;
	joined(out, [ring(e, 0, own), ring(1 - e, 0, own)], true);
	for (const [t, way] of [
		[0, -1],
		[1, 1],
	] as const) {
		const slant = (outward: V) => add(outward, ahead, way);
		if (bevel)
			joined(out, [ring(t, bevel, slant), ring(t ? 1 - e : e, 0, slant)], true);
		const end = ring(t, bevel, () => scale(ahead, way));
		for (let i = 2; i < end.length; i++)
			face(out, end[0]!, end[i - 1]!, end[i]!);
	}
}

export type Side = "-x" | "+x" | "-y" | "+y" | "-z" | "+z";
/**
 * A board or a box from any corner to the one across from it, its edges taken off by `bevel`. A side that nobody sees may be `hidden`: it
 * is left out, and the others run on to it.
 */
export function block(
	out: Solid,
	from: V,
	to: V,
	bevel = 0.0015,
	hidden: readonly Side[] = [],
) {
	const low = from.map((v, k) => Math.min(v, to[k]!)) as unknown as V;
	const high = from.map((v, k) => Math.max(v, to[k]!)) as unknown as V;
	const across = sub(high, low);
	for (const [k, name] of ["wide", "high", "deep"].entries())
		positive(`how ${name} a block is`, across[k]!);
	within("a block's bevel", bevel, 0, Math.min(...across) / 2);
	const seen = [0, 1, 2]
		.flatMap((k) => [
			[k, -1],
			[k, 1],
		])
		.filter(
			([k, s]) => !hidden.includes(`${s! < 0 ? "-" : "+"}${"xyz"[k!]}` as Side),
		) as [number, 1 | -1][];
	const shown = (k: number, s: number) =>
		seen.some(([axis, way]) => axis === k && way === s);
	const lookOf = (...ways: readonly [number, number][]) => {
		const look: [number, number, number] = [0, 0, 0];
		for (const [k, s] of ways) look[k] = s;
		return look;
	};
	/** The place of a side's corner; `at`: which end of each axis it is at. */
	const placeOf = (side: number, at: readonly number[]) =>
		at.map((s, k) => {
			const end = (s < 0 ? low : high)[k]!;
			return k !== side && shown(k, s) ? end - bevel * s : end;
		}) as unknown as V;
	const ends = [
		[-1, -1],
		[1, -1],
		[1, 1],
		[-1, 1],
	] as const;
	const flat = (look: V, places: readonly V[]) => {
		const own = places.map((at) => corner(out, at, look));
		for (let i = 2; i < own.length; i++)
			face(out, own[0]!, own[i - 1]!, own[i]!);
	};
	const spot = (...ways: readonly (readonly [number, number])[]) => {
		const at = [0, 0, 0];
		for (const [k, s] of ways) at[k] = s;
		return at;
	};
	for (const [k, s] of seen)
		flat(
			lookOf([k, s]),
			ends.map(([a, b]) =>
				placeOf(k, spot([k, s], [(k + 1) % 3, a], [(k + 2) % 3, b])),
			),
		);
	if (!bevel) return;
	for (const [i, [k, s]] of seen.entries())
		for (const [j, way] of seen.slice(i + 1)) {
			if (j === k) continue;
			const r = 3 - j - k;
			const [from, to] = [-1, 1].map((e) => spot([k, s], [j, way], [r, e])) as [
				number[],
				number[],
			];
			flat(lookOf([k, s], [j, way]), [
				placeOf(k, from),
				placeOf(k, to),
				placeOf(j, to),
				placeOf(j, from),
			]);
		}
	for (const x of [-1, 1])
		for (const y of [-1, 1])
			for (const z of [-1, 1])
				if (shown(0, x) && shown(1, y) && shown(2, z))
					flat(
						[x, y, z],
						[0, 1, 2].map((k) => placeOf(k, [x, y, z])),
					);
}

/** Which way a flat thing is thick, and what the two numbers of its outline are there. */
const planes = {
	/** [z, y] */
	x: ([a, b]: Flat, c: number): V => [c, b, a],
	/** [x, z] */
	y: ([a, b]: Flat, c: number): V => [a, c, b],
	/** [x, y] */
	z: ([a, b]: Flat, c: number): V => [a, b, c],
} as const;
/**
 * A flat thing of any outline, from `from` to `to` along `axis`. The outline is of [z, y] if that is x, of [x, z] if it
 * is y, and of [x, y] if it is z. Where it turns by less than `soft` degrees, its side looks round.
 */
export function plate(
	out: Solid,
	outline: readonly Flat[],
	axis: keyof typeof planes,
	[from, to]: readonly [number, number],
	soft = 35,
) {
	listed("places of an outline", outline, 3, MANY);
	for (const [i, place] of outline.entries())
		for (const v of place) placed(`place ${i} of an outline`, v);
	positive("how thick a plate is", to - from);
	const at = planes[axis];
	const count = outline.length;
	let area = 0;
	const sides = outline.map(([a, b], i): Flat => {
		const [c, d] = outline[(i + 1) % count]!;
		area += a * d - c * b;
		const long = Math.hypot(c - a, d - b);
		if (!(long > 0))
			throw new RangeError(`places ${i} and ${i + 1} of an outline are one`);
		return [(d - b) / long, (a - c) / long];
	});
	const outward = Math.sign(area);
	const least = Math.cos((soft * Math.PI) / 180);
	const lookOf = (own: Flat, next: Flat) => {
		const both = own[0] * next[0] + own[1] * next[1] > least;
		const [a, b] = both ? [own[0] + next[0], own[1] + next[1]] : own;
		return at([a * outward, b * outward], 0);
	};
	for (let i = 0; i < count; i++) {
		const j = (i + 1) % count;
		const own = sides[i]!;
		const [a, b] = [
			lookOf(own, sides[(i + count - 1) % count]!),
			lookOf(own, sides[j]!),
		];
		four(
			out,
			corner(out, at(outline[i]!, from), a),
			corner(out, at(outline[j]!, from), b),
			corner(out, at(outline[j]!, to), b),
			corner(out, at(outline[i]!, to), a),
		);
	}
	const cut = triangulated([outline.flat()]);
	for (const [end, way] of [
		[from, -1],
		[to, 1],
	] as const) {
		const own = outline.map((place) =>
			corner(out, at(place, end), at([0, 0], way)),
		);
		for (let t = 0; t < cut.length; t += 3)
			face(out, own[cut[t]!]!, own[cut[t + 1]!]!, own[cut[t + 2]!]!);
	}
}

/** Moves every corner from the `first` one on to where `to` has it, and turns the way it looks along with it. */
export function bent(out: Solid, to: (at: V) => V, first = 0) {
	const h = 1e-5;
	for (let i = first; i < out.position.length / 3; i++) {
		const [p, look] = [taken(out.position, i), taken(out.normal, i)];
		const [a, b] = across(look);
		const q = to(p);
		const turned = cross(sub(to(add(p, a, h)), q), sub(to(add(p, b, h)), q));
		for (let k = 0; k < 3; k++) {
			out.position[i * 3 + k] = q[k]!;
			out.normal[i * 3 + k] = unit(turned)[k]!;
		}
	}
}
