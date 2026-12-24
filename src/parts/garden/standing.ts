import { add, cross, unit, type V } from "../vector";
import type { Works } from "../works/shape";
import type { Cane } from "./bamboo";
import type { Ground } from "./banks";
import type { Trained } from "./grove-three";
import type { GardenModel, Thing } from "./models";
import type { Low } from "./low-three";
import type { InPond } from "./pond";
import type { WaterFace } from "./rim";
import type { Shrub } from "./shrubs";
import type { Beside, TourRoad } from "./tour";

export const up: V = [0, 1, 0];
/** The way that `heading` goes. */
export const towards = (heading: number): V => [
	Math.cos(heading),
	0,
	Math.sin(heading),
];

/** The gardens' trees by their places in ../trees/species.ts, as ./grove-three.ts has them. */
export const treeModels = {
	trained: undefined,
	broad: 0,
	pine: 8,
	maple: 10,
	cherry: 6,
	cedar: 4,
} as const;

/** What lies and stands by a stretch of the way; its places count from `origin` on the land. */
export type Wayside = {
	origin: readonly [number, number];
	land?: Ground;
	moss?: Ground;
	works: Works[];
	things: Thing[];
	/** Streams: how fast each runs, and its face. */
	streams?: { runs: number; face: WaterFace }[];
	/** Trees with places of their own, shrubs, the canes of a grove of bamboo (those by the land's places), and a pond's water: ./tour-three.ts puts them in. */
	trees?: Trained[];
	shrubs?: Shrub[];
	/** Ferns, reeds and the like. */
	low?: Low[];
	canes?: Cane[];
	/** Where incense burns, and its smoke rises. */
	smoke?: V[];
	pond?: Pond;
};
/** Where a pond lies: its places (./pond-shape.ts) as they lie in the land, counted from the piece's own origin. */
export type Pond = {
	place: InPond;
	origin: readonly [number, number];
	seed: number;
};
/** The way that the trained pine's long branch goes as it grew (../trees/conifers.ts), from x to z. */
export const LONG = -2.15;
/** Something that stands `u` to the way's right at `s`, on ground that lies `high`. */
export function standing(
	road: TourRoad,
	at: Beside,
	model: GardenModel,
	[s, u, high]: V,
	{
		turn = 0,
		...more
	}: { turn?: number } & Partial<Pick<Thing, "size" | "moss" | "seed">> = {},
): Thing {
	return {
		model,
		at: at(s, u, high),
		along: towards(road.at(s).heading + turn),
		up,
		seed: Math.floor(s) % 60,
		...more,
	};
}

/** Of the round basin: how high its rim is over its foot; and how far the ladle on it dips from its cup to its handle's end. */
const RIM = 0.55;
const DIPS = 0.0983;
/** The ladle across `basin`, a little beside its middle: its cup on the one side of the rim, its handle's end on the other. */
export function ladleOn(basin: Thing): Thing {
	const { along } = basin;
	const back = cross(along, up);
	const flat = 1 / Math.hypot(1, DIPS);
	return {
		model: "water-ladle",
		at: add(
			add(add(basin.at, along, -0.015), back, 0.07),
			up,
			RIM - 0.16 * DIPS * flat,
		),
		along: unit(add(along, up, -DIPS)),
		up: unit(add(up, along, DIPS)),
		seed: 2,
	};
}
