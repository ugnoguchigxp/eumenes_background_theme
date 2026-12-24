/** What a rock is broken and worn like. Lengths are for a rock 2 across. */
export type RockForm = {
	/** Corners and edges broken off a block, and the least and most of a corner that goes. */
	chips: number;
	bite: readonly [number, number];
	/** How far a block's sides lean from square: rock parts along three directions nearly so. */
	lean: number;
	/** Height and depth for a width of 1, the least and the most. */
	high: readonly [number, number];
	deep: readonly [number, number];
	/** How wide the edges of a single rock are worn away; 0 leaves them sharp, for a third of the corners. */
	worn: number;
	/** Layers, the harder standing out: how many, how far a softer one has gone back, and their dip. */
	beds: {
		count: readonly [number, number];
		step: number;
		dip: number;
	} | null;
};

export const rockForms = {
	/** Pale and speckled, split into blocks and worn round. */
	granite: {
		chips: 7,
		bite: [0.14, 0.44],
		lean: 0.5,
		high: [0.55, 0.85],
		deep: [0.7, 0.95],
		worn: 0.2,
		beds: null,
	},
	/** Dark and close-grained, with clean sharp breaks. */
	basalt: {
		chips: 4,
		bite: [0.12, 0.36],
		lean: 0.32,
		high: [0.6, 1.05],
		deep: [0.65, 0.95],
		worn: 0,
		beds: null,
	},
	/** Laid down in beds, the softer ones eaten back. */
	sandstone: {
		chips: 3,
		bite: [0.1, 0.32],
		lean: 0.22,
		high: [0.4, 0.62],
		deep: [0.65, 0.95],
		worn: 0,
		beds: { count: [4, 6], step: 0.13, dip: 0.12 },
	},
	/** Pale, rounded and eaten into by water. */
	limestone: {
		chips: 9,
		bite: [0.14, 0.4],
		lean: 0.6,
		high: [0.45, 0.8],
		deep: [0.7, 0.95],
		worn: 0.22,
		beds: null,
	},
	/** Granite that has lain about for ages: low and round, no two sides of it square to each other. */
	fieldstone: {
		chips: 12,
		bite: [0.24, 0.5],
		lean: 0.8,
		high: [0.36, 0.6],
		deep: [0.66, 0.95],
		worn: 0.34,
		beds: null,
	},
} as const satisfies Record<string, RockForm>;
