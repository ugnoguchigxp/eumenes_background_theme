/**
 * A town's street: what every town agrees on. The road comes first and the houses
 * are put up along both its sides, so nothing ever stands in the way.
 *
 * A place along the road is `s`, metres along it, `u`, metres to the right of its middle, and `h`,
 * metres above its surface there. In the world x and z lie flat, y is up, and a heading turns from
 * +x to +z: the way on is (cos heading, sin heading), the right of it (-sin heading, cos heading).
 */
import type { Sight } from "../../algorithms/sights";

/** Left and right of the way on. */
export type Side = -1 | 1;

/**
 * Across the road: metres to the houses on its closed side, to where one can walk on its open side,
 * and to the houses over there (0: they stand right at `right`).
 */
export type Section = {
	closed: number;
	right: number;
	far: number;
	beyond: "wall" | "road" | "canal" | "square" | "track";
	/** It lies open on both sides alike: the houses stand `far` off on either. */
	both?: true;
	/** Of a street within a building: metres up to its roof. It is always lit, and no rain or snow comes in. */
	roof?: number;
	/** What the shaders know it by (./light-glsl.ts, `sectionAt`). */
	sort: number;
	/** The houses' mean height in metres, for how much sky is left between them. */
	eaves: number;
};
/** Whether it lies open on `side`, over a road or water, with the houses `far` off. */
export function liesOpen({ far, both }: Section, open: Side, side: Side) {
	return far > 0 && (!!both || side === open);
}
/** Metres from the road's middle to the houses on `side`, where `open` is the open side. */
export function across(section: Section, open: Side, side: Side) {
	if (liesOpen(section, open, side)) return section.far;
	return side === open ? section.right : section.closed;
}

/** The road at `s`. `bend`: how much its heading turns to the right each metre. */
export type RoadPoint<D extends string> = {
	s: number;
	x: number;
	y: number;
	z: number;
	heading: number;
	bend: number;
	grade: number;
	district: D;
	open: Side;
	/** Metres that a bridge has risen there over the banks; the water and the houses keep their level. */
	lift?: number;
};
/** Metres from the middle within which things stand on a bridge's deck, and not on the banks or the water. */
export const DECK = 5;
/** A length of road that bends evenly, or not at all. `begins`: a new district starts with it. */
export type Stretch<D extends string> = {
	from: number;
	to: number;
	bend: number;
	district: D;
	open: Side;
	begins: boolean;
	/**
	 * Which of its district's dressings it has (`Plan.sets`): the same from where the district begins
	 * to where it ends, and never the one it had the last time.
	 */
	set?: number;
	/** The district has one of the town's rare sights this time (`Plan.rare`). */
	rare?: true;
};
/** The side that a way with this `heading` turns to, to go again where it set out for. */
export const homeward = (heading: number): Side => (heading > 0 ? -1 : 1);
/** What a town needs of the road it is built along. It goes on for as far as it is asked for. */
export type Road<D extends string> = {
	seed: number;
	/** What lies across it, by its districts. */
	sections: Readonly<Record<D, Section>>;
	at(s: number): RoadPoint<D>;
	/** Those that touch `from` to `to`, in order. */
	stretches(from: number, to: number): readonly Stretch<D>[];
	/** Metres from (x, z) to the road; more than `within` counts as Infinity. */
	near(x: number, z: number, within: number): number;
	/** What is to be seen from elsewhere than from the road itself, in the world: nothing grows up before it. */
	sights?: readonly Sight[];
	/** Where one stays and looks every way: how much is made round the eye. Else as for one who walks on (./town.ts). */
	kept?: Readonly<Kept>;
	/** Of a way that goes nowhere: its first and its last metre. What lies beyond them nobody sees, so a town closes it there. */
	ends?: readonly [first: number, last: number];
};
/** In metres from the eye along the road: how far a town is kept behind it, made whole, made in outline, and throws shadows. */
export type Kept = {
	behind: number;
	near: number;
	far: number;
	casts: number;
};

/** What lies across `road` at one of its points or along one of its stretches. */
export function sectionOf(
	road: Pick<Road<string>, "sections">,
	{ district }: { district: string },
) {
	return road.sections[district]!;
}
/** How a road goes through a town: which districts, in which order, and how straight and level in each. */
export type Plan<D extends string> = {
	sections: Readonly<Record<D, Section>>;
	/** The districts of another round, in their order. */
	round(random: () => number): D[];
	/** Metres of a straight length. */
	straight(district: D, random: () => number): number;
	/** How much it climbs there by the metre, up or down; 0: it is level. */
	steep(district: D, random: () => number): number;
	/**
	 * Of a district that is one straight and level length, a bridge or a hall: its metres, and how high its middle rises.
	 * `bent`: but for so many metres in its middle, or `before` metres on, in which it turns by so many radians to
	 * either side; `back`: to the side that it has come from; `again`: in the second half of them it turns back as far.
	 * `climbs`: so many metres on it is so many higher than where it begins, in place of `rise`.
	 */
	single?(
		district: D,
		random: () => number,
	):
		| {
				long: number;
				rise: number;
				climbs?: (at: number) => number;
				bent?: {
					over: number;
					by: number;
					before?: number;
					back?: true;
					again?: true;
				};
		  }
		| undefined;
	/** The ways a district can be dressed that is come to from `before`: if there are more, always one that it did not have the last time. */
	sets?(
		district: D,
		before?: Pick<Stretch<D>, "district" | "set">,
	): readonly number[];
	/** The side that a district lies open on, where that goes by the way's heading there; otherwise either. */
	opens?(district: D, heading: number): Side | undefined;
	/** What lies open is always closed by houses at its end: where the same comes twice running, the second is open on the other side. */
	closes?: true;
	/** Metres that a district goes straight on at the least, where that is more than elsewhere: for what needs so much room beside it. */
	least?: Partial<Record<D, number>>;
	/** Something rare: where it can be, the first time at once, and metres from one to the next, at the least and at the most. */
	rare?: {
		every: readonly [number, number];
		in(district: D): boolean;
	};
};

/** The city is made in blocks of this many metres along the road. */
export const BLOCK = 24;
/** The light the walls give is kept for this many metres, and then written over. */
export const LOOP = 512;
/** Metres after which the shaders count `s` from nought again: a whole number of blocks, loops and lamps. */
export const LAP = 9216;
/** What a town puts out near the eye is chosen anew after so many metres. */
export const PUT_EVERY = 6;
/** Metres between street lamps: they stand where `s` is a multiple of it. */
export const LAMPS = 18;
/** Metres from the road's middle to the middles of a station's two tracks. */
export const TRACKS = [5.65, 10.65] as const;
/** How far a wharf, and the pavement over a road, comes out from the houses there. */
export const WHARF = 4.2;
/** Metres of a wharf to each floodlight on the wall behind it, and how high they hang. */
export const FLOODS = 6;
export const FLOOD = 5.7;
/** Metres from the lamp's post to the middle of its light, towards the road's middle. */
export const LAMP_ARM = 1.1;

/**
 * One box or cylinder is 19 numbers, read by the shaders (./box-glsl.ts) as four vec4s and a vec3.
 * It stands on its place, its width along the road and its depth across it:
 * - x and z from the block's origin with y in the world between them, and the road's heading there;
 * - width, height, depth, and what it is (`Kind`; for a shop `Shop`);
 * - r, g, b and a whole number under 1000 that its details are picked by;
 * - its `s` (less whole laps) and `u`, how much it rises per metre of its width, and which `Sign`;
 * - the road's bend that it is bent along (0: straight), a flag of its kind's own, and a turn of its
 *   own on top of the heading (never with a bend).
 */
export const STRIDE = 19;
export const Kind = {
	/** Slabs, posts, small windows (none with the flag `BARE`). */
	wall: 0,
	/** Painted or bare metal: rails, frames, brackets. */
	metal: 1,
	/** A room built out from a wall, seen from afar; near by it is a prop. */
	pod: 2,
	/** Shines by itself while the lamps are on. With the flag `BARE`: the lit inside of a store. */
	lamp: 3,
	/** One of the far towers. */
	tower: 4,
	/** Shutters, crates and doors. */
	crate: 5,
	pipe: 6,
	/** The edge of a road overhead: hazard stripes, and the lights of cars going by over it. */
	parapet: 7,
	/** A striped awning. */
	awning: 8,
	cable: 9,
	/** Clipped plants. */
	leaf: 10,
	/** A lit or painted board (`Sign`). Flag 1: the whole board shines in its colour, not only its marks. */
	sign: 11,
	/** Paper or paint on a wall (`Sign.poster`), or on the ground (`Sign.mark`, less than 5 cm high). */
	paint: 12,
	/** Hung up by its upper edge, thin along the road: it moves in the wind. */
	cloth: 13,
	/** The mouth of a tunnel, that one looks into. Its flag is what lies in it (../megacity/kinds.ts, `Bore`). */
	tunnel: 14,
	/** A pane of a glass roof, seen from below. */
	glass: 15,
} as const;
/** The flag of a wall that no one lives behind: pillars, gates, banks and the ground. */
export const BARE = -1;
/** How the marks on a board are laid out. None of them can be read. */
export const Sign = {
	/** A large advertisement: a picture, a few marks and lines. */
	wide: 0,
	/** The band over a shop. */
	head: 1,
	/** Upright, standing out from the wall, seen from both sides. */
	tall: 2,
	/** Painted numbers on a wall or on the ground, worn. */
	mark: 3,
	/** Paper at eye level, or a scrawl. */
	poster: 4,
	/** Printed cloth hung over the street: it does not shine, and moves in the wind. */
	cloth: 5,
} as const;
/**
 * What a shop is within. Its colour is that of its lamps. Flag 1: no glass, a counter open to the
 * street. From `convenience` on they are the deep stores (./store-glsl.ts), and with flag 2 the board
 * over one; a boutique has its board's stone in one piece with its front.
 */
export const Shop = {
	eatery: 0,
	workshop: 1,
	clinic: 2,
	lodging: 3,
	convenience: 4,
	boutique: 5,
	cafe: 6,
	drugstore: 7,
} as const;
export type ShopKind = (typeof Shop)[keyof typeof Shop];

/** Things modelled by hand (./assets, made by scripts/megacity) and put out by the dozen. */
export const propNames = [
	"cooler",
	"pod",
	"lamp",
	"vending",
	"stall",
	"bin",
	"pipes",
	"cables",
	"stool",
	"table",
	"crate",
	"produce",
	"bollard",
	"cabinet",
	"rail",
	"planter",
	"potted",
	"cargo",
	"door",
	"sconce",
	"meter",
] as const;
export type PropName = (typeof propNames)[number];
/**
 * One of them: its back to the wall and its front to the street, or its foot on the ground. Stools,
 * tables, crates, produce, bollards, rails, planters, pots and cargo stand about their middles, like the lamp.
 */
export type PropPlace = {
	name: string;
	/** From the block's origin, y in the world. */
	at: readonly [x: number, y: number, z: number];
	/** Its front looks to x = sin(turn), z = cos(turn). */
	turn: number;
	/** Times its own width, height and depth. */
	size: readonly [number, number, number];
	/** What its painted faces are painted with. */
	tint: Tint;
	seed: number;
	/** Its `s`, less whole laps, and its `u`. */
	s: number;
	u: number;
};
/** Something built of boxes that stands on the ground: the middle of its foot, from the block's origin, y in the world. */
export type Foot = {
	at: readonly [x: number, y: number, z: number];
	/** As a prop's. */
	turn: number;
	/** How wide, deep and high it is, in metres. */
	size: readonly [number, number, number];
	/** Its `s`, less whole laps. */
	s: number;
	/** Its colour from afar. */
	tint: Tint;
};
/** Where steam comes out: from the block's origin, y in the world; how high it gets, in metres. */
export type Vent = {
	at: readonly [x: number, y: number, z: number];
	height: number;
	seed: number;
};
/** Part of a wall that gives light: `s` as it is, `h` from the road there. */
export type Glow = {
	side: Side;
	from: number;
	to: number;
	low: number;
	high: number;
	colour: Tint;
};
/** Something overhead that keeps rain and snow off the road, between two `s`: 1 all of it. */
export type Cover = { from: number; to: number; share: number };
/** One house's front, for the tests: between which `s`, how far off, and how wide it was built. */
export type Front = {
	side: Side;
	from: number;
	to: number;
	u: number;
	bend: number;
	width: number;
};
export type Tint = readonly [r: number, g: number, b: number];

/** All that stands along one block of the road, as numbers. */
export type Block = {
	index: number;
	/** Far off, only walls, shops, boards and rooms: what shows. */
	coarse: boolean;
	/** The world's x and z that its things are counted from: the road where the block begins. */
	origin: readonly [x: number, z: number];
	/** Boxes and cylinders, `STRIDE` numbers each. */
	boxes: number[];
	rounds: number[];
	signs: number[];
	shops: number[];
	glows: Glow[];
	props: PropPlace[];
	/** What stands free on the ground besides the props: bollards, crates, planters. */
	feet: Foot[];
	vents: Vent[];
	covers: Cover[];
	fronts: Front[];
};

/** Calm colours, as they are to be seen: like every backdrop's, they are not counted in linear light. */
export const inks = {
	amber: [0.74, 0.51, 0.2],
	teal: [0.24, 0.62, 0.7],
	magenta: [0.76, 0.31, 0.66],
	violet: [0.49, 0.29, 0.74],
	red: [0.63, 0.2, 0.22],
	warm: [0.93, 0.72, 0.42],
	cold: [0.66, 0.78, 0.82],
	concrete: [0.37, 0.345, 0.37],
	dark: [0.25, 0.23, 0.255],
	rail: [0.6, 0.44, 0.19],
	rust: [0.42, 0.25, 0.15],
	cream: [0.5, 0.48, 0.45],
	leaf: [0.3, 0.38, 0.27],
} as const satisfies Record<string, Tint>;
/** The colour of each one's lamps: greyed, never a primary. */
export const shopTints: Record<ShopKind, Tint> = {
	[Shop.eatery]: inks.warm,
	[Shop.workshop]: inks.cold,
	[Shop.clinic]: [0.72, 0.79, 0.75],
	[Shop.lodging]: [0.82, 0.6, 0.66],
	[Shop.convenience]: [0.74, 0.8, 0.82],
	[Shop.boutique]: [0.85, 0.79, 0.69],
	[Shop.cafe]: [0.9, 0.68, 0.42],
	[Shop.drugstore]: [0.8, 0.84, 0.76],
};

/** Metres from the road's middle to the edge of the open side, of the streets whose lamps' places are written into the shaders. */
export const openRight = {
	avenue: 3.6,
	quay: 2.9,
	neon: 5.8,
	bridge: 3.1,
} as const;
/** From that edge to the street lamps' posts, and to those with a globe on top. */
export const LAMP_IN = 0.45;
export const GLOBE_IN = 2.3;
/** Metres from the road's middle to the platform's edge. */
export const PLATFORM = 3.2;
