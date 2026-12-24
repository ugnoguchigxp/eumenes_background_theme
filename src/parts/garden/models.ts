import type { V } from "../vector";
import type { Place, StoneForm } from "./kinds";

/** The models that a garden is laid with (made by scripts/garden, which makes more than these). */
export const gardenModels = [
	"stone-tall-a",
	"stone-tall-b",
	"stone-tall-c",
	"stone-low-a",
	"stone-low-b",
	"stone-low-c",
	"stone-flat-a",
	"stone-flat-b",
	"step-stone",
	"sandals",
	"basin-rough",
	"basin-round",
	"water-ladle",
	"lantern-snow",
	"lantern-tall",
	"lantern-planted",
	"lantern-hanging",
	"ridge-end",
	"carp",
] as const;
export type GardenModel = (typeof gardenModels)[number];
export const modelsOf: Readonly<Record<StoneForm, readonly GardenModel[]>> = {
	tall: ["stone-tall-a", "stone-tall-b", "stone-tall-c"],
	low: ["stone-low-a", "stone-low-b", "stone-low-c"],
	flat: ["stone-flat-a", "stone-flat-b"],
};

/**
 * Which way the beds of the schist stones lie, square to them, on the models as they are. (scripts/garden/stones.py
 * breaks them along beds of its own, and then stretches them to their size: these are those by one over the stretch.)
 */
const beds: Readonly<Record<string, V>> = {
	"stone-tall-a": [0.73, 0.65, 0.18],
	"stone-tall-b": [-0.6, 0.78, 0.18],
	"stone-tall-c": [-0.63, 0.73, 0.26],
	"stone-low-a": [0.41, 0.89, 0.2],
	"stone-low-b": [-0.51, 0.83, 0.21],
	"stone-low-c": [-0.44, 0.85, 0.28],
};
export const bedsOf = (name: string): V => beds[name] ?? [0, 0, 0];

/** A model as it stands somewhere. */
export type Thing = {
	model: GardenModel;
	/** Its foot's middle, which way its width goes, and which way it stands up. */
	at: V;
	along: V;
	up: V;
	/** Width, height and depth that it is stretched to; without it, it is as it was made. */
	size?: V;
	/** How much moss grows on it, for what grows on others: 0 to 1. */
	moss?: number;
	seed: number;
};

/** So much of a stone's height is under the ground. */
export const SUNK = 0.1;
/** The stone one steps down on, before the veranda's middle bay: how far from its edge, how high over the ground, how wide and how deep. */
export const STEP = { away: 0.3, high: 0.36, wide: 1.25, deep: 0.44 } as const;
/** That stone, and on it a pair of sandals that wait for one, their toes outwards. */
export function stepOf(place: Place): Thing[] {
	const zero = place(0, 0, 0);
	const way = (right: number, away: number): V => {
		const p = place(right, 0, away);
		return [p[0] - zero[0], 0, p[2] - zero[2]];
	};
	const up: V = [0, 1, 0];
	return [
		{
			model: "step-stone",
			at: place(0, -SUNK, STEP.away),
			along: way(1, 0),
			up,
			size: [STEP.wide, STEP.high + SUNK, STEP.deep],
			// (It lies dry under the eaves, is trodden, and swept.)
			moss: 0,
			seed: 3,
		},
		{
			model: "sandals",
			at: place(0.12, STEP.high - 0.004, STEP.away + 0.01),
			along: way(-1, 0.05),
			up,
			seed: 5,
		},
	];
}
