/**
 * What stands where, counted in the city's own records: lots in Manhattan built up from 1974 to 2016 with six floors
 * or more (PLUTO 26v3, New York City Department of City Planning), and for the heights their roofs (Building Footprints,
 * New York City Office of Technology and Innovation), both read on 2026-12-24. Widths are feet, as they are recorded.
 */
import { mix } from "../vector";
import type { Use } from "./kinds";

/** What 5, 25, 50, 75 and 95 of a hundred stay under. */
export type Spread = readonly [number, number, number, number, number];
/** And what 99 do: few houses are as high as that, and they are what is seen from afar. */
export type Floors = readonly [...Spread, number];
const SHARES = [0.05, 0.25, 0.5, 0.75, 0.95, 0.99] as const;
/** The value that a share `u` of all stay under; beyond the ends it is theirs. */
export function drawn(spread: Spread | Floors, u: number) {
	for (let i = 1; i < spread.length; i++)
		if (u < SHARES[i]!) {
			const t = (u - SHARES[i - 1]!) / (SHARES[i]! - SHARES[i - 1]!);
			return mix(spread[i - 1]!, spread[i]!, Math.max(0, t));
		}
	return spread.at(-1)!;
}
/** What it is on average. */
export function meanOf(spread: Spread) {
	let sum = SHARES[0] * (spread[0] + spread[4]);
	for (let i = 1; i < 5; i++)
		sum += ((SHARES[i]! - SHARES[i - 1]!) * (spread[i]! + spread[i - 1]!)) / 2;
	return sum;
}

/** Where in its block a lot lies: between two others, at a corner, or from street to street. */
export const places = ["inside", "corner", "through"] as const;
export type Place = (typeof places)[number];
export type District = {
	/** Share of the lots inside a block that go through it from street to street. */
	through: number;
	/** Feet along the street that a lot is wide. */
	fronts: Readonly<Record<Place, Spread>>;
	/** For lots narrower than so many feet: how many floors, and which share are offices and hotels, not homes. */
	built: Readonly<
		Record<
			Place,
			readonly {
				under: number;
				floors: Floors;
				office: number;
				hotel: number;
			}[]
		>
	>;
	/** From when to when, and which share of all of a use was built then. */
	years: Readonly<
		Record<Use, readonly (readonly [from: number, to: number, share: number])[]>
	>;
};

/** (Of lots like these a district has fewer than twenty: they are counted in all three together.) */
const few = {
	inside: [6, 7, 11, 17, 31, 36],
	wider: [6, 12, 19, 28, 40, 53],
	corner: [7, 11, 20, 30, 41, 48],
	through: [11, 23, 33, 40, 52, 55],
} as const satisfies Record<string, Floors>;

export const districts = {
	/** Between the 14th and the 59th Street or so (community districts 4 to 6): 674 lots. */
	midtown: {
		through: 0.12,
		fronts: {
			inside: [25, 46, 70, 100, 225],
			corner: [49, 98, 148, 200, 250],
			through: [41, 85, 125, 150, 250],
		},
		built: {
			inside: [
				{
					under: 50,
					floors: [6, 7, 14, 20, 32, 36],
					office: 0.06,
					hotel: 0.31,
				},
				{
					under: 100,
					floors: [7, 13, 20, 30, 41, 57],
					office: 0.1,
					hotel: 0.36,
				},
				{
					under: 421,
					floors: [7, 12, 22, 37, 58, 64],
					office: 0.1,
					hotel: 0.13,
				},
			],
			corner: [
				{
					under: 100,
					floors: [8, 11, 21, 27, 40, 45],
					office: 0.24,
					hotel: 0.15,
				},
				{
					under: 421,
					floors: [10, 24, 32, 43, 51, 68],
					office: 0.35,
					hotel: 0.07,
				},
			],
			through: [
				{
					under: 421,
					floors: [11, 23, 33, 39, 52, 61],
					office: 0.18,
					hotel: 0.23,
				},
			],
		},
		years: {
			home: [
				[1974, 1989, 0.31],
				[1990, 2004, 0.24],
				[2005, 2016, 0.44],
			],
			office: [
				[1974, 1989, 0.62],
				[1990, 2004, 0.19],
				[2005, 2016, 0.19],
			],
			hotel: [
				[1974, 1989, 0.14],
				[1990, 2004, 0.15],
				[2005, 2016, 0.71],
			],
		},
	},
	/** The southern tip (community district 1): 147 lots. */
	downtown: {
		through: 0.2,
		fronts: {
			inside: [25, 50, 122, 166, 199],
			corner: [25, 79, 118, 198, 343],
			through: [46, 78, 98, 192, 297],
		},
		built: {
			inside: [
				{ under: 50, floors: few.inside, office: 0.06, hotel: 0.22 },
				{ under: 100, floors: few.wider, office: 0.07, hotel: 0.25 },
				{ under: 421, floors: [9, 9, 24, 28, 44, 58], office: 0, hotel: 0.05 },
			],
			corner: [
				{ under: 100, floors: few.corner, office: 0.15, hotel: 0.15 },
				{
					under: 421,
					floors: [7, 19, 28, 39, 51, 54],
					office: 0.38,
					hotel: 0.21,
				},
			],
			through: [{ under: 421, floors: few.through, office: 0.16, hotel: 0.19 }],
		},
		years: {
			home: [
				[1974, 1989, 0.23],
				[1990, 2004, 0.27],
				[2005, 2016, 0.5],
			],
			office: [
				[1974, 1989, 0.82],
				[1990, 2004, 0.14],
				[2005, 2016, 0.05],
			],
			hotel: [
				[1974, 1989, 0.05],
				[1990, 2004, 0.14],
				[2005, 2016, 0.81],
			],
		},
	},
	/** Both sides of the park (community districts 7 and 8): 362 lots, all but six of them homes. */
	uptown: {
		through: 0.05,
		fronts: {
			inside: [25, 46, 72, 124, 214],
			corner: [27, 100, 150, 201, 250],
			through: [80, 178, 225, 230, 317],
		},
		built: {
			inside: [
				{ under: 50, floors: [6, 6, 7, 11, 18, 26], office: 0.02, hotel: 0 },
				{ under: 100, floors: [6, 10, 18, 24, 39, 39], office: 0.02, hotel: 0 },
				{ under: 421, floors: [8, 15, 22, 30, 44, 45], office: 0, hotel: 0.02 },
			],
			corner: [
				{ under: 100, floors: [7, 10, 20, 35, 44, 48], office: 0, hotel: 0 },
				{
					under: 421,
					floors: [13, 21, 30, 35, 45, 50],
					office: 0.03,
					hotel: 0.01,
				},
			],
			through: [{ under: 421, floors: few.through, office: 0, hotel: 0 }],
		},
		// (Offices and hotels are too few to count: as the homes.)
		years: {
			home: [
				[1974, 1989, 0.51],
				[1990, 2004, 0.21],
				[2005, 2016, 0.27],
			],
			office: [
				[1974, 1989, 0.51],
				[1990, 2004, 0.21],
				[2005, 2016, 0.27],
			],
			hotel: [
				[1974, 1989, 0.51],
				[1990, 2004, 0.21],
				[2005, 2016, 0.27],
			],
		},
	},
} as const satisfies Record<string, District>;

/** Metres from the street to the roof for each floor: 1,511 lots of homes, 167 of hotels and 124 of offices. (Ends are of 10 and 90 in a hundred.) */
export const storeys: Readonly<Record<Use, Spread>> = {
	home: [2.78, 2.98, 3.25, 3.64, 3.98],
	hotel: [2.72, 2.92, 3.17, 3.41, 3.74],
	office: [3.63, 3.92, 4.24, 4.49, 4.76],
};
