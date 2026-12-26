/**
 * The pieces that a house's outer side is put together from: faces with holes in them, boards, bars and what is turned. Each
 * is added to a box, in a frame: a place and a turn, so that a wall is always written as if it stood along x and looked along +z.
 */
import { triangulated } from "../triangles";
import { add, cross, dot, length, scale, sub, unit, type V } from "../vector";
import { stuffs, type HouseStuff } from "./stuffs";

export type Rgb = readonly [red: number, green: number, blue: number];
export const toned = (tint: Rgb, by: number): Rgb => [
	tint[0] * by,
	tint[1] * by,
	tint[2] * by,
];
/** What a piece is of; its colour as it is to be seen, 0 to 1; and a whole number, 0 to 255, that its marks are drawn from. */
export type Of = { stuff: HouseStuff; tint: Rgb; seed?: number };
/** Corners, and triangles going round as seen from outside. */
export type Built = {
	position: number[];
	normal: number[];
	/** Metres along its courses or its grain, and up across them. */
	grain: number[];
	tint: number[];
	/** The stuff's number, `seed`, and how far it lies open to the light, 0 to 255. */
	look: number[];
	index: number[];
};
export const built = (): Built => ({
	position: [],
	normal: [],
	grain: [],
	tint: [],
	look: [],
	index: [],
});

export type Frame = { at: V; x: V; y: V; z: V };
/** A place turned to the left by so much about the upright, seen from above: at 0 it looks along +z. */
export const frame = ([x, y, z]: V, turn = 0): Frame => ({
	at: [x, y, z],
	x: [Math.cos(turn), 0, -Math.sin(turn)],
	y: [0, 1, 0],
	z: [Math.sin(turn), 0, Math.cos(turn)],
});
export const way = ({ x, y, z }: Frame, [a, b, c]: V): V => [
	x[0] * a + y[0] * b + z[0] * c,
	x[1] * a + y[1] * b + z[1] * c,
	x[2] * a + y[2] * b + z[2] * c,
];
export const point = (f: Frame, p: V): V => add(f.at, way(f, p));
/** A frame within another one. */
export const within = (f: Frame, at: V, turn = 0): Frame => {
	const own = frame(at, turn);
	return {
		at: point(f, at),
		x: way(f, own.x),
		y: way(f, own.y),
		z: way(f, own.z),
	};
};

export type P = readonly [x: number, y: number];
/** Adds one corner; answers its number. */
export function corner(
	out: Built,
	f: Frame,
	at: V,
	normal: V,
	{ stuff, tint, seed = 0 }: Of,
	grain: P,
	open = 1,
) {
	out.position.push(...point(f, at));
	out.normal.push(...way(f, normal));
	out.grain.push(...grain);
	out.tint.push(...tint);
	out.look.push(stuffs.indexOf(stuff), seed, Math.round(255 * open));
	return out.position.length / 3 - 1;
}
/** Adds all of what was built elsewhere, in a frame. */
export function joined(out: Built, f: Frame, own: Built) {
	const first = out.position.length / 3;
	for (let i = 0; i < own.position.length; i += 3) {
		const three = (of: readonly number[]): V => [
			of[i]!,
			of[i + 1]!,
			of[i + 2]!,
		];
		out.position.push(...point(f, three(own.position)));
		out.normal.push(...way(f, three(own.normal)));
	}
	for (const name of ["grain", "tint", "look"] as const)
		for (const v of own[name]) out[name].push(v);
	for (const i of own.index) out.index.push(first + i);
}
/** Four corners round a flat face, to the left as seen from before it. Its grain is counted along the first side from `from`. */
export function quad(
	out: Built,
	f: Frame,
	four: readonly [V, V, V, V],
	of: Of,
	{
		open = [1, 1, 1, 1],
		from = [0, 0] as P,
	}: { open?: readonly number[]; from?: P } = {},
) {
	const [a, b, , d] = four;
	const along = unit(sub(b, a));
	const normal = unit(cross(along, sub(d, a)));
	const up = cross(normal, along);
	const own = four.map((p, i) => {
		const off = sub(p, a);
		return corner(
			out,
			f,
			p,
			normal,
			of,
			[from[0] + dot(off, along), from[1] + dot(off, up)],
			open[i],
		);
	}) as [number, number, number, number];
	out.index.push(own[0], own[1], own[2], own[0], own[2], own[3]);
}
/** A board between two corners. Its grain runs along the longest of its sides; with `laid`, along x and up, as a wall's does. `but`: sides that nobody sees. */
export function board(
	out: Built,
	f: Frame,
	low: V,
	high: V,
	of: Of,
	{
		but = "",
		laid = false,
		open = 1,
	}: { but?: string; laid?: boolean; open?: number } = {},
) {
	const [x0, y0, z0] = low;
	const [x1, y1, z1] = high;
	const sides = [x1 - x0, y1 - y0, z1 - z0];
	const most = laid ? -1 : sides.indexOf(Math.max(...sides));
	const face = (
		name: string,
		normal: V,
		four: readonly [V, V, V, V],
		axes: readonly [0 | 1 | 2, 0 | 1 | 2],
	) => {
		if (but.includes(name)) return;
		// (Of the two ways that the face goes, the grain has the longer one of the board.)
		const [u, v] = axes[1] === most ? [axes[1], axes[0]] : axes;
		const own = four.map((p) =>
			corner(out, f, p, normal, of, [p[u], p[v]], open),
		) as [number, number, number, number];
		out.index.push(own[0], own[1], own[2], own[0], own[2], own[3]);
	};
	face(
		"f",
		[0, 0, 1],
		[
			[x0, y0, z1],
			[x1, y0, z1],
			[x1, y1, z1],
			[x0, y1, z1],
		],
		[0, 1],
	);
	face(
		"b",
		[0, 0, -1],
		[
			[x1, y0, z0],
			[x0, y0, z0],
			[x0, y1, z0],
			[x1, y1, z0],
		],
		[0, 1],
	);
	face(
		"r",
		[1, 0, 0],
		[
			[x1, y0, z1],
			[x1, y0, z0],
			[x1, y1, z0],
			[x1, y1, z1],
		],
		[2, 1],
	);
	face(
		"l",
		[-1, 0, 0],
		[
			[x0, y0, z0],
			[x0, y0, z1],
			[x0, y1, z1],
			[x0, y1, z0],
		],
		[2, 1],
	);
	face(
		"t",
		[0, 1, 0],
		[
			[x0, y1, z1],
			[x1, y1, z1],
			[x1, y1, z0],
			[x0, y1, z0],
		],
		[0, 2],
	);
	face(
		"d",
		[0, -1, 0],
		[
			[x0, y0, z0],
			[x1, y0, z0],
			[x1, y0, z1],
			[x0, y0, z1],
		],
		[0, 2],
	);
}
/** A bar from `a` to `b`, `wide` across and `thick` along `up`. */
export function bar(
	out: Built,
	f: Frame,
	a: V,
	b: V,
	wide: number,
	thick: number,
	of: Of,
	up: V = [0, 1, 0],
) {
	const along = unit(sub(b, a));
	const right = unit(cross(along, up));
	const over = cross(right, along);
	const long = length(sub(b, a));
	const at = (l: number, r: number, o: number): V =>
		add(
			add(add(a, along, l * long), right, (r * wide) / 2),
			over,
			(o * thick) / 2,
		);
	const face = (
		n: V,
		four: readonly (readonly [number, number, number])[],
		g: (c: readonly [number, number, number]) => P,
	) => {
		const own = four.map((c) => corner(out, f, at(...c), n, of, g(c))) as [
			number,
			number,
			number,
			number,
		];
		out.index.push(own[0], own[1], own[2], own[0], own[2], own[3]);
	};
	const [w, t] = [wide / 2, thick / 2];
	face(
		over,
		[
			[0, 1, 1],
			[1, 1, 1],
			[1, -1, 1],
			[0, -1, 1],
		],
		([l, r]) => [l * long, r * w],
	);
	face(
		scale(over, -1),
		[
			[0, -1, -1],
			[1, -1, -1],
			[1, 1, -1],
			[0, 1, -1],
		],
		([l, r]) => [l * long, r * w],
	);
	face(
		right,
		[
			[0, 1, -1],
			[1, 1, -1],
			[1, 1, 1],
			[0, 1, 1],
		],
		([l, , o]) => [l * long, o * t],
	);
	face(
		scale(right, -1),
		[
			[0, -1, 1],
			[1, -1, 1],
			[1, -1, -1],
			[0, -1, -1],
		],
		([l, , o]) => [l * long, o * t],
	);
	face(
		along,
		[
			[1, 1, 1],
			[1, 1, -1],
			[1, -1, -1],
			[1, -1, 1],
		],
		([, r, o]) => [r * w, o * t],
	);
	face(
		scale(along, -1),
		[
			[0, 1, -1],
			[0, 1, 1],
			[0, -1, 1],
			[0, -1, -1],
		],
		([, r, o]) => [r * w, o * t],
	);
}
/** A flat face with holes, along x and y at `z`, looking along +z. */
export function sheet(
	out: Built,
	f: Frame,
	outline: readonly P[],
	holes: readonly (readonly P[])[],
	z: number,
	of: Of,
	open: (at: P) => number = () => 1,
) {
	const rings = [outline, ...holes];
	const first = out.position.length / 3;
	for (const ring of rings)
		for (const p of ring)
			corner(out, f, [p[0], p[1], z], [0, 0, 1], of, p, open(p));
	// (It goes by x and z, from above: up here is away there.)
	const index = triangulated(
		rings.map((ring) => ring.flatMap(([x, y]) => [x, -y])),
	);
	for (const k of index) out.index.push(first + k);
}
/** What is turned about an upright line at `foot`: its outline from the ground up, each a radius and a height. */
export function turned(
	out: Built,
	f: Frame,
	foot: V,
	rows: readonly P[],
	of: Of,
	sides = 12,
) {
	const first = out.position.length / 3;
	rows.forEach(([r, h], i) => {
		const [r0, h0] = rows[Math.max(0, i - 1)]!;
		const [r1, h1] = rows[Math.min(rows.length - 1, i + 1)]!;
		const slope = unit([h1 - h0, r0 - r1, 0]);
		for (let k = 0; k <= sides; k++) {
			const a = ((k % sides) / sides) * Math.PI * 2;
			const [c, s] = [Math.cos(a), Math.sin(a)];
			corner(
				out,
				f,
				[foot[0] + c * r, foot[1] + h, foot[2] + s * r],
				[c * slope[0], slope[1], s * slope[0]],
				of,
				[(k / sides) * Math.PI * 2 * Math.max(r, 0.05), h],
			);
			if (!i || k === sides) continue;
			const v = first + i * (sides + 1) + k;
			const u = v - sides - 1;
			out.index.push(u, v, u + 1, u + 1, v, v + 1);
		}
	});
}
