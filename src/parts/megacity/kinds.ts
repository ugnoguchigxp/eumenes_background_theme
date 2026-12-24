/**
 * A megacity's street: what every file of this part agrees on, besides what every town does
 * (../town/kinds.ts).
 */
import {
	GLOBE_IN,
	Kind,
	LAMP_IN,
	PLATFORM,
	across,
	liesOpen,
	openRight,
	type PropName,
	type Road,
	type Section,
	type Side,
	type Stretch,
} from "../town/kinds";
import type { Draft, Sorts } from "../town/writer";

export const districts = [
	"avenue",
	"backstreet",
	"market",
	"neon",
	"quay",
	"bridge",
	"arcade",
	"station",
] as const;
export type District = (typeof districts)[number];
export const sections: Record<District, Section> = {
	avenue: {
		closed: 4.6,
		right: openRight.avenue,
		far: 31,
		beyond: "road",
		sort: 1,
		eaves: 36,
	},
	quay: {
		closed: 4.2,
		right: openRight.quay,
		far: 32,
		beyond: "canal",
		sort: 2,
		eaves: 36,
	},
	backstreet: {
		closed: 4.8,
		right: 4.8,
		far: 0,
		beyond: "wall",
		sort: 3,
		eaves: 36,
	},
	neon: {
		closed: 5.8,
		right: openRight.neon,
		far: 0,
		beyond: "wall",
		sort: 4,
		eaves: 36,
	},
	market: {
		closed: 6.4,
		right: 6.4,
		far: 0,
		beyond: "wall",
		sort: 5,
		eaves: 36,
	},
	// Over the canal, from one bank to the other.
	bridge: {
		closed: 3.1,
		right: openRight.bridge,
		far: 32,
		beyond: "canal",
		both: true,
		sort: 7,
		eaves: 36,
	},
	// Two streets within a building (./hall.ts): shops on three floors under a vault of glass,
	arcade: {
		closed: 7.2,
		right: 7.2,
		far: 0,
		beyond: "wall",
		roof: 17.4,
		sort: 8,
		eaves: 36,
	},
	// and a platform beside two tracks.
	station: {
		closed: 6.4,
		right: PLATFORM,
		far: 17,
		beyond: "track",
		roof: 11,
		sort: 9,
		eaves: 36,
	},
};
/** The same in this city. */
export function wallAt(district: District, open: Side, side: Side) {
	return across(sections[district], open, side);
}
/** Metres from the road's middle to the elevated road beside it, in every district that has one. */
export const VIADUCT = 17;
/** Where in a dark lane its one lamp hangs, as a share of its length. */
export const LANE_LAMP = 0.4;
/** Metres from the road's middle to the lamps' posts, on the open side. */
export function lampAt(district: District) {
	return sections[district].right - (district === "neon" ? GLOBE_IN : LAMP_IN);
}
/** The sides on which a street lies open. */
export function openSides({
	district,
	open,
}: {
	district: District;
	open: Side;
}) {
	return ([-1, 1] as const).filter((side) =>
		liesOpen(sections[district], open, side),
	);
}
/** Where the houses step back by as many metres where a district begins, a house beside the gate hides it. */
export const STEP = 6;
/** Metres between the walks overhead from house to house, and between lines of washing. */
export const WALKS = 21;
export const LINES = 11;
/**
 * Pieces that a box is drawn in along a bend. A house's front would leave its curve by as much as
 * 25 cm in one piece, before the shops let into it; in four it does by less than 2.
 */
export const CUTS = 4;
/** What a tunnel is for (its flag). */
export const Bore = { road: 0, canal: 1, track: 2, passage: 3 } as const;

/** The city's boards, and what of it is built far off. */
export const sorts: Sorts = {
	board: (kind) => kind === Kind.sign || kind === Kind.paint,
	far: (kind) =>
		kind === Kind.wall ||
		kind === Kind.pod ||
		kind === Kind.sign ||
		kind === Kind.tunnel ||
		kind === Kind.glass,
	farRound: () => false,
};

/** The city's road, a length of it, and a block of it being written. */
export type CityRoad = Road<District>;
export type CityStretch = Stretch<District>;
export type CityDraft = Draft<District, PropName>;
