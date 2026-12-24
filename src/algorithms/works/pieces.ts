import { counted, positive } from "../limits";
import { noise2 } from "../value-noise";
import {
	add,
	across,
	cross,
	dot,
	length,
	scale,
	sub,
	unit,
	type V,
} from "../vector";
import { stuffs, type Stuff } from "./stuffs";

export type Works = {
	position: number[];
	normal: number[];
	/** The stuff's number, shade, a chance, and how far it lies open to the light. */
	look: number[];
	/** Metres along its grain and across it. */
	grain: number[];
	index: number[];
};
export const works = (): Works => ({
	position: [],
	normal: [],
	look: [],
	grain: [],
	index: [],
});

/** What a piece is of, how light it is (about 1), and a whole number that its marks are drawn from. */
export type Of = { stuff: Stuff; shade?: number; seed?: number };

/** The most of anything in one piece: beyond, it is a slip that would go on for ever. */
export const MANY = 10_000;

/** Adds one corner; answers its number. */
export function corner(
	out: Works,
	at: V,
	normal: V,
	{ stuff, shade = 1, seed = 0 }: Of,
	grain: readonly [number, number],
	open = 1,
) {
	out.position.push(...at);
	out.normal.push(...normal);
	out.look.push(stuffs.indexOf(stuff), shade, seed, open);
	out.grain.push(...grain);
	return out.position.length / 3 - 1;
}

/**
 * A beam or a board from `a` to `b` through its middle: `tall` along `up`, `wide` across. Its grain runs
 * along it. `rough`: metres that its corners are out of true.
 */
export function beam(
	out: Works,
	a: V,
	b: V,
	[tall, wide]: readonly [number, number],
	of: Of & { up?: V; rough?: number },
) {
	positive("a beam's height", tall);
	positive("a beam's width", wide);
	const along = unit(sub(b, a));
	const long = length(sub(b, a));
	const right = unit(cross(along, of.up ?? [0, 1, 0]));
	const up = cross(right, along);
	const middle = mixed(a, b, 0.5);
	const { rough = 0, seed = 0 } = of;
	const at = (l: number, h: number, w: number): V => {
		const off = (k: number) =>
			rough * 2 * (noise2(l * 7 + k + seed * 1.7, h * 9 + w * 5 + k, 5) - 0.5);
		return add(
			add(
				add(middle, along, l * long * 0.5 + off(1)),
				up,
				h * tall * 0.5 + off(20),
			),
			right,
			w * wide * 0.5 + off(40),
		);
	};
	const face = (
		normal: V,
		corners: readonly (readonly [number, number, number])[],
		grains: readonly (readonly [number, number])[],
	) => {
		const [p, q, r, s] = corners.map(([l, h, w], i) =>
			corner(out, at(l, h, w), normal, of, grains[i]!),
		) as [number, number, number, number];
		out.index.push(p, r, q, p, s, r);
	};
	const [l, h, w] = [long / 2, tall / 2, wide / 2];
	const flat = (k: number) =>
		[
			[-l, -k],
			[l, -k],
			[l, k],
			[-l, k],
		] as const;
	face(
		up,
		[
			[-1, 1, -1],
			[1, 1, -1],
			[1, 1, 1],
			[-1, 1, 1],
		],
		flat(w),
	);
	face(
		scale(up, -1),
		[
			[-1, -1, 1],
			[1, -1, 1],
			[1, -1, -1],
			[-1, -1, -1],
		],
		flat(w),
	);
	face(
		right,
		[
			[-1, -1, 1],
			[-1, 1, 1],
			[1, 1, 1],
			[1, -1, 1],
		].map((c) => c as [number, number, number]),
		[
			[-l, -h],
			[-l, h],
			[l, h],
			[l, -h],
		],
	);
	face(
		scale(right, -1),
		[
			[1, -1, -1],
			[1, 1, -1],
			[-1, 1, -1],
			[-1, -1, -1],
		],
		[
			[l, -h],
			[l, h],
			[-l, h],
			[-l, -h],
		],
	);
	const end = [
		[-h, -w],
		[h, -w],
		[h, w],
		[-h, w],
	] as const;
	face(
		along,
		[
			[1, -1, -1],
			[1, -1, 1],
			[1, 1, 1],
			[1, 1, -1],
		],
		end,
	);
	face(
		scale(along, -1),
		[
			[-1, -1, 1],
			[-1, -1, -1],
			[-1, 1, -1],
			[-1, 1, 1],
		],
		end,
	);
}
export const mixed = (a: V, b: V, t: number): V => add(scale(a, 1 - t), b, t);

/**
 * A board of any outline without a hollow in it, `thick` through: `outline` is its upper face, each corner to the left
 * of the one before as one looks down on it. Its grain runs `along`.
 */
export function slab(
	out: Works,
	outline: readonly V[],
	thick: number,
	of: Of & { along: V },
) {
	counted("corners of a slab", outline.length, 3, MANY);
	positive("a slab's thickness", thick);
	const [o, p, q] = outline as readonly [V, V, V];
	const up = unit(cross(sub(p, o), sub(q, o)));
	const x = unit(sub(of.along, scale(up, dot(of.along, up))));
	const y = cross(up, x);
	const middle = scale(
		outline.reduce((sum, v) => add(sum, v, 1), [0, 0, 0] as V),
		1 / outline.length,
	);
	const grain = (v: V) => {
		const d = sub(v, middle);
		return [dot(d, x), dot(d, y)] as const;
	};
	const face = (places: readonly V[], normal: V, grains: readonly V[]) => {
		const own = places.map((v, i) =>
			corner(out, v, normal, of, [grains[i]![0], grains[i]![1]]),
		);
		for (let k = 1; k < own.length - 1; k++)
			out.index.push(own[0]!, own[k]!, own[k + 1]!);
	};
	const flat = (v: V): V => [...grain(v), 0];
	const under = outline.map((v) => add(v, up, -thick));
	face(outline, up, outline.map(flat));
	face([...under].reverse(), scale(up, -1), [...outline].reverse().map(flat));
	outline.forEach((a, i) => {
		const n = (i + 1) % outline.length;
		const b = outline[n]!;
		const long = length(sub(b, a));
		face([a, under[i]!, under[n]!, b], unit(cross(sub(b, a), up)), [
			[0, thick / 2, 0],
			[0, -thick / 2, 0],
			[long, -thick / 2, 0],
			[long, thick / 2, 0],
		]);
	});
}

/** A round thing along `line` (each place, and its radius), closed at both ends. `lump`: how far from round. */
export function tube(
	out: Works,
	line: readonly (readonly [V, number])[],
	of: Of & { sides?: number; lump?: number; open?: (t: number) => number },
) {
	const { sides = 7, lump = 0, seed = 0 } = of;
	counted("sides", sides, 3, MANY);
	counted("places along a tube", line.length, 2, MANY);
	positive("a tube's widest radius", Math.max(...line.map(([, r]) => r)));
	let aside: V = across(unit(sub(line[1]![0], line[0]![0])))[0];
	let gone = 0;
	const first = out.position.length / 3;
	line.forEach(([p, r], i) => {
		const before = line[Math.max(0, i - 1)]![0];
		const after = line[Math.min(line.length - 1, i + 1)]![0];
		if (i) gone += length(sub(p, before));
		const d = unit(sub(after, before));
		// Carried on from the last ring, so that it does not twist.
		aside = unit(sub(aside, scale(d, dot(aside, d))));
		const up = cross(d, aside);
		for (let k = 0; k <= sides; k++) {
			const a = ((k % sides) / sides) * Math.PI * 2;
			const n = add(scale(aside, Math.cos(a)), up, Math.sin(a));
			const own =
				r *
				(1 +
					lump *
						(noise2(
							Math.cos(a) * 1.7 + 9 + seed,
							Math.sin(a) * 1.7 + gone / (r * 5 + 0.2),
							7,
						) -
							0.5) *
						2);
			corner(
				out,
				add(p, n, own),
				n,
				of,
				[gone, (k / sides) * Math.PI * 2 * r],
				of.open?.(i / (line.length - 1)) ?? 1,
			);
			if (!i || k === sides) continue;
			const v = first + i * (sides + 1) + k;
			const u = v - sides - 1;
			out.index.push(u, u + 1, v, u + 1, v + 1, v);
		}
	});
	for (const end of [0, line.length - 1]) {
		const [p, r] = line[end]!;
		if (r < 0.01) continue;
		const other = line[end ? end - 1 : 1]![0];
		const n = unit(sub(p, other));
		const middle = corner(out, p, n, of, [0, 0]);
		const ring = first + end * (sides + 1);
		for (let k = 0; k < sides; k++)
			out.index.push(
				middle,
				...(end ? [ring + k, ring + k + 1] : [ring + k + 1, ring + k]),
			);
	}
}

/** A rope from `a` to `b` that hangs `sag` metres in its middle. */
export function rope(
	out: Works,
	a: V,
	b: V,
	sag: number,
	radius: number,
	of: Of,
	parts = 8,
) {
	counted("parts", parts, 1, MANY);
	const line = Array.from({ length: parts + 1 }, (_, i) => {
		const t = i / parts;
		return [
			add(mixed(a, b, t), [0, 1, 0], -sag * 4 * t * (1 - t)),
			radius,
		] as const;
	});
	tube(out, line, { sides: 5, ...of });
}

/** A chain from `a` to `b` that hangs `sag` metres: its links lie flat and upright by turns. */
export function chain(out: Works, a: V, b: V, sag: number, link = 0.115) {
	const many = Math.max(
		4,
		Math.round((length(sub(b, a)) + sag) / (link * 0.72)),
	);
	counted("links", many, 4, MANY);
	const at = (t: number) =>
		add(mixed(a, b, t), [0, 1, 0], -sag * 4 * t * (1 - t));
	for (let i = 0; i < many; i++) {
		const [p, q] = [at(i / many), at((i + 1) / many)];
		const d = unit(sub(q, p));
		const side = unit(cross(d, [0, 1, 0]));
		const w = i % 2 ? side : cross(side, d);
		const middle = mixed(p, q, 0.5);
		const ring = Array.from({ length: 7 }, (_, k): readonly [V, number] => {
			const u = (k / 6) * Math.PI * 2;
			return [
				add(
					add(middle, d, Math.cos(u) * link * 0.5),
					w,
					Math.sin(u) * link * 0.27,
				),
				0.0085,
			];
		});
		tube(out, ring, { stuff: "iron", seed: i % 7, sides: 3 });
	}
}

/** What is turned round an upright line at `foot`: its outline from the ground up, each a radius and a height. */
export function turned(
	out: Works,
	foot: V,
	outline: readonly (readonly [radius: number, high: number])[],
	of: Of & { sides?: number },
) {
	const { sides = 24 } = of;
	counted("sides", sides, 3, MANY);
	const first = out.position.length / 3;
	outline.forEach(([r, h], i) => {
		const [r0, h0] = outline[Math.max(0, i - 1)]!;
		const [r1, h1] = outline[Math.min(outline.length - 1, i + 1)]!;
		const slope = unit([h1 - h0, r0 - r1, 0]);
		for (let k = 0; k <= sides; k++) {
			const a = ((k % sides) / sides) * Math.PI * 2;
			const [c, s] = [Math.cos(a), Math.sin(a)];
			corner(
				out,
				[foot[0] + c * r, foot[1] + h, foot[2] + s * r],
				[c * slope[0], slope[1], s * slope[0]],
				of,
				[h, (k / sides) * Math.PI * 2 * Math.max(r, 0.3)],
			);
			if (!i || k === sides) continue;
			const v = first + i * (sides + 1) + k;
			const u = v - sides - 1;
			out.index.push(u, v, u + 1, u + 1, v, v + 1);
		}
	});
}

/** A post let into the ground at `foot`, `high` over it. */
export function post(
	out: Works,
	foot: V,
	high: number,
	radius: number,
	of: Of,
	lean: readonly [number, number] = [0, 0],
) {
	const top: V = [foot[0] + lean[0], foot[1] + high, foot[2] + lean[1]];
	tube(
		out,
		[
			[[foot[0], foot[1] - 0.5, foot[2]], radius * 1.08],
			[mixed(foot, top, 0.5), radius],
			[top, radius * 0.94],
		],
		{ sides: 8, lump: 0.12, ...of },
	);
}
