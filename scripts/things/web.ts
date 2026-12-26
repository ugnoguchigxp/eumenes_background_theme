/**
 * A thing (../../src/things) as a GLB for a web page, as small as it gets (./web-pack.ts): it takes a reader with meshopt,
 * as three.js has one. What is the same on both sides, before and behind or above and below is in it as one half, a
 * quarter or an eighth, and is there so many times, turned over. Parts that differ only in their colour are in it as one;
 * what moves hangs on a node with the name of its joint, whose `extras` say how it turns.
 */
import sharp from "sharp";
import type { V } from "../../src/algorithms/vector";
import { albedoOf, stuffOf } from "../../src/parts/household/kinds";
import type { Part, Thing } from "../../src/things/kit/thing";
import { colourAt } from "../../src/things/kit/washes";
import { fewOf } from "./web-again";
import { fewer, ready as simpler } from "./web-fewer";
import { grouped } from "./web-group";
import { floorPicture } from "./floor-picture";
import { type Face, layersOf, PICTURED, sunken } from "./web-layers";
import { cornerOf, facesOf, type Least, leastOf, type Move } from "./web-least";
import { packedForWeb, type Piece, ready, type Stuff } from "./web-pack";

/** So many steps of a corner's place there are across the longest side: none is off by more than a fifth of a pixel, if that fills 512. */
const ACROSS = 1200;
/** So many times finer they are for what shines: on a screen one lies closely over the other. */
const FINE = 8;
/** So many times finer all of it is, if else something that lies closely over something else would not any more: no more than `FINE`. */
const FINER = [1, 2, 4, FINE] as const;
/** So many steps apart what is so close is, to begin with. */
const CLOSE = 4;
/** By so much of a step it has to be over it in the file. */
const OVER = 0.1;
/** So much of all that is over something else may be lost: where a cord lies across another nobody sees which is on top. */
const LOST = 3e-4;
/** So many texels across is the picture of colours that go over into one another. */
const TEXELS = 32;

/** So many metres high its picture is at the least. */
const THIN = 0.001;

/** The colours of a part that has others laid over its own, as a small picture of it from the front. */
async function pictureOf(
	{ stuff, shape, washes = [] }: Part,
	metres: number,
	up: number,
) {
	const [x, y] = [0, 1].map((k) => {
		const all = shape.position.filter((_, i) => i % 3 === k);
		const [from, to] = [Math.min(...all), Math.max(...all)];
		// (One texel more all round: at its very edge a picture takes from the other side. And what lies flat is seen from its edge.)
		const more = Math.max(to - from, THIN) / (TEXELS - 2);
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
			.webp({ quality: 86, effort: 6, smartSubsample: true })
			.toBuffer(),
		at: [x.from / metres, y.to / metres - up],
		size: [x.long / metres, y.long / metres],
	} as const;
}
type Span = { from: number; to: number; long: number };

type Laid = NonNullable<Part["laid"]>;
/** A picture beyond its edge: turned over there, or as it is at the edge. */
const [MIRRORED, CLAMPED] = [33648, 33071] as const;
/** What becomes of the picture of a floor, one after the other, until it is as small as a small thing is: the share of its texels along a side, and how true their colours are. */
const COARSER = [
	[0.75, 70],
	[0.6, 60],
	[0.5, 50],
] as const;
/** (A picture takes long to pack, and is the same whatever becomes of the shape.) */
const floorPictures = new WeakMap<Laid, ReturnType<typeof floorPicture>>();
function pictureFor(laid: Laid) {
	const own = floorPictures.get(laid) ?? floorPicture(laid);
	floorPictures.set(laid, own);
	return own;
}
/** What a floor is of: its colours in one picture, as ./file.ts has them, and light in its fluff. */
async function floorOf(stuff: Part["stuff"], laid: Laid, metres: number) {
	const { rough, metal, sheen, size } = laid.surface;
	const picture = await pictureFor(laid);
	const own = { rough, metal: Boolean(metal), thin: false, lit: false };
	const light = sheen && albedoOf(stuff).map((v) => (v + 1) * 0.5 * sheen);
	const all = { ...own, ...(light && { sheen: light }) };
	if (!picture) return { ...all, color: [...albedoOf(stuff), 1] };
	const { folded } = picture;
	let bytes: Uint8Array = Buffer.from(picture.bytes);
	const { width } = await sharp(bytes).metadata();
	for (const [share, quality] of COARSER) {
		if (folded || bytes.length <= MOST) break;
		bytes = await sharp(Buffer.from(picture.bytes))
			.resize(Math.round(width * share))
			.webp({ quality, effort: 6 })
			.toBuffer();
	}
	// (Folded, it is a quarter: from the middle on.)
	const [wide, long] = size.map((v) => v / metres / (folded ? 2 : 1)) as [
		number,
		number,
	];
	return {
		...all,
		color: [1, 1, 1, 1],
		picture: {
			bytes,
			at: folded ? ([0, 0] as const) : ([-wide / 2, -long / 2] as const),
			// (It goes down where its places go up.)
			size: [wide, -long] as const,
			wraps: folded ? MIRRORED : CLAMPED,
		},
	};
}

/** So many bytes a small thing may take, as the user has it (2026-12-26): those that take more have fewer faces. */
export const MOST = 10_000;
/** Of a mark there are many on a page: it may take half of that, with a board and a foot too. And so may what lies beside a computer. */
export const MOST_OF: Record<string, number> = {
	logo: 5000,
	keyboard: 5000,
	mouse: 5000,
};
/** A file is a few bytes longer on another machine, which rounds otherwise. */
const SPARE = 0.01;
/** By how much their faces may be off then, as a share of the longest side: less than a pixel, if that fills 512. */
const OFF = [0, 0.0003, 0.0006, 0.001, 0.0015];

/** All of it, as small as it gets without a change to its look. */
export async function webFileOf(name: string, thing: Thing) {
	await Promise.all([ready, simpler]);
	const apart = (saves?: number) =>
		thing.parts.flatMap((part) =>
			(part.washes || part.laid ? [onceOf(part)] : fewOf(part, saves)).map(
				(least) => ({ ...part, least }),
			),
		);
	/** Each part folded as a whole, and each taken apart into what is there again and what is not; none of these twice. */
	const told = [
		...new Map(
			[
				thing.parts.map((part) => ({ ...part, least: onceOf(part) })),
				apart(),
				apart(0),
			].map((all) => [
				JSON.stringify(
					all.map(({ name, least: { shape, copies, moves } }) => [
						name,
						shape.index.length,
						copies,
						moves,
					]),
				),
				all,
			]),
		).values(),
	];
	const most = MOST_OF[name] ?? MOST;
	const fits = (bytes: Uint8Array) => bytes.length <= most * (1 - SPARE);
	const shorter = (
		a: Uint8Array<ArrayBuffer> | undefined,
		b: Uint8Array<ArrayBuffer>,
	) => (a && a.length <= b.length ? a : b);
	const long = Math.max(...thing.size);
	const [near, step] = [(CLOSE * long) / ACROSS, long / ACROSS];
	const layers = layersOf(await facesOfThing(thing), long, {
		least: step / FINE,
		near,
	});
	const layered = layers.reduce((sum, { skin }) => sum + skin, 0);
	const lostIn = (it: Awaited<ReturnType<typeof piecesOf>>, finer: number) =>
		sunken(layers, facesOfPieces(it), long, {
			least: (step / finer) * OVER,
			near,
		});
	let finer = 1;
	let lost = Infinity;
	if (layers.length)
		for (const one of FINER) {
			const made = await Promise.all(
				told.map((parts) => piecesOf(name, thing, parts, one)),
			);
			const now = Math.max(...made.map((it) => lostIn(it, one)));
			if (now < lost) [finer, lost] = [one, now];
			if (now <= LOST * layered) break;
		}
	/** The least file there is with faces so far off; nothing, if that is far too large still and is not `asked` for, or what lies on something would sink into it. */
	const leastAt = async (off: number, asked: boolean) => {
		const metres = off * long;
		const made = await Promise.all(
			told.map((parts) =>
				piecesOf(
					name,
					thing,
					off ? parts.map((part) => fewerOf(part, metres)) : parts,
					finer,
				),
			),
		);
		// (Colours on corners take room as well: with few parts it is less if each stays by itself.)
		const drafts = [
			{ of: made[0]!, pieces: made[0]!.pieces },
			...made.map((of) => ({ of, pieces: grouped(of.pieces) })),
		]
			.map(({ of, pieces }) => ({
				of,
				whole: of.whole,
				pieces,
				long: packedForWeb(of.whole, pieces, { draft: true }).length,
			}))
			.toSorted((a, b) => a.long - b.long);
		if (!asked && drafts[0]!.long > most * 1.15) return undefined;
		const allowed = Math.max(LOST * layered, lost);
		const sinks = new Set(
			off && layers.length
				? made.filter((it) => lostIn(it, finer) > allowed)
				: [],
		);
		const all = drafts.filter((it) => !sinks.has(it.of));
		if (!all.length) return undefined;
		// (Which is the least shows only when all is done to each of those that are about as small.)
		const near = all.filter(({ long }) => long < all[0]!.long * 1.04);
		const least = (isLarger: boolean) =>
			near
				.map(({ whole, pieces }) => packedForWeb(whole, pieces, { isLarger }))
				.toSorted((a, b) => a.length - b.length)[0]!;
		const own = least(false);
		// (A mark is not put on a floor, and what is about it on a page is as large as it is asked for.)
		return !fits(own) && name === "logo" ? shorter(own, least(true)) : own;
	};
	let best: Uint8Array<ArrayBuffer> | undefined;
	for (const off of OFF) {
		const now = await leastAt(off, off === OFF.at(-1));
		if (now) best = shorter(best, now);
		if (best && fits(best)) break;
	}
	// (Where it cannot be so far off, it is as far as it can be. As it is, it can always be.)
	for (const off of OFF.slice(0, -1).toReversed())
		best ??= await leastAt(off, true);
	return best!;
}

const STAYS: Move = { grown: 1, by: [0, 0, 0] };
type Own = Part & { least: Least };
/** (Each corner of a floor lies at a place of its own on its picture: it stays as it is.) */
const onceOf = (part: Part): Least =>
	part.laid
		? { shape: part.shape, copies: [[1, 1, 1]], middle: [0, 0, 0] }
		: leastOf(part);
/** What shows a picture that is made of thin sheets, one over the other. */
const isScreen = ({ stuff }: Part) =>
	Boolean(stuffOf(stuff).lit) || stuff === "black-glass";
/** (Where a corner is on a picture is where it is: that may lie on fewer of them as well.) */
const fewerOf = (part: Own, off: number): Own => {
	const { least } = part;
	if (part.laid || isScreen(part)) return part;
	// (Where one that is cut in half ends, it has to stay.)
	const shape = fewer(least.shape, off, least.copies.length > 1);
	return { ...part, least: { ...least, shape } };
};

async function facesOfThing({ parts }: Thing) {
	const all = parts.map(async ({ shape, stuff, washes, laid }) => {
		const { hides = 1, thin = false } = stuffOf(stuff);
		const hasPicture = washes || (laid && (await pictureFor(laid)));
		const color = hasPicture ? PICTURED : [...albedoOf(stuff), hides];
		return facesOf(shape.index).map((face): Face => ({
			at: face.map((i) => cornerOf(shape.position, i)) as never as Face["at"],
			color,
			thin,
		}));
	});
	return (await Promise.all(all)).flat();
}
/** What there is of a thing in a file, in metres, wherever it is there. */
const facesOfPieces = ({
	whole,
	pieces,
}: Awaited<ReturnType<typeof piecesOf>>) =>
	pieces.flatMap(({ stuff, bodies, copies, on, fine = 1 }) =>
		copies.flatMap(({ over, by }) => {
			const from = on === undefined ? [0, 0, 0] : whole.hinges[on]!.at;
			const color = stuff.picture ? PICTURED : stuff.color;
			const turned = over[0] * over[1] * over[2] < 0;
			return bodies.flatMap(({ position, index }) =>
				facesOf(index).map((face): Face => {
					const at = face.map((i) =>
						over.map(
							(v, k) =>
								((Math.round(position[i * 3 + k]!) * v) / fine +
									by[k]! +
									from[k]! +
									(k === 1 ? whole.up : 0)) *
								whole.size,
						),
					);
					return {
						at: (turned ? at.toReversed() : at) as never as Face["at"],
						color,
						thin: stuff.thin,
					};
				}),
			);
		}),
	);

/** `finer`: so many times more steps there are to its longest side. */
async function piecesOf(
	name: string,
	{ joints = [], size }: Thing,
	all: readonly Own[],
	finer = 1,
) {
	const metres = +(Math.max(...size) / ACROSS / finer).toPrecision(2);
	// (What is there above and below need not be moved, if its middle is that of all.)
	const up = Math.round(
		(all.find(({ least }) => least.copies.some((over) => over[1] < 0))?.least
			.middle[1] ?? 0) / metres,
	);
	const hinges = joints.map(({ name, at, turns }) => ({
		name,
		at: at.map(
			(v, k) => Math.round(v / metres) - (k === 1 ? up : 0),
		) as never as V,
		...(turns && {
			extras: {
				about: turns.about.map((v) => +v.toFixed(5)),
				most: +turns.most.toFixed(5),
			},
		}),
	}));
	const stuffs = new Map<string, Stuff>();
	const pieces: Piece[] = [];
	for (const part of all) {
		const { name, stuff, washes, laid, least } = part;
		const { shape, copies, middle, moves = [STAYS] } = least;
		const { rough, metal, thin, lit, hides = 1 } = stuffOf(stuff);
		const fine = lit ? FINE / finer : 1;
		// (One whose colours are in a picture is white itself.)
		const called = laid || washes ? `${stuff} of ${name}` : stuff;
		const own: Stuff = stuffs.get(called) ?? {
			name: stuff,
			color: [...(washes ? [1, 1, 1] : albedoOf(stuff)), hides],
			rough,
			metal: Boolean(metal),
			thin: Boolean(thin),
			lit: Boolean(lit),
			...(washes && {
				picture: await pictureOf(part, metres / fine, up * fine),
			}),
			...(laid && (await floorOf(stuff, laid, metres))),
		};
		stuffs.set(called, own);
		const on = hinges.findIndex(({ name }) => name === part.on);
		if (part.on !== undefined && on < 0)
			throw new Error(
				`${name} moves with ${part.on}, and there is no such joint`,
			);
		// (The places of what moves are counted from its joint.)
		const at = hinges[on]?.at ?? [0, 0, 0];
		pieces.push({
			name,
			stuff: own,
			bodies: [
				{
					position: shape.position.map(
						(v, i) => (v / metres - (i % 3 === 1 ? up : 0) - at[i % 3]!) * fine,
					),
					normal: shape.normal,
					index: [...shape.index],
					color: own.color,
					...(laid &&
						own.picture && {
							lies: part.shape.extra
								.on!.data.filter((_, i) => i % 4 < 2)
								.map((v) => v / metres),
						}),
				},
			],
			copies: moves.flatMap(({ grown, by }) =>
				copies.map((over) => {
					// (Where the middle is that it is turned over about, and how far it has been moved, both as places are counted.)
					const about = middle.map(
						(v, k) => Math.round(v / metres) - (k === 1 ? up : 0) - at[k]!,
					);
					const moved = by.map((v, k) =>
						Math.round(
							v / metres + (grown - 1) * ((k === 1 ? up : 0) + at[k]!),
						),
					);
					return {
						over: over.map((v) => v * grown) as never as V,
						by: over.map(
							(v, k) => v * moved[k]! + (v < 0 ? 2 * about[k]! : 0) + 0,
						) as never as V,
					};
				}),
			),
			...(on >= 0 && { on }),
			...(fine > 1 && { fine }),
		});
	}
	return { whole: { name, size: metres, up, hinges }, pieces };
}
