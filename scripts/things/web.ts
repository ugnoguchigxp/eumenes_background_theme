/**
 * A thing (../../src/things) as a GLB for a web page, as small as it gets (./web-pack.ts): it takes a reader with meshopt,
 * as three.js has one. What is the same on both sides, before and behind or above and below is in it as one half, a
 * quarter or an eighth, and is there so many times, turned over.
 */
import sharp from "sharp";
import type { V } from "../../src/algorithms/vector";
import { albedoOf, stuffOf } from "../../src/parts/household/kinds";
import type { Part, Thing } from "../../src/things/kit/thing";
import { colourAt } from "../../src/things/kit/washes";
import { leastOf } from "./web-least";
import { packedForWeb, type Piece, ready, type Stuff } from "./web-pack";

/** So many steps of a corner's place there are across the longest side: none is off by more than a fifth of a pixel, if that fills 512. */
const ACROSS = 1200;
/** So many texels across is the picture of colours that go over into one another. */
const TEXELS = 32;

/** The colours of a part that has others laid over its own, as a small picture of it from the front. */
async function pictureOf(
	{ stuff, shape, washes = [] }: Part,
	metres: number,
	up: number,
) {
	const [x, y] = [0, 1].map((k) => {
		const all = shape.position.filter((_, i) => i % 3 === k);
		const [from, to] = [Math.min(...all), Math.max(...all)];
		// (One texel more all round: at its very edge a picture takes from the other side.)
		const more = (to - from) / (TEXELS - 2);
		return { from: from - more, to: to + more, long: to - from + 2 * more };
	}) as [Span, Span];
	const at = colourAt(stuff, washes, albedoOf);
	const texels = Uint8Array.from(
		Array.from({ length: TEXELS * TEXELS }, (_, i) => {
			const [across, down] = [i % TEXELS, Math.floor(i / TEXELS)].map(
				(v) => (v + 0.5) / TEXELS,
			) as [number, number];
			return at(x.from + across * x.long, y.to - down * y.long).map(
				(v) =>
					255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055),
			);
		})
			.flat()
			.map(Math.round),
	);
	const raw = { width: TEXELS, height: TEXELS, channels: 3 } as const;
	return {
		bytes: await sharp(texels, { raw })
			.webp({ quality: 90, effort: 6, smartSubsample: true })
			.toBuffer(),
		at: [x.from / metres, y.to / metres - up],
		size: [x.long / metres, y.long / metres],
	} as const;
}
type Span = { from: number; to: number; long: number };

/** All of it, in at most a few KB. Of a thing with parts that move it is not made yet. */
export async function webFileOf(
	name: string,
	{ parts, joints = [], size }: Thing,
) {
	if (joints.length)
		throw new RangeError(`${name} has parts that move: not made for this yet`);
	await ready;
	const metres = +(Math.max(...size) / ACROSS).toPrecision(2);
	const all = parts.map((part) => ({
		...part,
		least: leastOf(part),
	}));
	// (What is there above and below need not be moved, if its middle is that of all.)
	const up = Math.round(
		(all.find(({ least }) => least.copies.some((over) => over[1] < 0))?.least
			.middle[1] ?? 0) / metres,
	);
	const stuffs = new Map<string, Stuff>();
	const pieces: Piece[] = [];
	for (const part of all) {
		const { name, stuff, washes, least } = part;
		const { shape, copies, middle } = least;
		const { rough, metal, thin, lit, hides = 1 } = stuffOf(stuff);
		// (One whose colours are in a picture is white itself.)
		const called = washes ? `${stuff}-washed` : stuff;
		const own: Stuff = stuffs.get(called) ?? {
			name: called,
			color: [...(washes ? [1, 1, 1] : albedoOf(stuff)), hides],
			rough,
			metal: Boolean(metal),
			thin: Boolean(thin),
			lit: Boolean(lit),
			...(washes && { picture: await pictureOf(part, metres, up) }),
		};
		stuffs.set(called, own);
		pieces.push({
			name,
			stuff: own,
			position: shape.position.map(
				(v, i) => v / metres - (i % 3 === 1 ? up : 0),
			),
			normal: shape.normal,
			index: [...shape.index],
			copies: copies.map((over) => ({
				over,
				by: over.map((v, k) =>
					v < 0
						? 2 * (Math.round(middle[k]! / metres) - (k === 1 ? up : 0)) + 0
						: 0,
				) as never as V,
			})),
		});
	}
	return packedForWeb(name, pieces, metres, up);
}
