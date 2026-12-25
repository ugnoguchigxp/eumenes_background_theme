import { randomOf } from "../random";
import { mostAt } from "../../algorithms/sights";
import { tube, works, type Works } from "../works/shape";
import { corridorMoss, pathBanks } from "./banks";
import { corridorOf, lampsOf } from "./corridor";
import { CLEAR, mossSide, pondSide, poolFace, sideHigh } from "./corridor-side";
import { toPool } from "./pond-shape";
import { bambooGate, tiledGate } from "./gates";
import { blindsOf } from "./blinds";
import { baysOf, DOORS } from "./built";
import { hallEnds, hallOf, type Hipped } from "./halls";
import { court, placeAt, veranda } from "./kinds";
import { type GardenModel, SUNK, type Thing } from "./models";
import { cutStones, foundStones, paved, type Spot } from "./paving";
import { composed, opened } from "./compose";
import { LAND } from "./grounds";
import type { Trained } from "./grove-three";
import {
	type Beside,
	besideOf,
	corridorLine,
	courtOf,
	GATE,
	gateLooks,
	isPath,
	PATH,
	seedOf,
	type Span,
	type TourRoad,
} from "./tour";
import { sceneryOf, withScenery } from "./scenery";
import {
	ladleOn,
	LONG,
	standing,
	towards,
	treeModels,
	up,
	type Wayside,
} from "./standing";
import { roomLamps } from "./rooms";
import type { Laying } from "./three";
import { nothingYet, yardOf } from "./yard";

/** The ends of a court's hall that one comes to, or leaves it by, over a path. */
export const hippedAt = ({ before, after, open }: Span): Hipped => {
	const [first, last] = [before, after].map((one) => !!one && isPath(one)) as [
		boolean,
		boolean,
	];
	return open > 0 ? [last, first] : [first, last];
};
/** What a court on the way is laid with, and its hall; and what trees stand there, each in its own place. */
export function courtPiece(
	road: TourRoad,
	span: Span,
	origin: readonly [number, number],
) {
	const place = courtOf(road, span, origin);
	const seed = seedOf(road, span);
	const { sights } = road;
	const garden = sights
		? opened(composed(span.set, seed), (right, away, round, high) => {
				const [x, , z] = place(right, 0, away);
				const most = mostAt(sights, x + origin[0], z + origin[1], round);
				return most < high - veranda.up;
			})
		: composed(span.set, seed);
	const hipped = hippedAt(span);
	/** Under the eaves at either end of the veranda one hangs on a rod. */
	const hangs = (side: number, up: number) =>
		place(side * (court.wide / 2 - 1.5), up, 0.36);
	const LOW = veranda.beam - 0.62;
	const rods = works();
	for (const side of [-1, 1])
		tube(
			rods,
			[
				[hangs(side, LOW + 0.33), 0.007],
				[hangs(side, veranda.eaves + 0.08), 0.007],
			],
			{ stuff: "iron", seed: 2, sides: 5 },
		);
	const lantern = (side: number): Thing => ({
		model: "lantern-hanging",
		at: hangs(side, LOW),
		along: towards(road.at(span.from).heading),
		up,
		moss: 0,
		seed: 5 + side,
	});
	const laying = (): Laying => ({
		garden,
		more: {
			works: [
				hallOf(place, hipped),
				rods,
				// (Not every one has them: so one veranda is not like the next.)
				...(span.set % 2 ? [blindsOf(place, seed)] : []),
			],
			things: [
				...hallEnds(place, hipped),
				lantern(-1),
				lantern(1),
				...garden.lanterns.map(({ model, right, away, ground }): Thing => ({
					model,
					at: place(right, ground, away),
					along: towards(road.at(span.from).heading),
					up,
					moss: 0.5,
					seed: 11,
				})),
			],
		},
	});
	return {
		place,
		laying,
		/** What light its rooms throw out by night. */
		lamps: roomLamps(place, baysOf(garden.seed), DOORS),
		trees: garden.trees.map(({ sort, right, away, ground, size }): Trained => {
			const at = place(right, ground, away);
			// Its long branch reaches in over the sand, more towards the veranda than along it.
			const to = place(0.7 * right, 0, 0.35 * court.deep);
			const inwards = Math.atan2(to[2] - at[2], to[0] - at[0]);
			const model = treeModels[sort];
			return model === undefined
				? { at, turn: inwards - LONG, size }
				: { at, turn: right * 2.4 + away, size, model };
		}),
	};
}

/** The stones that a path is laid with, by lengths: from where to where of it, and whether they are cut there. */
export function* laidStones(
	at: Beside,
	span: Span,
	seed: number,
	lengths: readonly (readonly [from: number, to: number, cut: boolean])[],
): Generator<void, Works[]> {
	const all: Works[] = [];
	for (const [k, [from, to, cut]] of lengths.entries()) {
		const stones: Spot[][] = (cut ? cutStones : foundStones)(
			to - from,
			PATH,
			seed + k,
		);
		yield;
		all.push(
			paved(stones, (l, w, h) => at(span.from + from + l, w, h), {
				seed: seed + k,
				round: cut ? 0.008 : 0.014,
			}),
		);
		yield;
	}
	return all;
}
/** A path: its gate, its stones and its banks. */
export function* pathPiece(
	road: TourRoad,
	span: Span,
	origin: readonly [number, number],
): Generator<void, Wayside> {
	const at = besideOf(road, origin);
	const seed = seedOf(road, span);
	const random = randomOf(seed, 83);
	const long = span.to - span.from;
	const look = gateLooks[span.set]!;
	const { x, z, heading } = road.at(span.from + GATE);
	const place = placeAt([x - origin[0], 0, z - origin[1]], heading);
	const gate = (look === "tiled" ? tiledGate : bambooGate)(
		place,
		look === "tiled" ? 9.4 : 7.6,
		seed % 17,
	);
	yield;
	// Before the gate they are cut, behind it as they were found, and at the last cut again; or the other way round.
	const [first, last] = [GATE + 2.6, long - 11 - 3 * random()];
	const cut = look === "bamboo";
	const stones = yield* laidStones(at, span, seed, [
		[0, first, !cut],
		[first, last, cut],
		[last, long, !cut],
	]);
	const ground = yield* pathBanks(span, at);
	yield;
	const scenery = yield* sceneryOf(road, span, origin);
	return withScenery(
		{ origin, ...ground, works: [gate.works, ...stones], things: gate.things },
		scenery,
	);
}

/** The lanterns that hang in a corridor over a pond. */
const hangingLamps = (
	road: TourRoad,
	span: Span,
	origin: readonly [number, number],
): Thing[] =>
	lampsOf(corridorLine(road, span, origin)).map(({ at, along }, k) => ({
		model: "lantern-hanging",
		at,
		along,
		up,
		moss: 0,
		seed: 5 + k,
	}));
/** A corridor between two halls, and what stands in the moss beside it. */
export function* corridorPiece(
	road: TourRoad,
	span: Span,
	origin: readonly [number, number],
): Generator<void, Wayside> {
	const at = besideOf(road, origin);
	const seed = seedOf(road, span);
	const random = randomOf(seed, 89);
	const built = corridorOf(
		corridorLine(road, span, origin),
		-LAND,
		seed % 40,
		span.wet,
	);
	yield;
	const moss = yield* corridorMoss(span, at);
	yield;
	const long = span.to - span.from;
	const side = random() < 0.5 ? 1 : -1;
	const scenery = nothingYet();
	const yard = yardOf(
		road,
		span,
		origin,
		{
			seed,
			side: 1,
			high: (l, u) => sideHigh(span, span.from + l, u),
			clear: CLEAR,
			dry: span.wet ? toPool : undefined,
		},
		scenery,
	);
	const own = { origin, moss, works: [built] };
	if (span.wet) {
		scenery.streams.push({
			runs: 0.04,
			face: poolFace((l, u, h) => at(span.from + l, u, h)),
		});
		yield;
		pondSide(yard, long);
		return withScenery(
			{ ...own, things: hangingLamps(road, span, origin) },
			scenery,
		);
	}
	for (const [off, u, r] of [
		[0.24, -side * 3.2, 0.9],
		[0.52, side * 3.6, 0.8],
		[0.76, -side * 3.8, 0.8],
	] as const)
		yard.keep(long * off, u, r);
	mossSide(yard, side, long);
	yield;
	const on = (
		model: GardenModel,
		off: number,
		u: number,
		more?: Parameters<typeof standing>[4],
	) => {
		const s = span.from + off;
		return standing(road, at, model, [s, u, sideHigh(span, s, u) - 0.04], more);
	};
	const round = seed % 2 === 1;
	const basin = on(
		round ? "basin-round" : "basin-rough",
		long * 0.24,
		-side * 3.2,
		{ turn: 1.2 },
	);
	const things = [
		basin,
		...(round ? [ladleOn(basin)] : []),
		on("lantern-snow", long * 0.52, side * 3.5, { turn: 0.4 }),
		on("stone-low-b", long * 0.52 + 0.9, side * 4.1, {
			size: [0.8, 0.5, 0.5],
			turn: 0.8,
		}),
		on("stone-flat-a", long * 0.24 - 0.2, -side * 2.55, {
			size: [0.62, 0.16 + SUNK, 0.46],
			turn: 0.2,
			moss: 0.4,
		}),
		on("stone-low-c", long * 0.24 + 0.8, -side * 3.6, {
			size: [0.66, 0.46, 0.44],
			turn: 2.2,
		}),
		on("stone-tall-b", long * 0.77, -side * 4, {
			size: [0.6, 1.05, 0.5],
			turn: 1.1,
		}),
		on("stone-low-a", long * 0.77 - 0.8, -side * 3.5, {
			size: [0.9, 0.5, 0.56],
			turn: 0.3,
		}),
	];
	return withScenery({ ...own, things }, scenery);
}
