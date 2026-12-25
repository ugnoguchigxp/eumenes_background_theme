/** The kinds of house there are, each as what its walls, its windows, its door and its roof are like. */
import type { DoorKind, Head } from "./openings";
import type { Rgb } from "./pieces";
import type { HouseStuff } from "./stuffs";

export type RoofKind = "eaves" | "gable" | "flat";
export type Style = {
	/** In a few words, for whoever chooses. */
	means: string;
	/** Metres from floor to floor: the ground floor's and the others'. */
	storeys: readonly [number, number];
	/** How many floors such a house has, least and most; and metres that it is wide, and to a window with its wall. */
	floors: readonly [number, number];
	wide: readonly [number, number];
	bay: number;
	wall: { stuff: HouseStuff; tints: readonly Rgb[] };
	/** The ground floor's, if it is of something else; and how high its foot is, of what. */
	ground?: { stuff: HouseStuff; tints: readonly Rgb[] };
	foot?: { stuff: HouseStuff; tint: Rgb; high: number };
	window: {
		wide: number;
		high: number;
		sill: number;
		head: Head;
		deep: number;
		panes: readonly [number, number];
		frames: readonly Rgb[];
		round?: { stuff: HouseStuff; tint: Rgb; wide: number; out: number };
		lintel?: { stuff: HouseStuff; tint: Rgb; high: number; over: number };
		ledge?: { stuff: HouseStuff; tint: Rgb };
		/** One house in so many has shutters, or boxes with flowers. */
		shutters?: { tints: readonly Rgb[]; often: number };
		boxes?: number;
		bars?: { stuff: HouseStuff; tint: Rgb; apart: number };
		paper?: true;
	};
	door: {
		wide: number;
		high: number;
		head: Head;
		kind: DoorKind;
		tints: readonly Rgb[];
		step: number;
	};
	/** How often its ground floor is a shop, and the colours of its boards and awnings. */
	shop?: { often: number; tints: readonly Rgb[]; awnings: readonly Rgb[] };
	roof: {
		kinds: readonly RoofKind[];
		pitch: number;
		over: number;
		stuff: HouseStuff;
		tints: readonly Rgb[];
	};
	/** What it has besides. */
	has?: {
		/** Bands of stone between the floors, and at the top. */
		bands?: Rgb;
		/** Beams in its walls, crossed and upright; its upper floors stand out so many metres each. */
		beams?: Rgb;
		juts?: number;
		/** Beams' ends out of its wall under the roof. */
		ends?: Rgb;
		chimney?: { stuff: HouseStuff; tint: Rgb };
		/** A lower roof over the ground floor. */
		lean?: true;
		quoins?: Rgb;
		lamp?: true;
		/** Balconies of iron before upper windows. */
		balconies?: true;
	};
};

// (All of them with grey in them: nothing here is a colour out of the tube.)
const stone: Rgb = [0.63, 0.59, 0.51];
const pale: Rgb = [0.68, 0.655, 0.6];
const brown: Rgb = [0.33, 0.265, 0.21];
export const styles = {
	stone: {
		means: "an old town of cut stone, arches and tiled roofs",
		storeys: [3.5, 3],
		floors: [2, 4],
		wide: [6, 9.5],
		bay: 2.2,
		wall: {
			stuff: "ashlar",
			tints: [stone, [0.6, 0.565, 0.5], [0.66, 0.6, 0.5], [0.565, 0.55, 0.515]],
		},
		foot: { stuff: "ashlar", tint: [0.5, 0.48, 0.44], high: 0.7 },
		window: {
			wide: 0.98,
			high: 1.62,
			sill: 0.8,
			head: "bent",
			deep: 0.24,
			panes: [2, 3],
			frames: [
				[0.72, 0.7, 0.64],
				[0.36, 0.38, 0.36],
				[0.42, 0.34, 0.27],
			],
			round: { stuff: "plaster", tint: pale, wide: 0.16, out: 0.045 },
			ledge: { stuff: "plaster", tint: pale },
			shutters: {
				tints: [
					[0.38, 0.45, 0.42],
					[0.4, 0.46, 0.5],
					[0.45, 0.38, 0.31],
					[0.5, 0.49, 0.43],
				],
				often: 0.55,
			},
			boxes: 0.3,
		},
		door: {
			wide: 1.25,
			high: 2.5,
			head: "arch",
			kind: "planks",
			tints: [
				[0.36, 0.29, 0.23],
				[0.3, 0.37, 0.35],
				[0.36, 0.4, 0.44],
			],
			step: 0.17,
		},
		shop: {
			often: 0.3,
			tints: [
				[0.31, 0.39, 0.36],
				[0.42, 0.31, 0.28],
				[0.32, 0.36, 0.43],
			],
			awnings: [
				[0.6, 0.45, 0.39],
				[0.46, 0.53, 0.47],
				[0.62, 0.57, 0.46],
			],
		},
		roof: {
			kinds: ["eaves", "eaves", "gable"],
			pitch: 0.52,
			over: 0.35,
			stuff: "clay",
			tints: [
				[0.56, 0.4, 0.33],
				[0.52, 0.39, 0.33],
				[0.58, 0.44, 0.36],
			],
		},
		has: {
			bands: pale,
			chimney: { stuff: "ashlar", tint: stone },
			lamp: true,
			balconies: true,
		},
	},
	timber: {
		means:
			"houses of timber and plaster with steep roofs, as in an old town of central Europe",
		storeys: [3, 2.7],
		floors: [2, 3],
		wide: [5.5, 8],
		bay: 1.75,
		wall: {
			stuff: "plaster",
			tints: [
				[0.79, 0.75, 0.66],
				[0.75, 0.7, 0.62],
				[0.72, 0.64, 0.53],
				[0.68, 0.7, 0.64],
				[0.74, 0.62, 0.55],
			],
		},
		ground: {
			stuff: "rubble",
			tints: [
				[0.56, 0.53, 0.48],
				[0.6, 0.56, 0.49],
			],
		},
		window: {
			wide: 0.86,
			high: 1.2,
			sill: 0.85,
			head: "flat",
			deep: 0.1,
			panes: [2, 3],
			frames: [
				[0.76, 0.74, 0.68],
				[0.36, 0.3, 0.24],
			],
			round: { stuff: "timber", tint: brown, wide: 0.09, out: 0.04 },
			shutters: {
				tints: [
					[0.35, 0.42, 0.36],
					[0.44, 0.32, 0.28],
					[0.36, 0.41, 0.46],
				],
				often: 0.5,
			},
			boxes: 0.6,
		},
		door: {
			wide: 1.1,
			high: 2.2,
			head: "bent",
			kind: "planks",
			tints: [
				[0.34, 0.27, 0.21],
				[0.31, 0.38, 0.33],
				[0.42, 0.3, 0.26],
			],
			step: 0.17,
		},
		shop: {
			often: 0.35,
			tints: [
				[0.33, 0.27, 0.22],
				[0.31, 0.38, 0.34],
			],
			awnings: [
				[0.58, 0.44, 0.38],
				[0.64, 0.58, 0.46],
			],
		},
		roof: {
			kinds: ["gable", "gable", "eaves"],
			pitch: 1.08,
			over: 0.4,
			stuff: "flat-tile",
			tints: [
				[0.5, 0.36, 0.3],
				[0.46, 0.35, 0.3],
				[0.42, 0.37, 0.34],
			],
		},
		has: {
			beams: brown,
			juts: 0.22,
			chimney: { stuff: "brick", tint: [0.52, 0.38, 0.33] },
		},
	},
	log: {
		means:
			"low houses of logs under steep roofs of boards, as in the woods or the mountains",
		storeys: [2.7, 2.4],
		floors: [1, 2],
		wide: [6.5, 9],
		bay: 2.3,
		wall: {
			stuff: "siding",
			tints: [
				[0.44, 0.35, 0.27],
				[0.4, 0.34, 0.28],
				[0.48, 0.4, 0.31],
			],
		},
		foot: { stuff: "rubble", tint: [0.52, 0.51, 0.48], high: 0.45 },
		window: {
			wide: 0.95,
			high: 1,
			sill: 1,
			head: "flat",
			deep: 0.12,
			panes: [2, 2],
			frames: [
				[0.72, 0.68, 0.58],
				[0.5, 0.33, 0.28],
			],
			round: { stuff: "paint", tint: [0.62, 0.57, 0.47], wide: 0.1, out: 0.03 },
			shutters: {
				tints: [
					[0.47, 0.33, 0.29],
					[0.36, 0.42, 0.37],
				],
				often: 0.5,
			},
			boxes: 0.4,
		},
		door: {
			wide: 1.05,
			high: 2.05,
			head: "flat",
			kind: "planks",
			tints: [
				[0.38, 0.3, 0.23],
				[0.47, 0.33, 0.28],
			],
			step: 0.34,
		},
		roof: {
			kinds: ["gable", "eaves"],
			pitch: 0.95,
			over: 0.7,
			stuff: "planks",
			tints: [
				[0.42, 0.38, 0.33],
				[0.38, 0.35, 0.32],
			],
		},
		has: {
			ends: [0.42, 0.34, 0.27],
			chimney: { stuff: "rubble", tint: [0.55, 0.53, 0.49] },
		},
	},
	adobe: {
		means:
			"low houses of earth with flat roofs and beams' ends out of their walls, as in a dry land",
		storeys: [3.1, 2.7],
		floors: [1, 2],
		wide: [5.5, 9],
		bay: 2.6,
		wall: {
			stuff: "earth",
			tints: [
				[0.64, 0.56, 0.47],
				[0.68, 0.6, 0.5],
				[0.6, 0.52, 0.45],
				[0.71, 0.65, 0.57],
			],
		},
		window: {
			wide: 0.72,
			high: 0.92,
			sill: 1.15,
			head: "flat",
			deep: 0.38,
			panes: [2, 2],
			frames: [
				[0.4, 0.47, 0.49],
				[0.42, 0.34, 0.26],
				[0.46, 0.53, 0.5],
			],
			lintel: {
				stuff: "timber",
				tint: [0.42, 0.34, 0.26],
				high: 0.15,
				over: 0.2,
			},
			bars: { stuff: "timber", tint: [0.4, 0.33, 0.26], apart: 0.16 },
		},
		door: {
			wide: 1.05,
			high: 2.05,
			head: "flat",
			kind: "planks",
			tints: [
				[0.4, 0.49, 0.52],
				[0.4, 0.32, 0.25],
				[0.47, 0.54, 0.5],
			],
			step: 0,
		},
		roof: {
			kinds: ["flat"],
			pitch: 0,
			over: 0,
			stuff: "earth",
			tints: [[0.66, 0.55, 0.43]],
		},
		has: { ends: [0.43, 0.35, 0.27] },
	},
	machiya: {
		means:
			"townhouses of old Japan: lattices of dark wood below, plaster above, smoked tiles",
		storeys: [2.75, 2.35],
		floors: [2, 2],
		wide: [5.4, 8.1],
		bay: 1.8,
		wall: {
			stuff: "plaster",
			tints: [
				[0.75, 0.73, 0.67],
				[0.66, 0.6, 0.49],
				[0.7, 0.66, 0.57],
			],
		},
		ground: {
			stuff: "planks",
			tints: [
				[0.33, 0.27, 0.22],
				[0.29, 0.25, 0.21],
			],
		},
		foot: { stuff: "ashlar", tint: [0.53, 0.52, 0.49], high: 0.22 },
		window: {
			wide: 1.45,
			high: 0.95,
			sill: 0.7,
			head: "flat",
			deep: 0.12,
			panes: [2, 1],
			frames: [[0.32, 0.26, 0.21]],
			bars: { stuff: "timber", tint: [0.3, 0.25, 0.2], apart: 0.095 },
			paper: true,
		},
		door: {
			wide: 1.7,
			high: 2,
			head: "flat",
			kind: "lattice",
			tints: [[0.31, 0.26, 0.21]],
			step: 0,
		},
		roof: {
			kinds: ["eaves"],
			pitch: 0.46,
			over: 0.85,
			stuff: "smoked-tile",
			tints: [
				[0.34, 0.35, 0.36],
				[0.31, 0.33, 0.35],
			],
		},
		has: { beams: [0.32, 0.26, 0.21], lean: true },
	},
	brick: {
		means: "a row of tall brick houses with steps up to their doors",
		storeys: [3.4, 3.1],
		floors: [3, 4],
		wide: [5.4, 7.2],
		bay: 1.8,
		wall: {
			stuff: "brick",
			tints: [
				[0.52, 0.37, 0.32],
				[0.48, 0.36, 0.31],
				[0.56, 0.43, 0.37],
				[0.45, 0.38, 0.34],
			],
		},
		foot: { stuff: "ashlar", tint: [0.55, 0.51, 0.45], high: 0.75 },
		window: {
			wide: 0.95,
			high: 1.75,
			sill: 0.75,
			head: "flat",
			deep: 0.14,
			panes: [1, 2],
			frames: [
				[0.7, 0.68, 0.62],
				[0.27, 0.28, 0.28],
			],
			lintel: {
				stuff: "plaster",
				tint: [0.63, 0.59, 0.52],
				high: 0.22,
				over: 0.12,
			},
			ledge: { stuff: "plaster", tint: [0.63, 0.59, 0.52] },
		},
		door: {
			wide: 1.1,
			high: 2.45,
			head: "flat",
			kind: "panels",
			tints: [
				[0.28, 0.34, 0.31],
				[0.4, 0.27, 0.25],
				[0.26, 0.29, 0.35],
				[0.3, 0.25, 0.21],
			],
			step: 0.68,
		},
		shop: {
			often: 0.25,
			tints: [
				[0.25, 0.32, 0.3],
				[0.36, 0.27, 0.24],
			],
			awnings: [
				[0.42, 0.5, 0.45],
				[0.57, 0.42, 0.37],
			],
		},
		roof: {
			kinds: ["flat"],
			pitch: 0,
			over: 0.3,
			stuff: "concrete",
			tints: [[0.42, 0.42, 0.41]],
		},
		has: { bands: [0.6, 0.56, 0.49], lamp: true },
	},
	siding: {
		means:
			"houses of painted boards with gables, as in a quiet suburb or a fishing town",
		storeys: [2.9, 2.7],
		floors: [1, 2],
		wide: [7, 9.5],
		bay: 2.4,
		wall: {
			stuff: "siding",
			tints: [
				[0.76, 0.74, 0.68],
				[0.62, 0.67, 0.67],
				[0.69, 0.66, 0.55],
				[0.6, 0.65, 0.58],
				[0.67, 0.55, 0.5],
			],
		},
		foot: { stuff: "brick", tint: [0.5, 0.42, 0.38], high: 0.5 },
		window: {
			wide: 1.05,
			high: 1.4,
			sill: 0.85,
			head: "flat",
			deep: 0.06,
			panes: [2, 2],
			frames: [[0.78, 0.77, 0.73]],
			round: {
				stuff: "paint",
				tint: [0.77, 0.76, 0.72],
				wide: 0.11,
				out: 0.03,
			},
			shutters: {
				tints: [
					[0.33, 0.39, 0.42],
					[0.36, 0.42, 0.37],
					[0.45, 0.35, 0.32],
				],
				often: 0.5,
			},
		},
		door: {
			wide: 1.05,
			high: 2.1,
			head: "flat",
			kind: "panels",
			tints: [
				[0.47, 0.33, 0.3],
				[0.33, 0.42, 0.44],
				[0.4, 0.44, 0.35],
			],
			step: 0.51,
		},
		roof: {
			kinds: ["gable", "eaves"],
			pitch: 0.72,
			over: 0.45,
			stuff: "slate",
			tints: [
				[0.37, 0.38, 0.39],
				[0.41, 0.36, 0.33],
			],
		},
		has: { chimney: { stuff: "brick", tint: [0.51, 0.39, 0.34] } },
	},
	shops: {
		means:
			"the plain two- and three-storey shops of a town of today, with awnings and boards",
		storeys: [3.5, 3],
		floors: [2, 3],
		wide: [5.5, 8.5],
		bay: 2,
		wall: {
			stuff: "plaster",
			tints: [
				[0.72, 0.7, 0.65],
				[0.62, 0.62, 0.6],
				[0.69, 0.62, 0.54],
				[0.57, 0.6, 0.61],
				[0.66, 0.63, 0.55],
			],
		},
		window: {
			wide: 1.45,
			high: 1.35,
			sill: 0.95,
			head: "flat",
			deep: 0.1,
			panes: [2, 1],
			frames: [
				[0.36, 0.37, 0.38],
				[0.66, 0.66, 0.64],
			],
		},
		door: {
			wide: 1,
			high: 2.2,
			head: "flat",
			kind: "glazed",
			tints: [[0.34, 0.35, 0.36]],
			step: 0,
		},
		shop: {
			often: 1,
			tints: [
				[0.34, 0.42, 0.41],
				[0.5, 0.36, 0.32],
				[0.36, 0.38, 0.45],
				[0.52, 0.46, 0.36],
				[0.42, 0.44, 0.38],
			],
			awnings: [
				[0.6, 0.44, 0.38],
				[0.45, 0.54, 0.5],
				[0.63, 0.57, 0.43],
				[0.46, 0.51, 0.58],
			],
		},
		roof: {
			kinds: ["flat"],
			pitch: 0,
			over: 0.12,
			stuff: "concrete",
			tints: [[0.5, 0.5, 0.49]],
		},
		has: {},
	},
	offices: {
		means: "towers of glass and concrete, as in the middle of a large city",
		storeys: [4.4, 3.5],
		floors: [3, 14],
		wide: [13, 20],
		bay: 2.1,
		wall: {
			stuff: "concrete",
			tints: [
				[0.6, 0.6, 0.59],
				[0.52, 0.54, 0.55],
				[0.66, 0.64, 0.59],
				[0.46, 0.45, 0.44],
			],
		},
		window: {
			wide: 1.7,
			high: 2.5,
			sill: 0.6,
			head: "flat",
			deep: 0.22,
			panes: [1, 1],
			frames: [[0.3, 0.32, 0.33]],
		},
		door: {
			wide: 2.2,
			high: 2.7,
			head: "flat",
			kind: "glazed",
			tints: [[0.32, 0.33, 0.34]],
			step: 0,
		},
		roof: {
			kinds: ["flat"],
			pitch: 0,
			over: 0,
			stuff: "concrete",
			tints: [[0.5, 0.5, 0.49]],
		},
		has: {},
	},
} as const satisfies Record<string, Style>;
export type StyleName = keyof typeof styles;
