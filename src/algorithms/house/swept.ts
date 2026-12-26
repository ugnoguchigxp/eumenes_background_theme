/** What is drawn along a line: a rail that is bent, a beam of steel, a handrail, a ring of iron. */
import { add, cross, sub, unit, type V } from "../vector";
import { type Built, corner, type Frame, type Of, type P } from "./pieces";

/** An outline across the line, going round to the left as seen by who looks along it: metres to the right, and up. */
export type Section = readonly P[];

export const oblong = (wide: number, high: number): Section => [
	[-wide / 2, -high / 2],
	[wide / 2, -high / 2],
	[wide / 2, high / 2],
	[-wide / 2, high / 2],
];
export const rounded = (wide: number, sides = 8, high = wide): Section =>
	Array.from({ length: sides }, (_, k): P => {
		const a = ((k + 0.5) / sides) * 2 * Math.PI;
		return [(Math.cos(a) * wide) / 2, (Math.sin(a) * high) / 2];
	});
/** Two flanges with a web between them, as steel beams have. */
export function flanged(
	wide: number,
	high: number,
	thick = 0.018,
	web = 0.012,
	top = wide,
): Section {
	const [w, t, h, s] = [wide / 2, top / 2, high / 2, web / 2];
	return [
		[-w, -h],
		[w, -h],
		[w, thick - h],
		[s, thick - h],
		[s, h - thick],
		[t, h - thick],
		[t, h],
		[-t, h],
		[-t, h - thick],
		[-s, h - thick],
		[-s, thick - h],
		[-w, thick - h],
	];
}
/** A rail as trains go on: a broad foot, a thin web and a narrow head. `size`: how high it is. */
export const railed = (size = 0.13): Section =>
	flanged(size * 0.84, size, size * 0.13, size * 0.12, size * 0.5);

type Put = {
	/** Which way is up across the line, where that is not plain. */
	up?: V;
	/** Which way is to its right all along, for what is bent in one plane. */
	right?: V;
	/** Its sides run into one another, as a tube's do; its ends are shut. */
	smooth?: boolean;
	ends?: boolean;
	open?: number;
	/** How wide it is at each place, as a part of its section. */
	taper?: (t: number) => P;
};
/** Draws the outline along the line. What is bent sharply is mitred there. */
export function swept(
	out: Built,
	f: Frame,
	line: readonly V[],
	section: Section,
	of: Of,
	{ up = [0, 1, 0], right: fixed, smooth, ends, open = 1, taper }: Put = {},
) {
	const many = line.length;
	const long = [0];
	for (let i = 1; i < many; i++) {
		const [a, b] = [line[i - 1]!, line[i]!];
		long.push(long[i - 1]! + Math.hypot(...sub(b, a)));
	}
	const rings = line.map((at, i) => {
		const [before, after] = [
			line[Math.max(0, i - 1)]!,
			line[Math.min(many - 1, i + 1)]!,
		];
		const along = unit(sub(after, before));
		const right = fixed ?? unit(cross(along, up));
		const [w, h] = taper?.(long[i]! / long.at(-1)!) ?? [1, 1];
		return { at, along, right, over: cross(right, along), w, h };
	});
	const place = (i: number, [r, o]: P): V => {
		const { at, right, over, w, h } = rings[i]!;
		return add(add(at, right, r * w), over, o * h);
	};
	const way = (i: number, [r, o]: P): V => {
		const { right, over } = rings[i]!;
		return unit(add(add([0, 0, 0], right, r), over, o));
	};
	const sides = section.length;
	const outward = section.map((p, k): P => {
		const q = section[(k + 1) % sides]!;
		return [q[1] - p[1], p[0] - q[0]];
	});
	const normals = section.map((_, k): readonly [P, P] => {
		const own = outward[k]!;
		if (!smooth) return [own, own];
		const both = (a: P, b: P): P => [a[0] + b[0], a[1] + b[1]];
		return [
			both(own, outward[(k + sides - 1) % sides]!),
			both(own, outward[(k + 1) % sides]!),
		];
	});
	let gone = 0;
	for (let k = 0; k < sides; k++) {
		const [p, q] = [section[k]!, section[(k + 1) % sides]!];
		const wide = Math.hypot(q[0] - p[0], q[1] - p[1]);
		const [np, nq] = normals[k]!;
		const first = out.position.length / 3;
		for (let i = 0; i < many; i++) {
			corner(out, f, place(i, p), way(i, np), of, [long[i]!, gone], open);
			corner(
				out,
				f,
				place(i, q),
				way(i, nq),
				of,
				[long[i]!, gone + wide],
				open,
			);
			if (!i) continue;
			const a = first + (i - 1) * 2;
			out.index.push(a, a + 2, a + 3, a, a + 3, a + 1);
		}
		gone += wide;
	}
	if (!ends) return;
	for (const [i, side] of [
		[0, -1],
		[many - 1, 1],
	] as const) {
		const { along } = rings[i]!;
		const n: V = [along[0] * side, along[1] * side, along[2] * side];
		const own = section.map((p) => corner(out, f, place(i, p), n, of, p, open));
		for (let k = 2; k < sides; k++)
			out.index.push(
				own[0]!,
				own[side < 0 ? k - 1 : k]!,
				own[side < 0 ? k : k - 1]!,
			);
	}
}

/** Places on a bow about a middle, in the plane of two ways: from one angle to another, in so many steps. */
export const bow = (
	middle: V,
	[u, v]: readonly [V, V],
	radius: P | number,
	from: number,
	to: number,
	steps: number,
): V[] => {
	const [ru, rv] = typeof radius === "number" ? [radius, radius] : radius;
	return Array.from({ length: steps + 1 }, (_, k) => {
		const a = from + ((to - from) * k) / steps;
		return add(add(middle, u, ru * Math.cos(a)), v, rv * Math.sin(a));
	});
};

/** A flat strip along a line in one plane, seen from both sides alike: for bars too thin for their own thickness to be seen. */
export function ribbon(
	out: Built,
	f: Frame,
	line: readonly V[],
	wide: number,
	/** Which way it looks. */
	face: V,
	of: Of,
	open = 1,
) {
	const many = line.length;
	const closed =
		many > 3 && Math.hypot(...sub(line[0]!, line[many - 1]!)) < 1e-6;
	const sides = line.map((at, i) => {
		const before = i || !closed ? line[Math.max(0, i - 1)]! : line[many - 2]!;
		const after =
			i < many - 1 || !closed ? line[Math.min(many - 1, i + 1)]! : line[1]!;
		const right = unit(cross(sub(after, before), face));
		return [add(at, right, wide / 2), add(at, right, -wide / 2)] as const;
	});
	for (const way of [1, -1]) {
		const normal: V = [face[0] * way, face[1] * way, face[2] * way];
		let [first, gone] = [out.position.length / 3, 0];
		for (const [i, [p, q]] of sides.entries()) {
			if (i) gone += Math.hypot(...sub(line[i]!, line[i - 1]!));
			corner(out, f, p, normal, of, [gone, 0], open);
			corner(out, f, q, normal, of, [gone, wide], open);
			if (!i) continue;
			const a = first;
			first += 2;
			out.index.push(
				...(way > 0
					? [a, a + 2, a + 3, a, a + 3, a + 1]
					: [a, a + 3, a + 2, a, a + 1, a + 3]),
			);
		}
	}
}
