import { randomOf } from "../random";
import { smooth, type V } from "../vector";
import { hash2, noise2 } from "../value-noise";
import { bankHigh, GROVE, halfAt } from "./grounds";
import type { Beside, Span } from "./tour";

/**
 * Bamboo (Moso) as a grove beside the way: where its canes stand, and the one cane that all of them are drawn from, bent,
 * turned and stretched each by its own numbers (./bamboo-glsl.ts).
 */

/** The cane as it is made: metres to its top and from knot to knot, half its width at the foot, and its lowest branch. */
export const cane = {
	high: 12.5,
	knot: 0.29,
	radius: 0.072,
	bare: 3.9,
} as const;
/** Of two that are as high one is so much thicker than the other. */
export const THICK = [0.8, 1.2] as const;
/** One that stands somewhere: its foot, how much it is stretched, how far its top leans out over x and z, and chances. */
export type Cane = {
	at: V;
	size: number;
	lean: readonly [number, number];
	turn: number;
	/** 0 to 1; and how old it is: from fresh green to straw. */
	seed: number;
	age: number;
};

/** Metres from one to the next, by the way and further off, where one looks but on a wall of them. */
const [NEAR, FAR] = [1.75, 1.3];
/** The canes on both sides of the way through `span`, those by it leaning over it. */
export function canesOf(span: Span, at: Beside, seed: number): Cane[] {
	const all: Cane[] = [];
	const long = span.to - span.from;
	const zero = at(span.from, 0, 0);
	for (const side of [-1, 1])
		for (const [from, to, step] of [
			[1.5, 8.5, NEAR],
			[8.5, GROVE - 0.8, FAR],
		] as const)
			for (let i = 0; i * step < long; i++)
				for (let j = 0; from + j * step < to; j++) {
					const chance = (use: number) =>
						hash2(i + side * 400, j + step * 100, seed + use * 71);
					if (chance(0) > 0.93) continue;
					const l = (i + 0.08 + 0.84 * chance(1)) * step;
					const s = span.from + l;
					const out = from + (j + 0.08 + 0.84 * chance(2)) * step;
					// (Behind the fence, and not at the very ends, where one goes in and out.)
					if (out < halfAt(span, s) + 1.15) continue;
					const ends = Math.min(l, long - l);
					if (ends < 2.4 + 2.5 * smooth(4, 14, out) * chance(3)) continue;
					const u = side * out;
					const foot = at(s, u, bankHigh(span, s, u) - 0.06);
					// Over the way they come together; elsewhere each goes as it likes.
					const over = at(s, u - side, 0);
					const plain = at(s, u, 0);
					const [ix, iz] = [over[0] - plain[0], over[2] - plain[2]];
					const inwards = 2.5 * smooth(9, 2, out) * (0.6 + 0.6 * chance(4));
					const any = 2 * Math.PI * chance(5);
					const loose = 0.5 + 0.9 * chance(6);
					all.push({
						at: foot,
						size: 0.84 + 0.3 * chance(7),
						lean: [
							ix * inwards + Math.cos(any) * loose,
							iz * inwards + Math.sin(any) * loose,
						],
						turn: 2 * Math.PI * chance(8),
						seed: chance(9),
						age: Math.min(
							1,
							0.25 * chance(10) +
								0.35 * noise2(foot[0] * 0.11 + zero[0], foot[2] * 0.11, 21) +
								(chance(11) > 0.95 ? 0.6 : 0),
						),
					});
				}
	return all;
}

/** What a cane is drawn from: its stem and its branches, and the sprays of leaves on them. */
export type CaneShape = {
	/** `part`: how far up the cane it goes along with it (0 to 1), its own radius, and 1 for a branch. */
	stem: {
		position: number[];
		normal: number[];
		part: number[];
		index: number[];
	};
	/**
	 * For each corner of a spray: the spray's foot, the corner's place on its picture (-1 to 1, 0 to 1), the way it hangs
	 * and the way across it, and `part`: how far up, its rank (those of the lowest stay the longest as one goes away), its
	 * size and which picture.
	 */
	leaves: {
		position: number[];
		corner: number[];
		down: number[];
		side: number[];
		part: number[];
		index: number[];
	};
};
/** Pictures of a spray (./bamboo-pictures.ts). */
export const SPRAYS = 4;
/** The share of its sprays that a cane further off keeps, each the larger for it. */
export const KEPT = 0.42;

/** The cane; `fine`: as one sees it near by, with its branches and all its sprays. */
export function caneShape(seed: number, fine: boolean): CaneShape {
	const random = randomOf(seed, 457);
	const stem: CaneShape["stem"] = {
		position: [],
		normal: [],
		part: [],
		index: [],
	};
	const leaves: CaneShape["leaves"] = {
		position: [],
		corner: [],
		down: [],
		side: [],
		part: [],
		index: [],
	};
	const { high, knot, radius, bare } = cane;
	const radiusAt = (y: number) =>
		radius * (1 - 0.18 * (y / high) - 0.66 * (y / high) ** 3);
	const [rings, sides] = fine ? [22, 9] : [8, 5];
	for (let j = 0; j <= rings; j++) {
		const y = (j / rings) * high;
		for (let k = 0; k <= sides; k++) {
			const a = ((k % sides) / sides) * 2 * Math.PI;
			const [c, s] = [Math.cos(a), Math.sin(a)];
			const r = j === rings ? 0.004 : radiusAt(y);
			stem.position.push(c * r, y, s * r);
			stem.normal.push(c, 0, s);
			stem.part.push(y / high, r, 0);
			if (!j || k === sides) continue;
			const v = j * (sides + 1) + k;
			const u = v - sides - 1;
			stem.index.push(u, v, u + 1, u + 1, v, v + 1);
		}
	}
	/** A thin branch from `from` by way of `bend` to `to`, on the cane's knot at `y`. */
	const twig = (places: readonly V[], y: number, thick: number) => {
		if (!fine) return;
		const first = stem.position.length / 3;
		places.forEach(([x, h, z], j) => {
			const r = thick * (1 - (0.75 * j) / (places.length - 1));
			for (let k = 0; k < 3; k++) {
				const a = (k / 3) * 2 * Math.PI;
				// (Out along the ground they go: their rounds stand upright.)
				const flat = Math.hypot(x, z) || 1;
				const n: V = [
					(-z / flat) * Math.cos(a),
					Math.sin(a),
					(x / flat) * Math.cos(a),
				];
				stem.position.push(x + n[0] * r, h + n[1] * r, z + n[2] * r);
				stem.normal.push(...n);
				stem.part.push(y / high, r, 1);
				if (!j) continue;
				const v = first + j * 3 + k;
				const w = first + j * 3 + ((k + 1) % 3);
				stem.index.push(v - 3, v, w - 3, w - 3, v, w);
			}
		});
	};
	const spray = (at: V, out: V, y: number, size: number) => {
		const rank = random();
		// (Drawn for the coarse cane too, or the two would not be the same trees.)
		const [a, b, picture] = [random(), random(), Math.floor(random() * SPRAYS)];
		if (!fine && rank > KEPT) return;
		const flat = Math.hypot(out[0], out[2]) || 1;
		const turn = Math.atan2(out[2] / flat, out[0] / flat) + (a - 0.5) * 2.2;
		// It hangs outwards and down, and lies more or less on its side.
		const falls = 0.25 + 0.85 * b;
		const down: V = [
			Math.cos(turn) * Math.cos(falls),
			-Math.sin(falls),
			Math.sin(turn) * Math.cos(falls),
		];
		const roll = (random() - 0.5) * 1.9;
		const side: V = [
			-Math.sin(turn) * Math.cos(roll) +
				Math.cos(turn) * Math.sin(falls) * Math.sin(roll),
			Math.cos(falls) * Math.sin(roll),
			Math.cos(turn) * Math.cos(roll) +
				Math.sin(turn) * Math.sin(falls) * Math.sin(roll),
		];
		const first = leaves.position.length / 3;
		for (const [x, v] of [
			[-1, 0],
			[1, 0],
			[1, 1],
			[-1, 1],
		] as const) {
			leaves.position.push(...at);
			leaves.corner.push(x, v);
			leaves.down.push(...down);
			leaves.side.push(...side);
			leaves.part.push(y / high, rank, size, picture);
		}
		leaves.index.push(first, first + 1, first + 2, first, first + 2, first + 3);
	};
	for (let n = Math.ceil(bare / knot); n * knot < high - 0.2; n++) {
		const y = n * knot;
		const up = (y - bare) / (high - bare);
		// (Below they are few.)
		if (random() > 0.45 + 1.6 * up) continue;
		const base = n * 2.6 + random();
		for (const k of [0, 1]) {
			const a = base + k * (0.9 + random()) + (n % 2) * Math.PI;
			const long =
				(0.75 + 1.35 * Math.sin(Math.PI * (0.18 + 0.72 * up))) *
				(k ? 0.6 : 1) *
				(0.8 + 0.4 * random());
			const [c, s] = [Math.cos(a), Math.sin(a)];
			const place = (t: number): V => {
				// Up at first, and bent down by its leaves.
				// (From within it, however thin that one is.)
				const flat = THICK[0] * radiusAt(y) + long * t * (1 - 0.12 * t);
				return [c * flat, y + long * (0.75 * t - 0.72 * t * t), s * flat];
			};
			twig([place(0), place(0.35), place(0.7), place(1)], y, 0.0085);
			const many = Math.round(2 + 3 * long);
			for (let j = 0; j < many; j++) {
				const t = 0.22 + (0.8 * (j + random())) / many;
				spray(place(t), [c, 0, s], y, 0.5 + 0.18 * random());
			}
		}
	}
	return { stem, leaves };
}
