/** Shapes that go with bones, corner by corner: what a goat has on it that its skin has not. */
export type P3 = readonly [number, number, number];
/** By which bones a corner is held, and how much by each. */
export type Held = readonly (readonly [bone: number, much: number])[];

export const add = (a: P3, b: P3, by = 1): P3 => [
	a[0] + b[0] * by,
	a[1] + b[1] * by,
	a[2] + b[2] * by,
];
export const sub = (a: P3, b: P3): P3 => add(a, b, -1);
export const dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: P3, b: P3): P3 => [
	a[1] * b[2] - a[2] * b[1],
	a[2] * b[0] - a[0] * b[2],
	a[0] * b[1] - a[1] * b[0],
];
export const unit = (a: P3): P3 =>
	add([0, 0, 0], a, 1 / (Math.hypot(...a) || 1));
export const between = (a: P3, b: P3, t: number): P3 => add(a, sub(b, a), t);

export class Shape {
	at: number[] = [];
	colour: number[] = [];
	of: number[] = [];
	hold: number[] = [];
	index: number[] = [];

	corner(at: P3, rgb: P3, held: Held) {
		this.at.push(...at);
		this.colour.push(...rgb);
		for (let k = 0; k < 4; k++) {
			this.of.push(held[k]?.[0] ?? 0);
			this.hold.push(held[k]?.[1] ?? 0);
		}
		return this.at.length / 3 - 1;
	}
	face(...corners: number[]) {
		for (let i = 2; i < corners.length; i++)
			this.index.push(corners[0]!, corners[i - 1]!, corners[i]!);
	}
	/** Loops of as many places each, one after the other along something, seen from without. */
	loops(
		rows: readonly { places: readonly P3[]; rgb: P3; held: Held }[],
		{ round = true, ends = true, closed = false } = {},
	) {
		const n = rows[0]!.places.length;
		const ids = rows.map(({ places, rgb, held }) =>
			places.map((at) => this.corner(at, rgb, held)),
		);
		for (let k = 0; k < rows.length - (closed ? 0 : 1); k++)
			for (let i = 0; i < n - (round ? 0 : 1); i++) {
				const [a, b] = [ids[k]!, ids[(k + 1) % rows.length]!];
				const j = (i + 1) % n;
				this.face(a[i]!, a[j]!, b[j]!, b[i]!);
			}
		if (ends && !closed) {
			this.face(...ids[0]!.toReversed());
			this.face(...ids.at(-1)!);
		}
	}
	/** A rod along a line, so thick at each place; `flat`: how much thinner it is one way than the other, `side` being the broad one. */
	rod(
		line: readonly P3[],
		{
			thick,
			rgb,
			held,
			sides = 6,
			flat = 1,
			side = [1, 0, 0],
		}: {
			thick: (t: number) => number;
			rgb: (t: number) => P3;
			held: (t: number) => Held;
			sides?: number;
			flat?: number;
			side?: P3;
		},
	) {
		let across = side;
		this.loops(
			line.map((at, i) => {
				const t = i / (line.length - 1);
				const way = unit(
					sub(
						line[Math.min(i + 1, line.length - 1)]!,
						line[Math.max(i - 1, 0)]!,
					),
				);
				across = unit(add(across, way, -dot(across, way)));
				const up = cross(way, across);
				return {
					places: Array.from({ length: sides }, (_, k) => {
						const a = (2 * Math.PI * k) / sides;
						const out = add(at, across, thick(t) * Math.cos(a));
						return add(out, up, thick(t) * flat * Math.sin(a));
					}),
					rgb: rgb(t),
					held: held(t),
				};
			}),
		);
	}
}
/** A smooth line through places, with so many steps from each to the next. */
export function curve(points: readonly P3[], steps: number): P3[] {
	const all = [
		add(points[0]!, sub(points[0]!, points[1]!)),
		...points,
		add(points.at(-1)!, sub(points.at(-1)!, points.at(-2)!)),
	];
	const out: P3[] = [];
	for (let i = 1; i < all.length - 2; i++)
		for (let k = 0; k < steps; k++) {
			const t = k / steps;
			const [a, b, c, d] = all.slice(i - 1, i + 3) as [P3, P3, P3, P3];
			out.push(
				[0, 1, 2].map(
					(j) =>
						0.5 *
						(2 * b[j]! +
							(c[j]! - a[j]!) * t +
							(2 * a[j]! - 5 * b[j]! + 4 * c[j]! - d[j]!) * t * t +
							(3 * b[j]! - a[j]! - 3 * c[j]! + d[j]!) * t ** 3),
				) as unknown as P3,
			);
		}
	return [...out, points.at(-1)!];
}

/** The skin of an animal, to lay something on it. */
export type Skin = {
	at: Float32Array;
	index: Uint32Array;
	of: Uint8Array;
	hold: Uint8Array;
};
/** The furthest place of the skin on a line from within, and by what it is held there. */
export function onSkin(
	{ at, index, of, hold }: Skin,
	from: P3,
	way: P3,
): { at: P3; held: Held } | undefined {
	const place = (i: number): P3 => [at[i * 3]!, at[i * 3 + 1]!, at[i * 3 + 2]!];
	let far = 0;
	let near: number | undefined;
	for (let i = 0; i < index.length; i += 3) {
		const [a, b, c] = [
			place(index[i]!),
			place(index[i + 1]!),
			place(index[i + 2]!),
		];
		const [e, f] = [sub(b, a), sub(c, a)];
		const p = cross(way, f);
		const det = dot(e, p);
		if (Math.abs(det) < 1e-12) continue;
		const s = sub(from, a);
		const u = dot(s, p) / det;
		if (u < 0 || u > 1) continue;
		const q = cross(s, e);
		const v = dot(way, q) / det;
		if (v < 0 || u + v > 1) continue;
		const t = dot(f, q) / det;
		if (t <= far) continue;
		far = t;
		near = u > 0.5 ? index[i + 1]! : v > 0.5 ? index[i + 2]! : index[i]!;
	}
	if (near === undefined) return undefined;
	const own = near;
	return {
		at: add(from, way, far),
		held: [0, 1, 2, 3].map(
			(k) => [of[own * 4 + k]!, hold[own * 4 + k]! / 255] as const,
		),
	};
}
