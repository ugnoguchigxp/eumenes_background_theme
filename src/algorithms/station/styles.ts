/**
 * The eight kinds of station: of two lands, at four times. `lasting` is what a station keeps from when it was built, `renewed` what
 * it has of the time at which one sees it. Colours have grey in them, all of them.
 */
import type { Of, Rgb } from "../house/pieces";
import type { Asked } from "../values";
import type { Era, Land, station } from "./values";

export type StationAsked = Asked<typeof station>;
/** Told of what was asked for and cannot be: why, and what it has come to, if that is one of its values. */
export type Tell = (
	what: keyof StationAsked,
	why: string,
	there?: string | number,
) => void;
type Size = StationAsked["size"];
type Usual = { -readonly [K in keyof StationAsked]?: StationAsked[K] };

/** What of the platform itself is of the time that it was built. */
export type Lasting = {
	/** Its wall by the rails; and the stones along its edge: so wide, so thick, and so far out over the wall. */
	wall: Of;
	lip: Of & { wide: number; thick: number; out: number; each: number };
	/** How high it was over the rails then. */
	high: number;
	/** The roof's own: metres from the platform to its eaves, up for each metre in, and from one column to the next. */
	eave: number;
	pitch: number;
	bay: number;
	/** What one sees from under it, and the colours that its cover may have. */
	under: Of;
	covers: readonly Rgb[];
	/** What stands along the back of a platform that has rails on one side only. */
	fence:
		| "boards"
		| "posts"
		| "slabs"
		| "steel"
		| "panes"
		| "paling"
		| "brick"
		| "mesh";
	values: Usual;
};
/** What of the platform is of the time at which one sees it. */
export type Renewed = {
	floor: Of;
	/** Lines and strips along the edge: from so far in, so wide. */
	strips: readonly { from: number; wide: number; of: Of }[];
	/** What a platform's edge was raised with, if it was. */
	raised: Of;
	values: Usual;
};

const concrete: Of = { stuff: "concrete", tint: [0.55, 0.545, 0.52], seed: 11 };
const pale: Of = { stuff: "concrete", tint: [0.61, 0.605, 0.585], seed: 23 };
const line: Of = { stuff: "paint", tint: [0.68, 0.67, 0.63], seed: 3 };
const yellow: Rgb = [0.67, 0.58, 0.32];

export const lasting = {
	japan: {
		"1900": {
			wall: { stuff: "rubble", tint: [0.5, 0.485, 0.45], seed: 5 },
			lip: {
				stuff: "plaster",
				tint: [0.57, 0.555, 0.52],
				seed: 9,
				wide: 0.42,
				thick: 0.2,
				out: 0.06,
				each: 0.9,
			},
			high: 0.61,
			eave: 3,
			pitch: 0.46,
			bay: 3.64,
			under: { stuff: "planks", tint: [0.43, 0.365, 0.29], seed: 31 },
			covers: [
				[0.36, 0.37, 0.38],
				[0.33, 0.335, 0.34],
			],
			fence: "boards",
			values: {
				roof: "gable",
				bears: "timber",
				edge: "none",
				cover: "tile",
				paint: "brown",
				house: "wood",
				crossing: "boards",
			},
		},
		"1950": {
			wall: { stuff: "concrete", tint: [0.5, 0.49, 0.465], seed: 14 },
			lip: {
				stuff: "concrete",
				tint: [0.56, 0.55, 0.52],
				seed: 40,
				wide: 0.5,
				thick: 0.15,
				out: 0.05,
				each: 1.8,
			},
			high: 0.92,
			eave: 3.1,
			pitch: 0.3,
			bay: 5,
			under: { stuff: "planks", tint: [0.5, 0.45, 0.37], seed: 32 },
			covers: [
				[0.46, 0.46, 0.45],
				[0.42, 0.41, 0.39],
			],
			fence: "posts",
			values: {
				roof: "gable",
				bears: "rail",
				edge: "none",
				cover: "corrugated",
				paint: "cream",
				house: "wood",
				crossing: "bridge",
			},
		},
		"1980": {
			wall: { ...concrete, seed: 17 },
			lip: { ...pale, wide: 0.6, thick: 0.12, out: 0.12, each: 2 },
			high: 1.1,
			eave: 3.3,
			pitch: 0.12,
			bay: 6,
			under: { stuff: "folded", tint: [0.6, 0.61, 0.6], seed: 33 },
			covers: [
				[0.55, 0.57, 0.58],
				[0.5, 0.54, 0.56],
			],
			fence: "steel",
			values: {
				roof: "butterfly",
				bears: "steel",
				edge: "none",
				cover: "folded",
				paint: "grey",
				house: "concrete",
				crossing: "over",
			},
		},
		now: {
			wall: { ...pale, seed: 18 },
			lip: { ...pale, wide: 0.6, thick: 0.14, out: 0.14, each: 2.5 },
			high: 1.1,
			eave: 3.5,
			pitch: 0.05,
			bay: 7,
			under: { stuff: "planks", tint: [0.58, 0.49, 0.38], seed: 34 },
			covers: [
				[0.52, 0.54, 0.55],
				[0.58, 0.59, 0.58],
			],
			fence: "panes",
			values: {
				roof: "flat",
				bears: "steel",
				edge: "fascia",
				cover: "folded",
				paint: "white",
				house: "glass",
				crossing: "over",
			},
		},
	},
	west: {
		"1900": {
			wall: { stuff: "brick", tint: [0.48, 0.36, 0.31], seed: 6 },
			lip: {
				stuff: "plaster",
				tint: [0.58, 0.565, 0.525],
				seed: 12,
				wide: 0.62,
				thick: 0.12,
				out: 0.16,
				each: 1.2,
			},
			high: 0.86,
			eave: 3.5,
			pitch: 0.42,
			bay: 6,
			under: { stuff: "planks", tint: [0.62, 0.58, 0.49], seed: 35 },
			covers: [
				[0.33, 0.345, 0.375],
				[0.36, 0.355, 0.36],
			],
			fence: "paling",
			values: {
				roof: "gable",
				bears: "iron",
				rows: "two",
				edge: "dagger",
				cover: "slate",
				paint: "green",
				house: "brick",
				crossing: "bridge",
			},
		},
		"1950": {
			wall: { ...concrete, seed: 21 },
			lip: { ...pale, wide: 0.6, thick: 0.1, out: 0.12, each: 1.5 },
			high: 0.92,
			eave: 3.3,
			pitch: 0,
			bay: 6.5,
			under: { stuff: "plaster", tint: [0.66, 0.65, 0.61], seed: 36 },
			covers: [[0.45, 0.45, 0.44]],
			fence: "slabs",
			values: {
				roof: "flat",
				bears: "concrete",
				edge: "fascia",
				cover: "slate",
				paint: "white",
				house: "concrete",
				crossing: "bridge",
			},
		},
		"1980": {
			wall: { ...concrete, seed: 22 },
			lip: { ...pale, wide: 0.6, thick: 0.1, out: 0.12, each: 1.2 },
			high: 0.92,
			eave: 2.95,
			pitch: 0,
			bay: 4.2,
			under: { stuff: "planks", tint: [0.55, 0.48, 0.38], seed: 37 },
			covers: [[0.38, 0.38, 0.38]],
			fence: "steel",
			values: {
				roof: "flat",
				bears: "steel",
				rows: "two",
				edge: "fascia",
				cover: "slate",
				paint: "red",
				house: "panel",
				crossing: "bridge",
			},
		},
		now: {
			wall: { ...pale, seed: 24 },
			lip: { ...pale, wide: 0.6, thick: 0.12, out: 0.14, each: 2 },
			high: 0.92,
			eave: 3.3,
			pitch: 0.2,
			bay: 7.5,
			under: { stuff: "paint", tint: [0.68, 0.69, 0.69], seed: 38 },
			covers: [[0.6, 0.62, 0.63]],
			fence: "mesh",
			values: {
				roof: "butterfly",
				bears: "tube",
				edge: "fascia",
				cover: "glass",
				paint: "grey",
				house: "glass",
				crossing: "bridge",
			},
		},
	},
} as const satisfies Record<Land, Record<Era, Lasting>>;

const dots: Of = { stuff: "tactile", tint: yellow, seed: 0 };
export const renewed = {
	japan: {
		"1900": {
			floor: { stuff: "earth", tint: [0.55, 0.5, 0.43], seed: 8 },
			strips: [],
			raised: concrete,
			values: { lamp: "gas", signs: "brush", clock: 0, vending: 0, lifts: 0 },
		},
		"1950": {
			floor: { stuff: "asphalt", tint: [0.39, 0.385, 0.375], seed: 4 },
			strips: [{ from: 0.62, wide: 0.12, of: line }],
			raised: concrete,
			values: {
				lamp: "shade",
				signs: "enamel",
				clock: 1,
				vending: 0,
				lifts: 0,
			},
		},
		"1980": {
			floor: { stuff: "asphalt", tint: [0.42, 0.42, 0.41], seed: 6 },
			strips: [{ from: 0.8, wide: 0.3, of: dots }],
			raised: pale,
			values: { lamp: "tube", signs: "box", clock: 1, vending: 1, lifts: 0 },
		},
		now: {
			floor: { stuff: "paving", tint: [0.55, 0.545, 0.525], seed: 16 },
			strips: [
				{ from: 0.8, wide: 0.3, of: dots },
				// (The bar on its inner side tells which way the platform is.)
				{ from: 1.1, wide: 0.07, of: { ...dots, seed: 2 } },
			],
			raised: pale,
			values: { lamp: "strip", signs: "band", clock: 1, vending: 2, lifts: 1 },
		},
	},
	west: {
		"1900": {
			floor: { stuff: "paving", tint: [0.52, 0.5, 0.46], seed: 131 },
			strips: [],
			raised: concrete,
			values: { lamp: "gas", signs: "brush", clock: 1, vending: 0, lifts: 0 },
		},
		"1950": {
			floor: { stuff: "asphalt", tint: [0.41, 0.405, 0.395], seed: 10 },
			strips: [{ from: 0.6, wide: 0.15, of: line }],
			raised: concrete,
			values: {
				lamp: "shade",
				signs: "enamel",
				clock: 1,
				vending: 0,
				lifts: 0,
			},
		},
		"1980": {
			floor: { stuff: "paving", tint: [0.5, 0.5, 0.485], seed: 140 },
			strips: [{ from: 0.75, wide: 0.12, of: { ...line, tint: yellow } }],
			raised: pale,
			values: { lamp: "tube", signs: "box", clock: 1, vending: 0, lifts: 0 },
		},
		now: {
			floor: { stuff: "paving", tint: [0.54, 0.54, 0.53], seed: 150 },
			strips: [
				{
					from: 0.76,
					wide: 0.4,
					of: { stuff: "tactile", tint: [0.62, 0.58, 0.47], seed: 1 },
				},
				{ from: 1.22, wide: 0.1, of: { ...line, tint: yellow } },
			],
			raised: pale,
			values: { lamp: "strip", signs: "band", clock: 1, vending: 1, lifts: 1 },
		},
	},
} as const satisfies Record<Land, Record<Era, Renewed>>;

const sizes = {
	halt: {
		long: 40,
		wide: 4,
		covered: 0.16,
		benches: 1,
		stairs: 1,
		lifts: 0,
		clock: 0,
		vending: 0,
		house: "none",
	},
	small: { long: 70, wide: 5, covered: 0.45, benches: 2, stairs: 1 },
	town: { long: 90, wide: 6.5, covered: 0.75, benches: 3, stairs: 1 },
	great: { long: 150, wide: 9.5, covered: 1, benches: 6, stairs: 2 },
} as const satisfies Record<Size, Usual>;

/** What is usual for a station of that land and those two times, so large and laid out so. */
export function usualOf(
	land: Land,
	built: Era,
	seen: Era,
	size: Size,
	laid: StationAsked["laid"],
): Usual {
	const [old, fresh] = [lasting[land][built], renewed[land][seen]];
	const { values } = old;
	const own: Usual = {
		wear: built === seen ? 0.2 : 0.45,
		platformDoors: "none",
		ramp: 0,
		escalators: "none",
		kiosk: 0,
		stairWay: "right",
		rows: laid === "island" || laid === "terminus" ? "one" : "two",
		tracks: laid === "terminus" ? 4 : size === "great" ? 4 : 2,
		...values,
		...fresh.values,
		...sizes[size],
		// (An edge that was too low for the trains of a later time was raised.)
		high: Math.max(old.high, lasting[land][seen].high),
	};
	if (size === "halt" || size === "small")
		if (own.crossing === "over") own.crossing = "boards";
	if (laid === "terminus") own.crossing = "none";
	if (size === "great") {
		if (built === "1900" && land === "west")
			own.roof = laid === "terminus" ? "hall" : "saw";
		if (built === "1900" && land === "japan")
			Object.assign(own, { bears: "iron", edge: "scale", paint: "green" });
		if (built === "now" || seen === "now")
			Object.assign(own, { escalators: "up", lifts: 1 });
		else if (seen === "1980") own.escalators = "up";
		if (seen !== "1900") own.kiosk = 1;
		if (own.crossing === "boards") own.crossing = "bridge";
	}
	if (size === "halt" && fresh.values.lifts) own.ramp = 1;
	own.exit = exitBy(own.crossing as string);
	return own;
}
/** Which way one leaves to get to that. */
const exitBy = (crossing: string) =>
	crossing === "passage"
		? "down"
		: crossing === "bridge" || crossing === "over"
			? "up"
			: "level";
/** Of how one leaves and how one gets over the rails one alone may be asked for: then the other goes with it, and not with what is usual. */
export function goingWith(
	{ exit, crossing }: Readonly<Record<string, unknown>>,
	usual: Usual,
	laid: StationAsked["laid"],
): Usual {
	if (exit === undefined && crossing !== undefined)
		return { ...usual, exit: exitBy(crossing as string) };
	if (exit === undefined || crossing !== undefined || exit === "both")
		return usual;
	if (exit === "level")
		return {
			...usual,
			crossing: laid === "facing" || laid === "island" ? "boards" : "none",
		};
	return exitBy(usual.crossing as string) === exit
		? usual
		: { ...usual, crossing: exit === "down" ? "passage" : "bridge" };
}
