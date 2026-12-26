/**
 * The kinds of floor: what each is of, how large it usually is, and what its face is like. Nothing but this table knows of a
 * carpet or of snow; whoever makes one (./flooring.ts) or draws one goes by the numbers in it.
 */
import type {
	LandName,
	Pattern,
	Pile,
	Soft,
	Surface,
} from "../../algorithms/floors";
import type { StuffName } from "../../parts/household/kinds";

export const outlines = ["square", "rounded", "round", "oval"] as const;
export const edges = ["cut", "seam", "fringe", "cloth"] as const;
/** What a floor's face is like, whatever its size and whatever has come onto it. */
export type FloorFace = Omit<
	Surface,
	"size" | "corner" | "oval" | "plan" | "heights" | "wet" | "worn"
>;
export type Kind = {
	/** Up to eight, by the places that ../../algorithms/floors/surface.ts gives them. */
	tones: readonly StuffName[];
	size: readonly [wide: number, long: number];
	outline?: (typeof outlines)[number];
	/** Metres that a rounded corner is round. */
	corner?: number;
	edge?: (typeof edges)[number];
	/** Metres that it is thick, under its pile if it has one. */
	thick: number;
	/** It can be rolled up and folded. */
	bends?: true;
	pattern?: Pattern;
	/** The ground that it is, or that it is laid on: which, and how much of its height there is. */
	land?: { as: LandName; much: number };
	/** Feet go into it, for so many metres. */
	soft?: { as: Soft; deep: number };
	face: FloorFace;
};

const wools = [
	"wool-plum",
	"wool-ink",
	"wool-wine",
	"wool-cream",
	"wool-blue",
	"wool-gold",
	"wool-green",
	"wool-rose",
] as const;
const pile = (own: Partial<Pile> & Pick<Pile, "high" | "pitch">): Pile => ({
	thick: 0.62,
	loops: 0,
	splays: 0.35,
	leans: own.high * 0.32,
	wild: 0.35,
	over: 0.5,
	lots: 0.15,
	...own,
});
const wool = { rough: 0.95, sheen: 0.8, pores: 1 } as const;
const wood = {
	grain: { long: 0.09, wide: 0.0045, shows: 0.2, high: 0.0001 },
	rough: 0.42,
	pores: 0.5,
} as const;
const boards = (joint: number, varies: number) =>
	({ joint, deep: 0.0015, bevel: 0.0015, tilts: 0.0012, varies }) as const;
const stones = [
	"river-stone",
	"basalt",
	"limestone",
	"river-stone",
	"basalt",
	"river-stone",
	"limestone",
] as const;

const table = {
	"red-carpet": {
		tones: ["carpet-red", "wool-gold"],
		size: [1.2, 4],
		thick: 0.004,
		bends: true,
		pattern: "line",
		face: {
			...wool,
			pile: pile({ high: 0.007, pitch: 0.0026, leans: 0.0022 }),
		},
	},
	persian: {
		tones: wools,
		size: [2, 3],
		edge: "fringe",
		thick: 0.003,
		bends: true,
		pattern: "medallion",
		face: {
			...wool,
			pile: pile({ high: 0.009, pitch: 0.004, over: 0.6, lots: 0.55 }),
		},
	},
	shag: {
		tones: ["fleece"],
		size: [1.5, 2.1],
		outline: "rounded",
		corner: 0.06,
		thick: 0.003,
		bends: true,
		face: {
			...wool,
			sheen: 0.5,
			pile: pile({
				high: 0.045,
				pitch: 0.0075,
				splays: 0.7,
				leans: 0.018,
				wild: 0.9,
				over: 0.13,
				lots: 0.1,
			}),
		},
	},
	sheepskin: {
		tones: ["wool-cream"],
		size: [0.72, 1.05],
		outline: "oval",
		thick: 0.004,
		bends: true,
		face: {
			...wool,
			sheen: 0.6,
			pile: pile({
				high: 0.05,
				pitch: 0.011,
				thick: 0.7,
				loops: 0.35,
				splays: 1.1,
				leans: 0.016,
				wild: 1.3,
				over: 0.06,
				lots: 0.05,
			}),
		},
	},
	"carpet-tiles": {
		tones: ["wool-grey"],
		size: [2, 2],
		thick: 0.005,
		face: {
			...wool,
			sheen: 0.35,
			pile: pile({
				high: 0.005,
				pitch: 0.0052,
				thick: 0.7,
				loops: 1,
				leans: 0.0009,
				over: 0.3,
				tiles: 0.5,
				lots: 0.35,
			}),
		},
	},
	turf: {
		tones: ["turf"],
		size: [2, 3],
		thick: 0.004,
		bends: true,
		face: {
			rough: 0.8,
			sheen: 0.35,
			pores: 0.3,
			pile: pile({
				high: 0.03,
				pitch: 0.0062,
				thick: 0.3,
				splays: 1.3,
				leans: 0.005,
				wild: 0.9,
				over: 0.3,
				lots: 0.4,
			}),
		},
	},
	kilim: {
		tones: wools,
		size: [1.4, 2.1],
		edge: "fringe",
		thick: 0.004,
		bends: true,
		pattern: "kilim",
		face: {
			...wool,
			sheen: 0.3,
			stamp: { as: "weave", pitch: 0.005, high: 0.0011, shows: 0.22 },
			mottle: { wide: 0.05, shows: 0.1, high: 0 },
		},
	},
	"yoga-mat": {
		tones: ["mat-blue", "mat-pale"],
		size: [0.61, 1.83],
		outline: "rounded",
		corner: 0.02,
		thick: 0.005,
		bends: true,
		pattern: "line",
		face: {
			rough: 0.7,
			sheen: 0.12,
			pores: 0.1,
			stamp: { as: "dots", pitch: 0.0075, high: 0.0007, shows: 0.07 },
		},
	},
	"rush-mat": {
		tones: ["rush", "hem-cloth"],
		size: [0.9, 1.8],
		edge: "cloth",
		thick: 0.003,
		bends: true,
		face: {
			rough: 0.8,
			sheen: 0.15,
			pores: 0.7,
			stamp: { as: "weave", pitch: 0.0062, high: 0.0011, shows: 0.16 },
			mottle: { wide: 0.2, shows: 0.07, high: 0 },
		},
	},
	doormat: {
		tones: ["coir", "bristle-dark"],
		size: [0.75, 0.45],
		edge: "seam",
		thick: 0.004,
		bends: true,
		face: {
			rough: 0.95,
			sheen: 0.2,
			pores: 0.8,
			pile: pile({
				high: 0.014,
				pitch: 0.0036,
				thick: 0.42,
				splays: 1.1,
				leans: 0.002,
				wild: 1,
				over: 0.05,
				lots: 0.2,
			}),
		},
	},
	"foam-mat": {
		tones: ["mat-pale", "mat-blue"],
		size: [1.8, 1.8],
		thick: 0.012,
		face: {
			rough: 0.75,
			pores: 0.1,
			laid: {
				by: "rows",
				unit: [0.6, 0.6],
				joint: 0.0012,
				deep: 0.003,
				bevel: 0.002,
				varies: 0.02,
				colours: "turns",
			},
			stamp: { as: "waves", pitch: 0.012, high: 0.0006, shows: 0.05 },
		},
	},
	tatami: {
		tones: tonesOf("rush", {
			6: "hem-cloth",
			7: "bristle-dark",
		}),
		size: [2.73, 2.73],
		thick: 0.03,
		face: {
			rough: 0.78,
			sheen: 0.15,
			pores: 0.7,
			laid: {
				by: "mats",
				unit: [0.91, 0.91],
				joint: 0.0016,
				deep: 0.002,
				bevel: 0.004,
				tilts: 0.001,
				varies: 0.04,
				hem: 0.028,
			},
			grain: { long: 0.004, wide: 0.2, shows: 0.05, high: 0 },
			stamp: { as: "ribs", pitch: 0.0062, high: 0.0011, shows: 0.12 },
		},
	},
	planks: {
		tones: tonesOf("cedar", { 7: "bark" }),
		size: [2.4, 2.4],
		thick: 0.018,
		face: {
			...wood,
			laid: {
				by: "rows",
				unit: [1.3, 0.128],
				slides: 1,
				...boards(0.0012, 0.14),
			},
		},
	},
	herringbone: {
		tones: tonesOf("cedar", { 7: "bark" }),
		size: [2.4, 2.4],
		thick: 0.018,
		face: {
			...wood,
			laid: {
				by: "herringbone",
				unit: [0.09, 0.09],
				turned: Math.PI / 4,
				...boards(0.0009, 0.16),
			},
		},
	},
	parquet: {
		tones: tonesOf("cedar", { 7: "bark" }),
		size: [2.4, 2.4],
		thick: 0.018,
		face: {
			...wood,
			laid: { by: "basket", unit: [0.1, 0.1], ...boards(0.001, 0.16) },
		},
	},
	hexagons: {
		tones: [
			"porcelain",
			"zinc",
			"porcelain",
			"tile",
			"porcelain",
			"zinc",
			"porcelain",
			"grout",
		],
		size: [2.4, 2.4],
		thick: 0.012,
		face: {
			rough: 0.16,
			pores: 0.1,
			laid: {
				by: "points",
				unit: [0.12, 0.10392],
				joint: 0.004,
				deep: 0.0022,
				bevel: 0.003,
				tilts: 0.008,
				varies: 0.04,
				colours: "any",
			},
			mottle: { wide: 0.05, shows: 0.03, high: 0.0002 },
		},
	},
	tiles: {
		tones: tonesOf("stoneware", { 1: "terracotta", 7: "grout" }),
		size: [2.4, 2.4],
		thick: 0.012,
		face: {
			rough: 0.3,
			pores: 0.25,
			laid: {
				by: "rows",
				unit: [0.3, 0.3],
				joint: 0.004,
				deep: 0.002,
				bevel: 0.003,
				tilts: 0.004,
				varies: 0.05,
			},
			mottle: { wide: 0.12, shows: 0.06, high: 0.0002 },
		},
	},
	marble: {
		tones: tonesOf("marble", { 1: "black-marble", 7: "grout" }),
		size: [2.4, 2.4],
		thick: 0.02,
		pattern: "checks",
		face: {
			rough: 0.1,
			pores: 0.1,
			laid: {
				by: "rows",
				unit: [0.4, 0.4],
				turned: Math.PI / 4,
				joint: 0.0012,
				deep: 0.0008,
				bevel: 0.001,
				tilts: 0.0012,
				varies: 0.05,
			},
			mottle: { wide: 0.3, shows: 0.16, high: 0 },
		},
	},
	terrazzo: {
		tones: [
			"marble",
			"river-stone",
			"basalt",
			"limestone",
			"clay-red",
			"granite",
			"stoneware",
			"limestone",
		],
		size: [2.4, 2.4],
		thick: 0.02,
		face: {
			rough: 0.18,
			pores: 0.15,
			laid: {
				by: "points",
				unit: [0.03, 0.03],
				loose: 1,
				rounded: 0.35,
				joint: 0.006,
				deep: 0,
				bevel: 0.001,
				varies: 0.06,
				colours: "any",
			},
		},
	},
	"mixed-stone": {
		tones: tonesOf("limestone", { 7: "mortar" }),
		size: [2.4, 2.4],
		thick: 0.04,
		land: { as: "laid", much: 0.25 },
		face: {
			rough: 0.85,
			pores: 0.7,
			laid: {
				by: "mixed",
				unit: [0.2, 0.2],
				joint: 0.008,
				deep: 0.006,
				bevel: 0.01,
				tilts: 0.012,
				varies: 0.13,
			},
			mottle: { wide: 0.09, shows: 0.14, high: 0.002 },
		},
	},
	flagstones: {
		tones: tonesOf("granite", { 7: "moss" }),
		size: [2.4, 2.4],
		thick: 0.04,
		land: { as: "laid", much: 0.5 },
		face: {
			rough: 0.88,
			pores: 0.6,
			laid: {
				by: "points",
				unit: [0.46, 0.4],
				loose: 0.8,
				joint: 0.024,
				deep: 0.012,
				bevel: 0.018,
				tilts: 0.012,
				varies: 0.16,
			},
			mottle: { wide: 0.1, shows: 0.16, high: 0.003 },
		},
	},
	cobbles: {
		tones: [...stones, "mortar"],
		size: [2.4, 2.4],
		thick: 0.06,
		land: { as: "laid", much: 1 },
		face: {
			rough: 0.8,
			pores: 0.6,
			laid: {
				by: "points",
				unit: [0.115, 0.1],
				loose: 0.3,
				rounded: 0.55,
				joint: 0.01,
				deep: 0.012,
				bevel: 0.022,
				tilts: 0.02,
				varies: 0.12,
				colours: "any",
			},
			mottle: { wide: 0.03, shows: 0.1, high: 0.001 },
		},
	},
	pebbles: {
		tones: [...stones.slice(0, 5), "marble", "river-stone", "mortar"],
		size: [2, 2],
		thick: 0.04,
		land: { as: "laid", much: 0.6 },
		face: {
			rough: 0.6,
			pores: 0.4,
			laid: {
				by: "points",
				unit: [0.044, 0.038],
				loose: 0.75,
				rounded: 1,
				joint: 0.003,
				deep: 0.014,
				bevel: 0.017,
				tilts: 0.05,
				varies: 0.12,
				colours: "any",
			},
			mottle: { wide: 0.01, shows: 0.08, high: 0 },
		},
	},
	asphalt: {
		tones: ["asphalt"],
		size: [2.4, 2.4],
		thick: 0.05,
		land: { as: "laid", much: 1 },
		face: {
			rough: 0.9,
			pores: 0.85,
			mottle: { wide: 0.012, shows: 0.3, high: 0.002 },
		},
	},
	concrete: {
		tones: tonesOf("concrete", { 7: "mortar" }),
		size: [2.4, 2.4],
		thick: 0.05,
		face: {
			rough: 0.75,
			pores: 0.7,
			laid: {
				by: "rows",
				unit: [1.2, 1.2],
				joint: 0.006,
				deep: 0.005,
				bevel: 0.006,
				varies: 0.03,
			},
			mottle: { wide: 0.4, shows: 0.14, high: 0.0004 },
		},
	},
	"steel-plate": {
		tones: ["tread-steel"],
		size: [2, 2],
		thick: 0.006,
		face: {
			rough: 0.4,
			pores: 0,
			metal: 1,
			stamp: { as: "lozenges", pitch: 0.03, high: 0.0016, shows: 0 },
			mottle: { wide: 0.2, shows: 0.12, high: 0 },
		},
	},
	"tactile-paving": {
		tones: tonesOf("tactile-yellow", { 7: "mortar" }),
		size: [0.6, 2.4],
		thick: 0.02,
		face: {
			rough: 0.7,
			pores: 0.4,
			laid: {
				by: "rows",
				unit: [0.3, 0.3],
				joint: 0.003,
				deep: 0.002,
				bevel: 0.003,
				varies: 0.04,
			},
			stamp: { as: "bars", pitch: 0.03, high: 0.005, shows: 0.05 },
			mottle: { wide: 0.03, shows: 0.08, high: 0.0002 },
		},
	},
	snow: {
		tones: ["snow-fresh"],
		size: [2.4, 2.4],
		thick: 0,
		land: { as: "drifts", much: 1 },
		soft: { as: "snow", deep: 0.3 },
		face: {
			rough: 0.7,
			pores: 0,
			through: 0.55,
			mottle: { wide: 0.012, shows: 0.02, high: 0.0014 },
			glints: { wide: 0.0016, many: 2.2, bright: 7 },
		},
	},
	sand: {
		tones: ["beach-sand"],
		size: [2.4, 2.4],
		thick: 0.04,
		land: { as: "ripples", much: 1 },
		soft: { as: "sand", deep: 0.035 },
		face: {
			rough: 0.95,
			pores: 0.6,
			mottle: { wide: 0.004, shows: 0.1, high: 0.0005 },
			glints: { wide: 0.0014, many: 0.6, bright: 1.4 },
		},
	},
	mud: {
		tones: ["wet-mud"],
		size: [2.4, 2.4],
		thick: 0.04,
		land: { as: "churned", much: 1 },
		soft: { as: "mud", deep: 0.05 },
		face: {
			rough: 0.55,
			pores: 0.5,
			mottle: { wide: 0.05, shows: 0.18, high: 0.004 },
		},
	},
	ice: {
		tones: ["lake-ice"],
		size: [2.4, 2.4],
		thick: 0.08,
		face: {
			rough: 0.09,
			pores: 0,
			through: 0.5,
			grain: { long: 0.7, wide: 0.0035, shows: 0.03, high: 0.0001 },
			mottle: { wide: 0.6, shows: 0.16, high: 0.0006 },
		},
	},
} as const satisfies Record<string, Kind>;
export type FloorKind = keyof typeof table;
export const floorKinds: Readonly<Record<FloorKind, Kind>> = table;

/** All eight of one, but for those said. */
function tonesOf(
	own: StuffName,
	others: Readonly<Record<number, StuffName>>,
): readonly StuffName[] {
	return Array.from({ length: 8 }, (_, i) => others[i] ?? own);
}
export { wools };
