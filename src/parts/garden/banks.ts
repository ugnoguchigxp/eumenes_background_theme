import { dot, length, smooth, sub, type V } from "../vector";
import { FENCE } from "./cedars";
import { noise2 } from "../value-noise";
import { corridor } from "./corridor";
import { SIDE, sideHigh } from "./corridor-side";
import {
	bankHigh,
	elderAt,
	GROVE,
	halfAt,
	opennessAt,
	reachOf,
} from "./grounds";
import { beachAt } from "./pond";
import { crossing, WATER } from "./pond-shape";
import { drowned, scenesOf } from "./scenes";
import { type Beside, CEDARS, PATH, type Span } from "./tour";

/**
 * What lies on a piece of ground besides moss and leaves: 0 to 1 of the bamboo's straw, of gravel (or 2:
 * white gravel) and of trodden earth; and how open the sky is over it.
 */
export type Floor = readonly [
	straw: number,
	gravel: number,
	earth: number,
	open: number,
];
/** A piece of ground: its corners, what lies at each, and its triangles as seen from above. */
export type Ground = { places: V[]; floors?: Floor[]; index: number[] };
type At<T> = (s: number, u: number) => T;
/** So many corners are laid at a time: the shore of a pond takes long to tell. */
const AT_ONCE = 200;
/** Ground beside the way from `from` to `to`, about `step` metres from one corner to the next, and across it at `asides`. */
function* stripOf(
	at: Beside,
	[from, to]: readonly [number, number],
	step: number,
	asides: readonly number[],
	high: At<number>,
	floor?: At<Floor>,
): Generator<void, Ground> {
	const many = Math.max(1, Math.round((to - from) / step));
	const places: V[] = [];
	const floors: Floor[] = [];
	const index: number[] = [];
	const wide = asides.length;
	for (let k = 0; k <= many; k++) {
		const s = from + ((to - from) * k) / many;
		for (const u of asides) {
			places.push(at(s, u, high(s, u)));
			if (floor) floors.push(floor(s, u));
		}
		if (k % Math.ceil(AT_ONCE / wide) === 0) yield;
		if (!k) continue;
		for (let i = 0; i < wide - 1; i++) {
			const [a, b] = [(k - 1) * wide + i, (k - 1) * wide + i + 1];
			index.push(a, b, a + wide, b, b + wide, a + wide);
		}
	}
	return { places, floors: floor && floors, index };
}
export const together = (...all: Ground[]): Ground => {
	const places: V[] = [];
	const floors: Floor[] = [];
	const index: number[] = [];
	for (const one of all) {
		const from = places.length;
		// (Not all in one call: they are more than one takes.)
		for (const place of one.places) places.push(place);
		for (const floor of one.floors ?? []) floors.push(floor);
		for (const corner of one.index) index.push(corner + from);
	}
	return { places, floors: floors.length ? floors : undefined, index };
};
const from = (a: number, b: number, many: number) =>
	Array.from({ length: many + 1 }, (_, k) => a + ((b - a) * k) / many);
/** The same on the way's left as on its right, whose places are given from the way outwards. */
function* bothSides(
	asides: readonly number[],
	strip: (asides: readonly number[]) => Generator<void, Ground>,
) {
	const left = yield* strip([...asides].reverse().map((u) => -u));
	return together(left, yield* strip(asides));
}

/** Metres from the way's middle to where moss that one sees the tufts of gives way to the plain ground. */
const NEAR = 5;
/** How far tufts lie over the ground they pass into, or under it at their last. */
const passes = (s: number, out: number, to: number) => {
	const ragged =
		to - 2.4 * noise2(s * 0.45, 3, 5) - 0.4 * noise2(s * 2.1, 3, 5);
	return 0.012 - 0.03 * Math.max(0, (out - ragged + 0.6) / 0.6);
};

/** Round the oldest cedar it is laid with gravel between these two, and from the way to it. */
const RING = [FENCE + 0.1, 5.4] as const;
/** What lies there on the ground beside a path. */
function floorOf(span: Span, at: Beside): At<Floor> {
	const { from, to, open, district } = span;
	const zero = at(from, 0, 0);
	const elder = elderAt(at, span);
	const way = sub(elder, zero);
	const far = length(way);
	return (s, u) => {
		const sky = opennessAt(span, s, u);
		if (district === "bamboo") {
			const under = 1 - smooth(GROVE - 3, GROVE + 1, Math.abs(u));
			const inside = smooth(0, 6, s - from) * smooth(0, 6, to - s);
			return [under * inside, 0, 0, sky];
		}
		if (district === "pond") return [0, beachAt(s - from, u * open), 0, sky];
		if (district === "cedars") {
			const place = sub(at(s, u, 0), zero);
			const off = length(sub(place, way));
			const on = dot(place, way) / far;
			const aside = Math.sqrt(Math.max(0, dot(place, place) - on * on));
			const ring =
				smooth(RING[0] - 0.6, RING[0], off) *
				smooth(RING[1] + 0.4, RING[1] - 0.4, off);
			const lane =
				smooth(CEDARS.before - 2, CEDARS.before + 2, on) *
				smooth(far - RING[0] + 0.6, far - RING[0], on) *
				smooth(2.3, 1.6, aside);
			return [0, Math.max(ring, lane), 0, sky];
		}
		return [0, 0, 0, sky];
	};
}
/**
 * Beside a path: the moss at its stones (none under bamboo), and the ground from there down to where the halls stand;
 * under the stones, or where one goes on that itself, its bed.
 */
export function* pathBanks(
	span: Span,
	at: Beside,
): Generator<void, { moss?: Ground; land: Ground }> {
	const { from: a, to: b, district } = span;
	const high: At<number> = (s, u) => bankHigh(span, s, u);
	const floor = floorOf(span, at);
	const edge = PATH + 0.02;
	/** Laid out for the narrowest path: moved over by as much as it is wider there. */
	const over: At<number> = (s, u) =>
		u +
		Math.sign(u) *
			(halfAt(span, s) - PATH) *
			smooth(NEAR + 3, NEAR, Math.abs(u));
	const beside: Beside = (s, u, h) => at(s, over(s, u), h);
	const by =
		<T>(of: At<T>): At<T> =>
		(s, u) =>
			of(s, over(s, u));
	const moss =
		district === "bamboo"
			? undefined
			: yield* bothSides(
					[edge, edge + 0.07, edge + 0.2, ...from(1.25, NEAR, 15)],
					(asides) =>
						stripOf(
							beside,
							[a, b],
							0.26,
							asides,
							(s, u) => {
								const out = Math.abs(u);
								// (In the water none grows, nor on gravel.)
								const wet =
									(district === "pond" && by(high)(s, u) < WATER + 0.1) ||
									drowned(span, s - a, u);
								const bare = by(floor)(s, u)[1] > 0.25;
								return (
									by(high)(s, u) +
									passes(s, out, NEAR) -
									0.05 * Math.exp(-(out - edge) / 0.09) -
									(wet || bare ? 0.1 : 0)
								);
							},
							by(floor),
						),
				);
	const reach = reachOf(span);
	/** (Shores and mounds want more corners than level moss.) */
	const fine = district === "pond" || scenesOf(span).length > 0;
	const land = yield* bothSides(
		[
			PATH + 0.1,
			1.05,
			1.5,
			2,
			2.5,
			3,
			3.5,
			4,
			4.5,
			...from(5, reach, Math.round((reach - 5) / (fine ? 0.6 : 0.74))),
		],
		(asides) =>
			stripOf(beside, [a, b], fine ? 0.55 : 0.9, asides, by(high), by(floor)),
	);
	const trodden: Floor =
		district === "bamboo"
			? [0.25, 0, 1, 0]
			: [0, district === "cedars" ? 1 : 0, 0, 0];
	const bed = yield* stripOf(
		(s, u, h) => at(s, u * (halfAt(span, s) + 0.15), h),
		[a, b],
		1,
		from(-1, 1, 6),
		// (Under laid stones it lies deeper than their joints; over the water there is none.)
		(s, u) =>
			toBridge(span, s)
				? WATER - 0.6
				: trodden[1] + trodden[2]
					? -0.012 + 0.008 * (1 - u * u)
					: -0.024,
		(s) => {
			const wide = smooth(PATH, PATH + 0.3, halfAt(span, s));
			return [
				trodden[0] * wide,
				trodden[1],
				trodden[2],
				opennessAt(span, s, 0),
			];
		},
	);
	return { moss, land: together(land, bed) };
}
/** Whether the bridge over the pond is under one there. */
const toBridge = ({ district, from }: Span, s: number) =>
	district === "pond" &&
	s - from > crossing[0] - 0.4 &&
	s - from < crossing[1] + 0.4;

/** The moss on both sides of a corridor, and the banks of the pond that it goes over. */
export function corridorMoss(span: Span, at: Beside) {
	const { from: a, to: b, wet } = span;
	const reach = wet ? SIDE.wet : SIDE.dry;
	return bothSides(from(corridor.posts - 0.5, reach, wet ? 30 : 18), (asides) =>
		stripOf(
			at,
			[a + 0.6, b - 0.6],
			wet ? 0.36 : 0.3,
			asides,
			(s, u) => sideHigh(span, s, u) + passes(s, Math.abs(u), reach),
		),
	);
}
