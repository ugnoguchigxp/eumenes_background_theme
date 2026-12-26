/**
 * What a layout of a square is: where one stands, goes and looks from, and where things may stand round that. A script goes
 * by the first, and never moves with what is chosen for the second. Metres: +z is towards whoever watches, and the middle
 * of what is played is about x = 0, z = 0.
 */
import type { Sight } from "../../sights";

export type Spot = readonly [x: number, z: number];
type Mark = {
	means: string;
	at: Spot;
	spot: Spot;
	tight?: true;
	/** Something alive or a thing is there, and nobody stands: no way goes there. */
	alone?: true;
};
type Shot = {
	means: string;
	eye: readonly [x: number, y: number, z: number];
	to: readonly [x: number, y: number, z: number];
	fov: number;
	/** How much it goes up with the middle of the bridge: 1, as much as that does. */
	rides?: number;
};
type Seat = {
	means: string;
	by: string;
	kind: "chair";
	at: Spot;
	high: number;
};
type Way = { between: readonly [string, string]; by: readonly Spot[] };
/** A row that houses stand in: their fronts are on the line from one end to the other, and look to the right of it. */
export type Row = { from: Spot; to: Spot };
export type Side = "back" | "left" | "right" | "front";
export type Place = { at: Spot; turn: number };

/** The ways of standing that trees and lamps have. */
export const patterns = [
	"avenue",
	"row",
	"corners",
	"ring",
	"grove",
	"scattered",
	"single",
] as const;
export type Pattern = (typeof patterns)[number];

/** A river or a pond that one acts by: how it may be, and what holds of it however it is (../waters.ts). */
export type WaterSide = {
	is: "river" | "pond";
	/** Metres across: at the least, at the most and usually. */
	least: number;
	most: number;
	usual: number;
	/** How high it stands, and its bed; over so many metres the ground goes down to it, if nobody has built its edge. */
	level: number;
	bed: number;
	slope: number;
	/** Whether water or a slope down to it may be there, however broad it is: there nobody goes. */
	wet(x: number, z: number): boolean;
	/** Where one turns on the way over a bridge or onto a jetty. */
	turns: readonly Spot[];
	/** So far from x = 0 a bridge may go up or down, by steps too: there one goes straight along x. */
	rises?: readonly [from: number, to: number];
	/** Where one works a bridge that opens; it takes its room whether there is one or not. */
	lever?: { by: string; at: Spot };
	/** A jetty of boards over it: from one side to the other, and from the bank to its end. */
	jetty?: { from: number; to: number; begins: number; ends: number };
	/** Where boats lie, the best places first; one that is too near the bank lies along it. */
	moorings: readonly Place[];
	/** So far to either side of x = 0 a ship that goes through has its way. */
	lane?: number;
};
/** On the water, for a boat alone. */
/** A place on the water. `unseen`: no shot shows it. */
type Berth = Mark & { afloat: true; unseen?: true };
type Stream = { means: string; from: string; to: string; speed: number };

export type Layout = {
	means: string;
	marks: Readonly<Record<string, Mark>>;
	seats: Readonly<Record<string, Seat>>;
	/** The bench that those seats are on. */
	bench?: Place;
	ways: readonly Way[];
	reach: readonly (readonly [string, string])[];
	shots: Readonly<Record<"wide" | "medium" | "above", Shot>> &
		Readonly<Record<string, Shot>>;
	/** How many metres the back is higher, at the least and at the most; one step after the other from `from` on towards -z. */
	stairs?: {
		least: number;
		most: number;
		/** Metres from one step's edge to the next. */
		tread: number;
		/** Where flights begin, each with its share of the steps; and how far they go to either side. */
		flights: readonly { from: number; share: number }[];
		half: number;
	};
	/** How far a place is in from the edge of what is paved, less than 0 beyond it. */
	paved(x: number, z: number): number;
	/** So many metres back it is paved, if that is far: no shore comes nearer. */
	ends?: number;
	/** Behind this line lies water, from `from` to `to` along x: a quay's wall goes down to it. */
	quay?: { z: number; from: number; to: number };
	/** Water that is part of it, and the ways of boats on that. */
	water?: WaterSide;
	berths?: Readonly<Record<string, Berth>>;
	streams?: Readonly<Record<string, Stream>>;
	/** What stands in the way however the marks are taken, as a horse at one of them does: nobody goes so near to it. */
	keeps?: readonly { at: Spot; round: number }[];
	/** Where one may turn on the way round that, besides aside of the marks. */
	turns?: readonly Spot[];
	/** It is closed in on all sides, by houses or by canvas: a lens within these corners may look any way. */
	within?: readonly Spot[];
	/** Nothing stands within these corners but what is put there, and there are houses or land to be seen on all sides from there. */
	roam?: readonly Spot[];
	/** What goes on four feet keeps its middle line within these corners: clear of the walls, and through no door but in its middle. */
	treads?: readonly Spot[];
	/** A stable of boards: two corners of it, how high its eaves are, and from where to where along x its door is, at the front. */
	stable?: { from: Spot; to: Spot; high: number; door: Spot };
	/** A tent over all of it: how far its canvas is to either side, at the back and at the front, how high at the walls and at the ridge, and its opening at the back. */
	tent?: {
		half: number;
		back: number;
		front: number;
		wall: number;
		ridge: number;
		door: Spot;
	};
	/** So far out woods may begin, if nearer than elsewhere. */
	woods?: number;
	/** Where houses stand; a row that is not there has no room for any. */
	rows: Readonly<Partial<Record<Side, Row>>>;
	/** What a wall or a fence goes along, on each side that has no houses, and at the water. */
	edges: Readonly<Partial<Record<Side | "water", Row>>>;
	/** The room that things may stand in: from its middle to either side, and to the back and the front. */
	room: { half: number; back: number; front: number };
	/** Where trees stand, by how they do; the best places first. Lamps stand between them. */
	stands: Readonly<Record<Pattern, readonly Spot[]>>;
	lamps: Readonly<Record<"row" | "avenue" | "corners", readonly Spot[]>>;
	/** Where the piece in the middle stands, as far off as it has to be. */
	centre: Spot;
	benches: readonly Place[];
	bins: readonly Spot[];
	planters: readonly Spot[];
	/** Posts in a row, that carts go no further; and tables, or stalls. */
	bollards: readonly Spot[];
	tables: readonly Spot[];
};
/** Of a layout, before its ways are found. */
export type Drawn = Omit<Layout, "ways">;

const gap = (a: Spot, b: Spot) => Math.hypot(b[0] - a[0], b[1] - a[1]);
/** Metres from a place to the nearest of a straight way. */
export function offWay(it: Spot, from: Spot, to: Spot) {
	const [x, z] = [to[0] - from[0], to[1] - from[1]];
	const along = (it[0] - from[0]) * x + (it[1] - from[1]) * z;
	const part = Math.min(1, Math.max(0, along / (x * x + z * z || 1)));
	return gap(it, [from[0] + part * x, from[1] + part * z]);
}
/** So near does nobody go by whoever stands at another mark, nor by a lever that stands there. */
const CLEAR = 0.8;
const PAST = 0.45;
/** A broad bend between neighbours, with enough room at its top to pass in either direction. */
const BOW = [
	[0.18, 0.48],
	[0.36, 0.712],
	[0.64, 0.712],
	[0.82, 0.48],
] as const;
/**
 * A way from every mark to every other that passes nobody. `level`: places that one has to go up and down between straight on,
 * as before and behind a flight of steps: [z before it, z behind it].
 */
export function withWays(
	drawn: Drawn,
	level: readonly (readonly [number, number])[] = [],
): Layout {
	let ways: Layout["ways"] | undefined;
	return {
		...drawn,
		get ways() {
			return (ways ??= waysOf(drawn, level));
		},
	};
}

function waysOf(drawn: Drawn, level: readonly (readonly [number, number])[]) {
	const marks = Object.entries(drawn.marks);
	const { keeps = [] } = drawn;
	const near = (a: string, b: string) =>
		drawn.reach.some((pair) => pair.includes(a) && pair.includes(b));
	const seat = drawn.bench;
	const { water } = drawn;
	/** Whether one gets along there with dry feet, past the lever, and up a bridge as its steps go. */
	const dryShod = (from: Spot, to: Spot) => {
		if (!water) return true;
		const { wet, lever, rises } = water;
		if (lever && offWay(lever.at, from, to) < PAST) return false;
		const many = Math.ceil(gap(from, to) / 0.1);
		const over = Array.from({ length: many + 1 }, (_, k): Spot => {
			const t = many ? k / many : 0;
			return [from[0] + t * (to[0] - from[0]), from[1] + t * (to[1] - from[1])];
		});
		if (over.some((at) => wet(...at))) return false;
		return (
			!rises ||
			Math.abs(from[1] - to[1]) < 1e-6 ||
			!over.some(([x]) => Math.abs(x) > rises[0] && Math.abs(x) < rises[1])
		);
	};
	/** (Of the same places it is asked for each pair of marks.) */
	const known = new Map<Spot, Map<Spot, boolean>>();
	const firm = (from: Spot, to: Spot) => {
		const own = known.get(from) ?? new Map<Spot, boolean>();
		known.set(from, own);
		let is = own.get(to);
		if (is === undefined) own.set(to, (is = dryShod(from, to)));
		return is;
	};
	/** Whether one can go so, from the one mark to the other. */
	const free = (line: readonly Spot[], a: string, b: string) =>
		marks.every(
			([name, { at }]) =>
				name === a ||
				name === b ||
				line.slice(1).every((to, i) => offWay(at, line[i]!, to) > CLEAR),
		) &&
		keeps.every(({ at, round }) =>
			line.slice(1).every((to, i) => offWay(at, line[i]!, to) > round),
		) &&
		(!seat ||
			line
				.slice(1)
				.every((to, i) =>
					[-0.8, -0.4, 0, 0.4, 0.8].every(
						(x) =>
							offWay(
								[
									seat.at[0] + x * Math.cos(seat.turn),
									seat.at[1] - x * Math.sin(seat.turn),
								],
								line[i]!,
								to,
							) > 0.32,
					),
				)) &&
		line.slice(1).every((to, i) => firm(line[i]!, to));
	/** Where one turns off to go round somebody: aside of each mark, before it and behind it. */
	const around = [
		...(water?.turns ?? []),
		...(drawn.turns ?? []),
		...marks.flatMap(([, { at }]) =>
			[-1, 1].flatMap((side) =>
				[-1, 1].flatMap((on): Spot[] => [
					[at[0] + side * 0.5, at[1] + on * 0.84],
					[at[0] + side * 0.92, at[1] + on * 0.12],
				]),
			),
		),
	];
	/** The shortest way from one place to another that passes no other mark: from corner to corner, the nearest first. */
	const found = (from: Spot, to: Spot, a: string, b: string): Spot[] => {
		if (free([from, to], a, b)) return [];
		const left = new Set(around.filter((it) => free([it, it], a, b)));
		const best = new Map([[from, { far: 0, line: [] as Spot[] }]]);
		let here = from;
		while (here !== to) {
			const { far, line } = best.get(here)!;
			for (const next of [...left, to]) {
				const more = far + gap(here, next);
				if (more >= (best.get(next)?.far ?? Infinity)) continue;
				if (!free([here, next], a, b)) continue;
				best.set(next, {
					far: more,
					line: next === to ? line : [...line, next],
				});
			}
			left.delete(here);
			const open = [...left, to].filter((it) => best.has(it));
			if (!open.length) throw new Error(`no way goes from ${a} to ${b}`);
			here = open.reduce((p, q) =>
				best.get(q)!.far < best.get(p)!.far ? q : p,
			);
		}
		return best.get(to)!.line;
	};
	const gone = marks.filter(([, { alone }]) => !alone);
	return gone.flatMap(([a, { at: from }], i) =>
		gone.slice(i + 1).map(([b, { at: to }]): Way => {
			if (near(a, b))
				return {
					between: [a, b],
					by: BOW.map(([along, out]): Spot => [
						from[0] + along * (to[0] - from[0]),
						from[1] + along * (to[1] - from[1]) + out,
					]),
				};
			// Up or down steps one goes straight on, where the higher of the two places is.
			const [low, high] = from[1] > to[1] ? [from, to] : [to, from];
			const crossed = level.filter(
				([before, behind]) => low[1] > before - 0.01 && high[1] < behind + 0.01,
			);
			const by: Spot[] = [];
			let at = low;
			for (const [k, [before, behind]] of crossed.entries()) {
				const x = k === crossed.length - 1 ? high[0] : (low[0] + high[0]) / 2;
				by.push(...found(at, [x, before], a, b), [x, before], [x, behind]);
				at = [x, behind];
			}
			by.push(...found(at, high, a, b));
			return { between: [a, b], by: from === low ? by : by.toReversed() };
		}),
	);
}

/** So high is a step at the most, in metres: one goes up such steps out of doors without looking. */
export const RISE = 0.12;
/** Metres that whoever falls flat takes up behind where they stood, and on their face, or over with a chair, before it. */
export const FALLS = { behind: 1.95, before: 2.3 } as const;
/** Where the head of whoever falls from a mark comes to lie: behind it, and before it. */
export const fallsFrom = ({ at, spot }: Stand): readonly [Spot, Spot] => {
	const far = gap(at, spot);
	const to = (by: number): Spot => [
		at[0] + ((spot[0] - at[0]) / far) * by,
		at[1] + ((spot[1] - at[1]) / far) * by,
	];
	return [to(-FALLS.behind), to(FALLS.before)];
};
type Stand = { at: Spot; spot: Spot };
/** Whether there is room to fall behind a mark, and before it: on level ground, off the bench and out of the water. */
export function roomToFall(
	{
		bench,
		quay,
		stairs,
		water,
	}: Pick<Layout, "bench" | "quay" | "stairs" | "water">,
	mark: Stand,
) {
	const flights = (stairs?.flights ?? []).map(({ from, share }) => {
		const many = Math.round((stairs!.most / RISE) * share);
		return [from, from - (many - 1) * stairs!.tread] as const;
	});
	const free = (to: Spot) =>
		Array.from({ length: 24 }, (_, i): Spot => [
			mark.at[0] + ((to[0] - mark.at[0]) * i) / 23,
			mark.at[1] + ((to[1] - mark.at[1]) * i) / 23,
		]).every(
			([x, z]) =>
				!flights.some(([low, high]) => z < low && z > high - 0.02) &&
				!(quay && z < quay.z + 0.2 && x > quay.from - 0.2) &&
				!water?.wet(x, z) &&
				!(water?.lever && gap(water.lever.at, [x, z]) < PAST) &&
				!(
					bench &&
					Math.abs(x - bench.at[0]) < 1.4 &&
					Math.abs(z - bench.at[1]) < 0.35
				),
		) &&
		// (Nor beyond the flight.)
		flights.every(([low]) => mark.at[1] > low === to[1] > low);
	const [behind, before] = fallsFrom(mark);
	return { behind: free(behind), before: free(before) };
}

/** The lines along which those who watch see each place where somebody stands: nothing stands before them. */
export const sightsOf = ({ shots, marks }: Pick<Layout, "shots" | "marks">) =>
	Object.values(shots).flatMap(({ eye: [x, up, z], to, fov }) => {
		const half = Math.tan((fov * Math.PI) / 360) * (16 / 9) * 0.98;
		const [dx, dz] = [to[0] - x, to[2] - z];
		const long = Math.hypot(dx, dz);
		return Object.values(marks).flatMap(({ at }): Sight[] => {
			const on = ((at[0] - x) * dx + (at[1] - z) * dz) / long;
			const aside = Math.abs((at[1] - z) * dx - (at[0] - x) * dz) / long;
			return on > 0.5 && aside < on * half
				? [{ eye: [x, z], to: at, up, low: 0, half: 0.55 }]
				: [];
		});
	});

const both = (x: number, z: number): Spot[] => [
	[-x, z],
	[x, z],
];
/** Two rows towards the back, `half` to either side: `many` pairs, `apart` metres from each other. */
export const avenue = (
	half: number,
	from: number,
	apart: number,
	many: number,
) =>
	Array.from({ length: many }, (_, k) => both(half, from - k * apart)).flat();
/** One row across the back, from its middle outwards. */
export const rowAt = (z: number, apart: number, many: number): Spot[] =>
	Array.from({ length: many }, (_, k): Spot => [
		(k % 2 ? 1 : -1) * Math.ceil(k / 2) * apart + (many % 2 ? 0 : apart / 2),
		z,
	]);
export const corners = (half: number, front: number, back: number): Spot[] => [
	...both(half, back),
	...both(half, front),
];
export const ring = ([x, z]: Spot, wide: number, many: number): Spot[] =>
	Array.from({ length: many }, (_, k): Spot => {
		const turn = ((k + 0.5) / many) * 2 * Math.PI;
		return [x + wide * Math.sin(turn), z + wide * 0.72 * Math.cos(turn)];
	});
/** Over all of an ellipse, evenly but in no rows. */
export const strewn = (
	[x, z]: Spot,
	wide: number,
	deep: number,
	many: number,
): Spot[] =>
	Array.from({ length: many }, (_, k): Spot => {
		const turn = k * 2.39996 + 0.7;
		const far = Math.sqrt((k + 0.5) / many);
		return [x + wide * far * Math.sin(turn), z + deep * far * Math.cos(turn)];
	});
