/**
 * The ground where somebody digs, in numbers: a patch of loose earth that becomes a hole with earth round it, a heap to one
 * side of it, and what is in the air between the two. As nothing goes down into the ground of a stage, the floor of the
 * hole is that ground, and what is round it stands so much the higher. All from its middle, +x being the left of whoever
 * digs and +z away from them.
 */
import { randomOf } from "../../algorithms/random";
import { STROKE, STROKES, strokesTo } from "../../algorithms/strokes";
import { clamp, gently, mix, type V } from "../../algorithms/vector";

/** How many corners there are round it, and at what parts of the way out: on its floor, up its wall, over the edge and down, and out to where it is the ground again. */
const ROUND = 30;
const OUT = [
	0, 0.3, 0.48, 0.55, 0.62, 0.7, 0.79, 0.9, 1.02, 1.16, 1.32,
] as const;
/** The same of the heap, which has as many in fewer rings. */
const HEAPED = [0, 0.17, 0.34, 0.5, 0.66, 0.82, 1] as const;
const LUMPS = 30;
/** Metres that the outermost of it is under the ground: that is not quite even. */
const UNDER = 0.05;
const FLOOR = 0.012;
/** Where the heap is, how far it goes each way, and how high it is in the end. */
const HEAP = { at: [0.93, 0.1], far: [0.29, 0.26], high: 0.17 } as const;
/** Where earth leaves the blade, how fast, and metres a second that it gets faster downwards each second. */
export const FLUNG = { at: [0.77, 0.66, 0.07], way: [0.15, 1.3, 0.1] } as const;
const FALLS = 9.8;

type Rgb = readonly [number, number, number];
const colours = {
	/** From the dark within up to where light falls on it, and what is dry. */
	deep: [0.105, 0.085, 0.072],
	wall: [0.225, 0.175, 0.138],
	loose: [0.385, 0.31, 0.25],
	snow: [0.88, 0.895, 0.93],
} satisfies Record<string, Rgb>;
const mixed = (a: Rgb, b: Rgb, t: number): Rgb => [
	mix(a[0], b[0], t),
	mix(a[1], b[1], t),
	mix(a[2], b[2], t),
];

/** How far it has been dug, how much the ground heaves over what is under it, and which stroke's earth has been in the air for how long. */
export type Dug = {
	much: number;
	heaves: number;
	stroke: number;
	since: number;
};
/** The other way round from `gently`: how far along it is that so much of a way has been gone. */
const ungently = (much: number) =>
	0.5 - Math.sin(Math.asin(1 - 2 * clamp(much, 0, 1)) / 3);
/**
 * How it is so many seconds after it began to come open, being `open` so far. If somebody digs it, how many strokes that
 * takes follows from the two; if it comes open by itself, there are none.
 */
export function dugAt(seconds: number, open: number): Dug {
	const none = { heaves: 0, stroke: -1, since: 0 };
	if (open <= 0 || open >= 1 || !Number.isFinite(seconds))
		return { ...none, much: open >= 1 ? 1 : 0 };
	const many = strokesTo(seconds / ungently(open));
	if (many < 1) return { ...none, much: open };
	const stroke = Math.min(many - 1, Math.floor(seconds / STROKE));
	const t = seconds - stroke * STROKE;
	const { bears, heaved, up, flings, lands } = STROKES;
	const last = stroke === many - 1;
	const goes = (a: number, b: number) => gently(clamp((t - a) / (b - a), 0, 1));
	// (Of the last stroke all is seen as soon as its earth is up: what lies in there is what they dig for.)
	const part = last
		? goes(heaved, up + 0.1)
		: 0.75 * goes(bears, up) + 0.25 * goes(flings, lands);
	return {
		much: (stroke + part) / many,
		heaves: (last ? 1 : 0.4) * goes(bears, heaved) * (1 - goes(heaved, up)),
		stroke,
		since: t - flings,
	};
}

export type Ground = "earth" | "snow";
/** Where each corner is, and its colour, with how much of what is under it one does not see. */
type Shape = { position: Float32Array; colour: Float32Array };
const corners = 1 + (OUT.length - 1) * ROUND;
const heaped = 1 + (HEAPED.length - 1) * ROUND;
/** So many corners a lump has: one above, one below and four round. */
const LUMP = 6;

/** Which corners make a face, however it is. */
export function facesOf() {
	const all: number[] = [];
	const disc = (first: number, rings: number) => {
		const at = (ring: number, k: number) =>
			ring ? first + 1 + (ring - 1) * ROUND + (k % ROUND) : first;
		for (let k = 0; k < ROUND; k++) {
			all.push(first, at(1, k + 1), at(1, k));
			for (let ring = 1; ring < rings - 1; ring++) {
				const [a, b] = [at(ring, k), at(ring, k + 1)];
				const [c, d] = [at(ring + 1, k), at(ring + 1, k + 1)];
				all.push(a, b, c, b, d, c);
			}
		}
	};
	disc(0, OUT.length);
	disc(corners, HEAPED.length);
	for (let i = 0; i < LUMPS; i++) {
		const first = corners + heaped + i * LUMP;
		for (let k = 0; k < 4; k++) {
			const [a, b] = [first + 2 + k, first + 2 + ((k + 1) % 4)];
			all.push(first, b, a, first + 1, a, b);
		}
	}
	return Uint32Array.from(all);
}

/** Has the corners of it be where they are, and of what colour, for so much that has been dug. */
export function shaping(ground: Ground, seed = 0) {
	const chance = randomOf(seed);
	const snowy = ground === "snow";
	const [one, other] = [chance() * 6, chance() * 6];
	/** How uneven it is somewhere, -1 to 1: in lumps that are wider than the corners are apart, or each would be an edge. */
	const uneven = (turn: number, out: number) =>
		// (In the very middle all ways are one, and it would be a spike.)
		Math.min(1, 2.5 * out) *
		(0.55 * Math.sin(2 * turn + 3 * out + one) +
			0.3 * Math.sin(3 * turn - 5 * out + other) +
			0.15 * Math.sin(5 * turn + 7 * out));
	/** Of each lump: which way it goes off from the others, how large it is, and whether it is snow. */
	const lumps = Array.from({ length: LUMPS }, (_, i) => ({
		off: [chance() * 2 - 1, chance() * 2 - 1, chance() * 2 - 1] as V,
		size: mix(0.011, 0.034, chance() ** 2),
		late: chance() * 0.09,
		snow: snowy && i % 3 === 0,
	}));
	return ({ much, heaves, stroke, since }: Dug, shape: Shape) => {
		// (Under snow nothing is to be seen of it until the ground heaves: it is not there before.)
		const hidden = snowy
			? 0.07 * (1 - clamp(Math.max(much * 12, heaves * 8), 0, 1))
			: 0;
		const set = (i: number, at: V, [r, g, b]: Rgb, covers = 1) => {
			shape.position.set(at, i * 3);
			shape.colour.set([r, g, b, covers], i * 4);
		};
		for (let i = 0; i < corners; i++) {
			const ring = i ? 1 + Math.floor((i - 1) / ROUND) : 0;
			const turn = i ? (((i - 1) % ROUND) / ROUND) * 2 * Math.PI : 0;
			const out = OUT[ring]!;
			const by = uneven(turn, out);
			const [c, s] = [Math.cos(turn), Math.sin(turn)];
			// (Its edge is ragged, and nearer on the side of whoever digs: there are their feet.)
			const ragged =
				1 + 0.07 * Math.sin(3 * turn + 1) + 0.03 * Math.sin(5 * turn);
			const far = (out > 0.6 ? ragged : 1) * mix(0.72, 1, much);
			const x = 0.5 * c * out * far;
			const z = (s < 0 ? 0.35 : 0.42) * s * out * far;
			/** How high the earth is on that side: most of it where they fling it, and least before them and behind. */
			const high =
				0.105 +
				0.1 * Math.max(0, c) ** 1.4 +
				0.045 * Math.max(0, -c) +
				0.03 * s;
			const wall = gently(clamp((out - 0.46) / 0.24, 0, 1));
			// (It runs out into the ground, further on one side than on another, and goes under that at the last.)
			const ends = 1.12 + 0.12 * by;
			const outside = 1 - clamp((ends - out) / (ends - 0.7), 0, 1) ** 1.7;
			const patch =
				(snowy ? 0.02 : 0.034) * Math.max(0, 1 - out ** 2) +
				(snowy ? 0.002 : 0.012) * by * Math.max(0, 1 - out);
			const thrown = mix(FLOOR, high * (1 + 0.24 * by), wall);
			const hump =
				0.19 * heaves * Math.exp(-((x / 0.24) ** 2 + (z / 0.17) ** 2));
			const y =
				mix(mix(patch, thrown, much ** 0.7), 0, outside) -
				UNDER * clamp((out - 1.02) / 0.3, 0, 1) ** 1.5 -
				hidden +
				hump * (1 + 0.3 * by);
			const within = mixed(colours.deep, colours.wall, wall);
			const open = mixed(
				within,
				colours.loose,
				clamp((out - 0.6) / 0.14, 0, 1),
			);
			const dry = mixed(colours.loose, colours.wall, 0.5 + 0.4 * by);
			const own = mixed(dry, open, clamp(much * 1.6 - hump * 8, 0, 1));
			// (Snow lies on it until it is dug up; after that it is where nothing of the earth has come: down the outside.)
			const wave =
				0.5 + 0.3 * Math.sin(3 * turn) + 0.2 * Math.sin(5 * turn + 2);
			const left = gently(clamp((out - 0.66 - 0.16 * wave) / 0.14, 0, 1));
			const lies = snowy ? mix(1, left, clamp(much * 5, 0, 1)) : 0;
			// (What it lies on shows through the more, the further out: it has no edge anywhere.)
			const thins = 1 - gently(clamp((out - 0.72) / (0.36 + 0.06 * by), 0, 1));
			set(i, [x, y, z], mixed(own, colours.snow, lies), thins);
		}
		for (let i = 0; i < heaped; i++) {
			const ring = i ? 1 + Math.floor((i - 1) / ROUND) : 0;
			const turn = i ? (((i - 1) % ROUND) / ROUND) * 2 * Math.PI : 0;
			const out = HEAPED[ring]!;
			const by = uneven(turn + 2, out);
			const grown = much ** 0.6;
			const far = out * grown * (1 + 0.05 * Math.sin(2 * turn + 2));
			// (Round on top, and hollow towards its foot, as what has been thrown there runs down.)
			const y =
				HEAP.high * much ** 0.8 * (1 - out ** 2) ** 1.6 * (1 + 0.16 * by) -
				UNDER * (much > 0 ? out ** 6 : 1);
			const own = mixed(colours.wall, colours.loose, 0.5 + 0.5 * by);
			// (Some of what they fling is snow, and that lies round the foot of it.)
			const pale = snowy
				? 0.12 + 0.5 * out * (0.5 + 0.5 * Math.sin(2 * turn + 1))
				: 0;
			set(
				corners + i,
				[
					HEAP.at[0] + HEAP.far[0] * far * Math.cos(turn),
					y,
					HEAP.at[1] + HEAP.far[1] * far * Math.sin(turn),
				],
				mixed(own, colours.snow, pale),
				1 - gently(clamp((out - 0.6) / 0.36, 0, 1)),
			);
		}
		for (const [i, { off, size, late, snow }] of lumps.entries()) {
			const first = corners + heaped + i * LUMP;
			const at = flown(off, stroke < 0 ? -1 : since - late);
			const big = at ? size * (snow ? 1.25 : 1) : 0;
			const [x, y, z] = at ?? [HEAP.at[0], -UNDER, HEAP.at[1]];
			const own = snow
				? colours.snow
				: mixed(colours.wall, colours.loose, 0.5 + 0.5 * off[0]);
			const spin = 9 * off[1] * since + i;
			const [c, s] = [Math.cos(spin) * big, Math.sin(spin) * big];
			set(first, [x + 0.4 * c, y + big, z + 0.3 * s], own);
			set(first + 1, [x - 0.4 * c, y - big, z - 0.3 * s], own);
			set(first + 2, [x + c, y + 0.2 * s, z + s], own);
			set(first + 3, [x - s, y + 0.2 * c, z + c], own);
			set(first + 4, [x - c, y - 0.2 * s, z - s], own);
			set(first + 5, [x + s, y - 0.2 * c, z - c], own);
		}
	};
}
/** Where a lump is that has been in the air for so long; nowhere before that, or once it has come down. */
function flown([a, b, c]: V, t: number): V | undefined {
	if (t < 0) return undefined;
	const [x, y, z] = FLUNG.at;
	const [u, v, w] = FLUNG.way;
	const high = y + 0.05 * b + (v + 0.35 * b) * t - (FALLS / 2) * t * t;
	return high < 0.02
		? undefined
		: [
				x + 0.07 * a + (u + 0.3 * a) * t,
				high,
				z + 0.07 * c + (w + 0.32 * c) * t,
			];
}
