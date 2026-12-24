/** What the city's buildings of 1974 to 2016 are clad in, and how their fronts are cut up. */

/** What is lived in, worked in or slept in. */
export const uses = ["home", "office", "hotel"] as const;
export type Use = (typeof uses)[number];

/** How a building fills what it may (./law.ts). */
export const forms = ["low", "steps", "wall", "tower", "plaza"] as const;
export type Form = (typeof forms)[number];

/** Materials, by the number in `look`. */
export const stuffs = [
	"smoked",
	"grey",
	"blue",
	"pale",
	"shop",
	"bronze",
	"aluminium",
	"granite",
	"brick",
	"concrete",
	"limestone",
	"slab",
	"steel",
	"roof",
	"timber",
	"paving",
] as const;
export type Stuff = (typeof stuffs)[number];

export type Skin = {
	/** The first and the last year it was built in, and how often it was taken for each use. */
	years: readonly [number, number];
	often: Readonly<Record<Use, number>>;
	/** Metres from one upright to the next, the least and the most. */
	bay: readonly [number, number];
	/** The uprights: how wide, and how far they stand out of the glass. */
	pier: readonly [wide: number, out: number];
	/** What runs across at each floor: how far below the floor and above it, and how far out it stands. */
	band: readonly [below: number, above: number, out: number];
	wall: Stuff;
	glass: Stuff;
	/** The wall right at a neighbour's, where there are no windows. */
	blind: Stuff;
};

export const skins = {
	/** Dark glass behind uprights of bronze, floor upon floor the same. */
	bronze: {
		years: [1974, 1989],
		often: { office: 4, home: 1, hotel: 1 },
		bay: [1.45, 1.6],
		pier: [0.13, 0.2],
		band: [0.45, 0.45, 0.06],
		wall: "bronze",
		glass: "smoked",
		blind: "concrete",
	},
	/** Windows in long ribbons between pale bands. */
	bands: {
		years: [1974, 1992],
		often: { office: 3, home: 1, hotel: 2 },
		bay: [1.4, 1.7],
		pier: [0.07, 0.1],
		band: [0.6, 0.85, 0.22],
		wall: "concrete",
		glass: "grey",
		blind: "concrete",
	},
	/** Square windows in polished stone. */
	granite: {
		years: [1981, 2005],
		often: { office: 4, home: 1, hotel: 3 },
		bay: [1.9, 2.4],
		pier: [0.8, 0.3],
		band: [0.55, 0.75, 0.24],
		wall: "granite",
		glass: "grey",
		blind: "granite",
	},
	/** Homes of brick, the windows in twos. */
	brick: {
		years: [1974, 2016],
		often: { office: 0, home: 6, hotel: 3 },
		bay: [2.5, 3.1],
		pier: [1, 0.24],
		band: [0.45, 0.8, 0.2],
		wall: "brick",
		glass: "grey",
		blind: "brick",
	},
	/** A thin skin of bluish glass. */
	curtain: {
		years: [1995, 2016],
		often: { office: 6, home: 2, hotel: 3 },
		bay: [1.45, 1.6],
		pier: [0.06, 0.13],
		band: [0.2, 0.1, 0.07],
		wall: "aluminium",
		glass: "blue",
		blind: "concrete",
	},
	/** Clear from floor to ceiling, the edges of the floors to be seen. */
	clear: {
		years: [2002, 2016],
		often: { office: 1, home: 5, hotel: 3 },
		bay: [1.7, 2.3],
		pier: [0.07, 0.07],
		band: [0.32, 0.04, 0.16],
		wall: "slab",
		glass: "pale",
		blind: "concrete",
	},
	/** A deep and even grid of pale stone or concrete. */
	grid: {
		years: [2005, 2016],
		often: { office: 1, home: 3, hotel: 2 },
		bay: [2.9, 3.6],
		pier: [0.85, 0.5],
		band: [0.42, 0.38, 0.45],
		wall: "limestone",
		glass: "blue",
		blind: "limestone",
	},
} as const satisfies Record<string, Skin>;
export type SkinName = keyof typeof skins;
export const skinNames = Object.keys(skins) as SkinName[];
