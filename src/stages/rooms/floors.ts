/**
 * What a room is laid with, as the layers of a floor (../../parts/floors): its boards, slabs and mats, which begin in a corner
 * of it, and a rug that lies on them. How light falls on it all is ./shaders.ts's.
 */
import type { Surface } from "../../algorithms/floors";
import { boundsOf, inside, type P } from "../../algorithms/rooms";
import type { Values } from "../../algorithms/values";
import { stuffOf } from "../../parts/household/kinds";
import { laid, type LaidStuff, type RoomStuff } from "../../parts/rooms/kinds";
import type { Planned } from "../../rooms";
import { floor } from "../../things/floor";
import { faceOf, type FloorAsked } from "../../things/kit/floor-face";
import type { Part } from "../../things/kit/thing";
import type { Placed } from "./places";

type Colour = readonly [number, number, number];
export type Faced = {
	surface: Surface;
	/** What its colours are to look like, 0 to 1. */
	colours: readonly Colour[];
	/** Where its middle is, how far it is turned about that, and how high the foot of its pile lies. */
	middle: P;
	turn: number;
	foot: number;
};
const paved = {
	rough: 0.7,
	varies: 0.14,
	joint: 1.6,
	third: "black-marble",
} as const;
/** What each stuff of a floor is made as; one that is not here is painted on (../../parts/rooms/looks-glsl.ts). */
const kinds: Partial<
	Record<
		LaidStuff,
		Omit<FloorAsked, "seed" | "chance"> & {
			rough?: number;
			/** How much one piece is lighter than the next. */
			varies?: number;
		}
	>
> = {
	"oak-floor": { kind: "planks", varies: 0.2 },
	"dark-floor": { kind: "planks", varies: 0.2 },
	"herring-floor": { kind: "herringbone", varies: 0.2 },
	"slab-floor": { kind: "concrete", unit: 2 },
	"checked-floor": { kind: "marble", unit: 0.825, turn: -45, rough: 0.3 },
	"grey-pavers": { kind: "tiles", unit: 4 / 3, ...paved },
	"clay-pavers": { kind: "tiles", unit: 4 / 3, ...paved },
	"tatami-floor": { kind: "tatami" },
	"carpet-floor": { kind: "red-carpet", pattern: "plain" },
	"painted-floor": { kind: "concrete", unit: 2, joint: 0.5, rough: 0.36 },
};
const share = ([r, g, b]: Colour): Colour => [r / 255, g / 255, b / 255];

/** The floor of a room that lies between these, of that stuff; none, if it is painted on. */
export function floorOf(
	stuff: RoomStuff,
	{
		left,
		right,
		back,
		front,
	}: Record<"left" | "right" | "back" | "front", number>,
): Faced | undefined {
	const own = Object.hasOwn(kinds, stuff) && kinds[stuff as LaidStuff];
	if (!own) return undefined;
	const { rough, varies, ...asked } = own;
	const [wide, long] = [right - left, front - back];
	const { surface, tones, main } = faceOf(
		{ ...asked, seed: 1, chance: () => 0.5 },
		[wide, long],
	);
	const [colour] = laid[stuff as LaidStuff];
	return {
		surface: {
			...surface,
			// (Its walls end it, and not a hem of its own.)
			size: [wide + 2, long + 2],
			...(rough !== undefined && { rough }),
			...(varies !== undefined &&
				surface.laid && {
					laid: { ...surface.laid, varies },
				}),
		},
		colours: tones.map((name) =>
			share(name === main ? colour : stuffOf(name).colour),
		),
		middle: [(left + right) / 2, (back + front) / 2],
		turn: 0,
		foot: -(surface.pile?.high ?? 0),
	};
}

const kindsOfRug = [
	"persian",
	"kilim",
	"shag",
	"red-carpet",
	"rush-mat",
	"sheepskin",
] as const satisfies readonly FloorAsked["kind"][];
/** What may be asked of what lies on the floor of a room. */
export const rugValues = {
	rug: {
		means: "what lies on the floor under its table and its seats, if anything",
		usual: "none",
		of: ["none", ...kindsOfRug],
	},
} as const satisfies Values;

/** Metres of it before and behind the table and the seats, and to their sides; and from it to a wall. */
const [ROUND, SIDE, CLEAR] = [0.45, 0.6, 0.12] as const;
/** The rug that is asked for, under the table of that room; none, if there is no room for it. */
export function rugIn(
	{ rug = "none" }: Readonly<Record<string, unknown>>,
	{ outline }: Planned,
	{ table: { at, wide, deep }, seats, low }: Placed,
) {
	const kind = kindsOfRug.find((it) => it === rug);
	if (!kind) return undefined;
	const zs = [at[1] - deep / 2, at[1] + deep / 2, ...seats.map(([, z]) => z)];
	const [back, front] = [Math.min(...zs) - ROUND, Math.max(...zs) + ROUND];
	const middle: P = [at[0], (back + front) / 2];
	const { left, right, ...ends } = boundsOf(outline);
	/** Half of it: along the table, and across that. */
	const half = [
		Math.min(
			wide / 2 + SIDE,
			middle[0] - left - CLEAR,
			right - middle[0] - CLEAR,
		),
		Math.min(
			(front - back) / 2,
			middle[1] - ends.back - CLEAR,
			ends.front - middle[1] - CLEAR,
		),
	] as const;
	const fits = [-1, 1].every((a) =>
		[-1, 1].every((b) =>
			inside(outline, [middle[0] + a * half[0], middle[1] + b * half[1]]),
		),
	);
	if (!fits || Math.min(...half) < 0.4) return undefined;
	// (The longer way of it lies along the table.)
	const turned = half[0] > half[1];
	const [a, b] = turned ? [half[1], half[0]] : half;
	return {
		// (Round cushions its pile is short: else they were gone in it.)
		made: floor({ kind, wide: 2 * a, long: 2 * b, ...(low && { pile: 0.4 }) }),
		middle,
		turn: turned ? Math.PI / 2 : 0,
	};
}
/** The face of its part that is one. */
export function faceOfRug(
	{ surface, tones }: NonNullable<Part["laid"]>,
	middle: P,
	turn: number,
	high: number,
): Faced {
	return {
		surface,
		colours: tones.map((name) => share(stuffOf(name).colour)),
		middle,
		turn,
		foot: high - (surface.pile?.high ?? 0),
	};
}
