/** One size of swell. */
export type Swell = {
	/** Metres from crest to crest, about, and from hollow to the highest crests. */
	length: number;
	high: number;
	/** How much lower the lowest parts are than the highest, 0 to 1. */
	uneven: number;
	/** How far, in lengths, the low parts run ahead. */
	horns: number;
	/** How far, in lengths, the crests wander up and down the wind. */
	wander: number;
};

/** What the wind lays dunes by. */
export type DuneKind = {
	/** Metres a side of the square, and cells a side. */
	metres: number;
	cells: number;
	/** The swells that lie over one another. */
	swells: readonly Swell[];
	/** How far a crest leans downwind, in lengths. */
	lean: number;
};

const great = { metres: 8192, cells: 1024, lean: 0.3 } as const;

export const duneKinds = {
	/** Long, high waves, their crests swinging to and fro. */
	waves: {
		...great,
		swells: [
			{
				length: 1250,
				high: 150,
				uneven: 0.75,
				horns: 0.75,
				wander: 1.3,
			},
		],
	},
	/** Broad backs, the highest there are, with waves of their own on them. */
	backs: {
		...great,
		swells: [
			{
				length: 1800,
				high: 125,
				uneven: 0.7,
				horns: 0.55,
				wander: 1.1,
			},
			{
				length: 640,
				high: 34,
				uneven: 0.9,
				horns: 0.6,
				wander: 1.4,
			},
		],
	},
	/** Shorter waves broken up into crescents. */
	crescents: {
		...great,
		swells: [
			{
				length: 900,
				high: 105,
				uneven: 0.85,
				horns: 1,
				wander: 1.1,
			},
		],
	},
	/** Low ones, such as lie over the great ones and between them. */
	low: {
		metres: 2048,
		cells: 512,
		lean: 0.3,
		swells: [
			{
				length: 230,
				high: 28,
				uneven: 0.85,
				horns: 0.9,
				wander: 1.3,
			},
		],
	},
} as const satisfies Record<string, DuneKind>;
