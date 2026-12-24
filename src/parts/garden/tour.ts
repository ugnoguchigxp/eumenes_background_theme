import { randomOf } from "../random";
import {
	homeward,
	type Plan,
	type Road,
	type Section,
	type Side,
	type Stretch,
} from "../town/kinds";
import type { Roof } from "../weather/precipitation";
import { add, clamp, type V } from "../vector";
import { looksAfter } from "./compose";
import { corridor } from "./corridor";
import { HALL_END, OUT } from "./roofs";
import { type Place, placeAt, veranda } from "./kinds";

/**
 * A temple's gardens as one goes through them: a path of laid stones through a gate and over a pond, then round the
 * halls, along a court's veranda and by an open corridor to the next; between two halls to a pagoda and through a
 * grove of bamboo, and at last under old cedars. What one goes on is level all the way: at 0 is the path's face, the
 * floors' too, and the ground that the halls stand on lies `veranda.up` lower.
 */
export const districts = [
	"gate",
	"court",
	"corridor",
	"pond",
	"pagoda",
	"bamboo",
	"cedars",
] as const;
export type District = (typeof districts)[number];
/** Those that a hall stands over; the others lie under the open sky: a path, and the ground beside it. */
export type Path = Exclude<District, "court" | "corridor">;
export const isPath = (district: District): district is Path =>
	district !== "court" && district !== "corridor";
export type TourRoad = Road<District>;

/** The gates: of tiles in a wall of earth, and of bark in a fence of bamboo. */
export const gateLooks = ["tiled", "bamboo"] as const;

/** Metres of a court along the way, from one end wall of its hall to the other and a little beyond. */
export const COURT = 2 * HALL_END + 0.4;
/** Of a corridor: it is straight at first and at last, and turns by this much over the metres between. */
const CORRIDOR = { long: 30, over: 16, by: Math.PI / 4 } as const;
/** Metres along a path to its gate. */
export const GATE = 13;
/** Of the way over the pond, whose middle is all bridge (./pond.ts). */
export const POND = 52;
/**
 * Of the way to the pagoda (./pagoda.ts): straight on at first, then a bend, so that from the hall before it one sees it
 * over the court's wall; and where it stands: so far along, and so far to the side that the way turns to.
 */
export const TOWER = {
	long: 140,
	before: 14,
	over: 24,
	by: 0.8,
	at: 104,
	aside: 17.5,
} as const;
/** Through the bamboo. */
const GROVE = { long: 60, over: 26, by: 0.5 } as const;
/** Under the cedars: at the bend the oldest stands straight ahead, so many metres from where they begin (./cedars.ts). */
export const CEDARS = {
	long: 62,
	before: 24,
	over: 14,
	by: 0.7,
	at: 39.5,
} as const;
/** Half the width that a path is laid with stones. */
export const PATH = 0.76;

const section = (sort: number): Section => ({
	closed: 3,
	right: 3,
	far: 0,
	beyond: "wall",
	sort,
	eaves: 5,
});
/** The way through them, for whatever lays a town's streets. */
export const plan: Plan<District> = {
	sections: {
		gate: section(0),
		court: section(1),
		corridor: section(2),
		pond: section(3),
		pagoda: section(4),
		bamboo: section(5),
		cedars: section(6),
	},
	round: () => [
		"gate",
		"pond",
		"court",
		"corridor",
		"court",
		"pagoda",
		"bamboo",
		"court",
		"corridor",
		"court",
		"cedars",
	],
	// (To where there is room: that is the side which the way to the pagoda turns to.)
	opens: (_, heading) => homeward(heading),
	straight: () => 40,
	steep: () => 0,
	single(district, random) {
		if (district === "court") return { long: COURT, rise: 0 };
		if (district === "corridor")
			return {
				long: CORRIDOR.long,
				rise: 0,
				bent: { over: CORRIDOR.over, by: CORRIDOR.by },
			};
		if (district === "pond") return { long: POND, rise: 0 };
		if (district === "pagoda") {
			const { long, before, over, by } = TOWER;
			return { long, rise: 0, bent: { over, by, before, back: true } };
		}
		if (district === "bamboo") {
			const { long, over, by } = GROVE;
			return { long, rise: 0, bent: { over, by } };
		}
		if (district === "cedars") {
			const { long, before, over, by } = CEDARS;
			return { long, rise: 0, bent: { over, by, before } };
		}
		const by = 0.45 + 0.3 * random();
		return {
			// (An even number of metres is left on either side of its bend.)
			long: 46 + 2 * Math.floor(4 * random()),
			rise: 0,
			bent: { over: 2 * Math.round(by * 12), by },
		};
	},
	sets(district, before) {
		// (A corridor leads on from the court that it comes from: it is known by the same number.)
		if (district === "corridor") return [before?.set ?? 0];
		// (Of every path there are two, by turns.)
		if (district !== "court") return [0, 1];
		// (Two courts lie by one corridor, and nothing about them is the same.)
		return looksAfter(before?.district === "corridor" ? before.set : undefined);
	},
};

/** A district from end to end, and which ones it lies between. */
export type Span = Pick<Stretch<District>, "district" | "open"> & {
	from: number;
	to: number;
	set: number;
	/** The number that chance goes by in it. */
	seed: number;
	/** The side that it bends to; 0: it is straight. */
	turn: Side | 0;
	before?: District;
	after?: District;
	/** A corridor goes over a pond: every other one. */
	wet?: boolean;
};
/** Longer than any district. */
const LONGEST = 144;
/** Those that touch `from` to `to`, whole. */
export function spansOf(road: TourRoad, from: number, to: number): Span[] {
	const all: Span[] = [];
	/** The last path before it: between two paths there is one corridor. */
	let path: District | undefined;
	for (const one of road.stretches(
		// (What lies before the first of them is asked for, too.)
		Math.max(0, from - 2 * LONGEST),
		to + 2 * LONGEST,
	)) {
		const last = all.at(-1);
		if (one.begins || one.from === 0) {
			if (last) last.after = one.district;
			if (isPath(one.district)) path = one.district;
			const seed = seedOf(road, one);
			all.push({
				district: one.district,
				open: one.open,
				from: one.from,
				to: one.to,
				set: one.set ?? 0,
				seed,
				turn: 0,
				before: last?.district,
				...(one.district === "corridor" && {
					wet: path ? path !== "pond" : seed % 2 > 0,
				}),
			});
		} else if (last) last.to = one.to;
		if (one.bend && all.length) all.at(-1)!.turn = one.bend > 0 ? 1 : -1;
	}
	return all.filter((span) => span.to > from && span.from < to);
}

/** Places by the way: `s` along it, `u` to its right and `h` over what one goes on. x and z count from `origin`. */
export type Beside = (s: number, u: number, h: number) => V;
export const besideOf =
	(road: TourRoad, [ox, oz]: readonly [number, number] = [0, 0]): Beside =>
	(s, u, h) => {
		const { x, z, heading } = road.at(Math.max(0, s));
		return [x - Math.sin(heading) * u - ox, h, z + Math.cos(heading) * u - oz];
	};
/** Where a court lies, whose veranda one goes along in its middle: the garden is on the way's `open` side. */
export function courtOf(
	road: TourRoad,
	span: Span,
	origin?: readonly [number, number],
): Place {
	const middle = (span.from + span.to) / 2;
	const { heading } = road.at(middle);
	return placeAt(
		besideOf(road, origin)(middle, (span.open * veranda.wide) / 2, -veranda.up),
		heading + (span.open * Math.PI) / 2,
	);
}
/** How far to the right of a court's middle one is at `s`, who goes along its veranda. */
export const rightAt = ({ from, to, open }: Span, s: number) =>
	open * ((from + to) / 2 - s);

/** The middle of a corridor's floor: straight from the one hall, two bends of the same turn, and straight to the next. */
export function corridorLine(
	road: TourRoad,
	{ from, to }: Span,
	origin?: readonly [number, number],
): V[] {
	const at = besideOf(road, origin);
	const middle = (from + to) / 2;
	const [first, half, last] = [from, middle, to].map(
		(s) => road.at(s).heading,
	) as [number, number, number];
	// (Its corners would lie as far without the bend as the middle within: half of that each.)
	const over = CORRIDOR.over / 2;
	const radius = over / ((CORRIDOR.by / 2) as number);
	const off = (radius * (1 / Math.cos(CORRIDOR.by / 4) - 1)) / 2;
	const [a, m, b] = [
		at(from - 0.15, 0, 0),
		at(middle, Math.sign(last - first) * off, 0),
		at(to + 0.15, 0, 0),
	];
	/** Where two lines meet, each through a place and with a heading. */
	const meet = (p: V, by: number, q: V, to: number): V => {
		const [c, s] = [Math.cos(to), Math.sin(to)];
		const along =
			((q[0] - p[0]) * s - (q[2] - p[2]) * c) /
			(Math.cos(by) * s - Math.sin(by) * c);
		return add(p, [Math.cos(by), 0, Math.sin(by)], along);
	};
	return [a, meet(a, first, m, half), meet(b, last, m, half), b];
}

/** The gates' roofs (./gates.ts): metres along the path from its gate to where each begins and ends, to its sides, and up to its eaves. */
const gateRoofs = {
	tiled: { near: -1.4, far: 2.4, half: 2.7, up: 3.3 },
	bamboo: { near: -0.95, far: 0.95, half: 1.6, up: 2.46 },
} as const;
/** What keeps the rain off one who is at `s`, `keep` metres right of the way's middle: a hall's eaves, a corridor, a gate. */
export function roofAt(
	road: TourRoad,
	s: number,
	keep: number,
	eye: number,
): Roof | undefined {
	const here = road.at(s);
	const [span] = spansOf(road, s, s + 0.01);
	if (!span) return;
	const way = [Math.cos(here.heading), Math.sin(here.heading)] as const;
	const { district, from, to, open, after } = span;
	const sides = (left: number, right: number) => ({
		left: left + keep,
		right: right - keep,
	});
	if (district === "court") {
		const out = veranda.wide / 2 + veranda.over;
		const [left, right] = open > 0 ? [9, out] : [out, 9];
		return {
			way,
			// (On to the corridor's roof; but a path has none, and there the hall's soon ends.)
			ahead: to - s + (after && isPath(after) ? OUT : 3),
			behind: s - from + 1,
			...sides(left, right),
			up: veranda.eaves - veranda.up - eye,
		};
	}
	if (district === "corridor")
		return {
			way,
			// (Beyond its next corner it goes another way.)
			ahead: clamp(here.bend ? 7 : from + 11 - s, 5, 12),
			behind: 3,
			...sides(corridor.over, corridor.over),
			up: corridor.eaves - eye,
		};
	if (district !== "gate") return;
	const gate = s - from - GATE;
	const { near, far, half, up } = gateRoofs[gateLooks[span.set]!];
	if (gate < near || gate > far) return;
	return {
		way,
		ahead: far - gate,
		behind: gate - near,
		...sides(half, half),
		up: up - eye,
	};
}

/** The number that chance goes by in a span. */
export const seedOf = (road: TourRoad, { from }: Pick<Span, "from">) =>
	Math.floor(randomOf(road.seed, from, 97)() * 1e6);
