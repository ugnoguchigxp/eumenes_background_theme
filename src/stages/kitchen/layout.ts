/**
 * Where the kitchen's walls, openings and all that stands in it are, in the stage's metres: the shapes (./build.ts),
 * the light (./shaders.ts) and the tests read the same numbers. The plan that scripts go by is ./plan.ts.
 */
import type { StuffName } from "../../parts/household/kinds";
import type { kitchenFiles } from "../../parts/household/kitchen-files";
import type { heldFiles } from "../../parts/household/held-files";
import type { Top } from "../contact";
import type { Box, V } from "../shapes";
import { COUNTER, TABLE as TOP } from "./plan";

export type FileName = keyof typeof kitchenFiles | keyof typeof heldFiles;

/** Within the walls; one looks in through the front one, which is there for the sun alone. */
export const ROOM = {
	left: -2.2,
	right: 2.2,
	back: -2,
	front: 2.15,
	thick: 0.12,
	high: 2.4,
} as const;
/** The door to the hall, in the left wall. */
export const DOOR = { from: -1.21, to: -0.35, high: 2.06 } as const;
/** The window over the sink, in the back wall; and in the front one the tall ones that the sun comes in by. */
export const WINDOWS = {
	back: { from: -1.31, to: -0.15, low: 1.21, high: 2.17 },
	front: { from: -1.5, to: 1.3, low: 0.05, high: 2.1 },
} as const;
/** The lamp under the ceiling. */
export const LAMP = { at: [0.15, 2.32, 0.67], round: 0.24 } as const;

/** The counter: all along the back wall from the cupboard to the fridge; the sink is let into the left part. */
const SINK = -0.732;
export const LEDGE = {
	left: SINK + 0.45 - 0.91,
	right: 1.28,
	back: ROOM.back,
	front: -1.33,
	thick: 0.03,
} as const;
/** Where the left part ends, which is one whole piece with a hole for the sink. */
const SEAM = LEDGE.left + 1.82;
/** The dining table: 1.4 by 0.8 metres, 0.72 high. */
const TABLE = { x: 0.15, z: 0.84, wide: 1.4, deep: 0.8 } as const;
export const table = {
	left: TABLE.x - TABLE.wide / 2,
	right: TABLE.x + TABLE.wide / 2,
	back: TABLE.z - TABLE.deep / 2,
	front: TABLE.z + TABLE.deep / 2,
	high: TOP,
};
export const tops: readonly Top[] = [table, { ...LEDGE, high: COUNTER }];

/** A thing of the household, set down: turned to the left by so many degrees, as seen from above; `tilt`: leant first, round that way. */
export type Put = {
	file: FileName;
	at: V;
	turn?: number;
	tilt?: readonly [...V, degrees: number];
	/** Of other stuffs than its own. */
	as?: Partial<Record<StuffName, StuffName>>;
};
const put = (
	file: FileName,
	at: V,
	turn = 0,
	more?: Omit<Put, "file" | "at" | "turn">,
): Put => ({ file, at, turn, ...more });

/** The shelf on the wall between the window and the hood. */
export const SHELF = {
	low: [0.02, 1.5, ROOM.back],
	high: [0.62, 1.522, ROOM.back + 0.16],
} as const satisfies Box;
const onShelf = SHELF.high[1];
const wall = ROOM.back;
const CUPBOARD = { x: -1.7, z: wall + 0.215 } as const;
const WAGON = { x: 2.01, z: 0.5 } as const;

/** What is built in. */
const builtIn: readonly Put[] = [
	put("H05_window", [
		(WINDOWS.back.from + WINDOWS.back.to) / 2,
		WINDOWS.back.low - 0.02,
		wall - 0.044,
	]),
	put("H04_room_door", [ROOM.left - 0.065, 0, (DOOR.from + DOOR.to) / 2], 90),
	put("H08_ceiling_light", [LAMP.at[0], ROOM.high, LAMP.at[2]]),
	put("K10_worktop", [SINK + 0.45, COUNTER - LEDGE.thick, wall + 0.327]),
	put("K01_sink", [SINK, COUNTER - LEDGE.thick, wall + 0.327]),
	...[LEDGE.left + 0.462, LEDGE.left + 1.366].map((x) =>
		put("K11_base_unit", [x, 0, wall + 0.305]),
	),
	put("K40_range_hood", [0.95, 1.68, wall + 0.302]),
	put("K13_crockery_cupboard", [CUPBOARD.x, 0, CUPBOARD.z]),
	put("K16_dining_table", [TABLE.x, 0, TABLE.z]),
];
/** What stands about, out of the way of whoever cooks: at the back of the counter, on the shelf and on the walls. */
const about: readonly Put[] = [
	put("P07_dish_rack", [-0.11, COUNTER, wall + 0.15]),
	put("K18_plate", [-0.2, COUNTER + 0.13, wall + 0.145], 90, {
		tilt: [1, 0, 0, 78],
	}),
	put("K18_plate", [-0.155, COUNTER + 0.13, wall + 0.145], 90, {
		tilt: [1, 0, 0, 78],
	}),
	put("K17_rice_bowl", [-0.03, COUNTER + 0.075, wall + 0.15], 20, {
		tilt: [1, 0, 0, 160],
	}),
	put("K58_kitchen_paper", [0.56, COUNTER + 0.0154, wall + 0.1]),
	put("K59_paper_stand", [0.56, COUNTER, wall + 0.1]),
	put("K47_utensil_crock", [0.3, COUNTER, wall + 0.1]),
	put("K45_wooden_spatula", [0.27, COUNTER + 0.158, wall + 0.1], 10, {
		tilt: [0, 0, 1, 80],
	}),
	put("K46_whisk", [0.33, COUNTER + 0.158, wall + 0.12], -20, {
		tilt: [0, 0, 1, -83],
	}),
	put("K44_ladle", [0.3, COUNTER + 0.16, wall + 0.08], 40, {
		tilt: [0, 0, 1, 95],
	}),
	put("K04_soap_pump", [-0.4, COUNTER, wall + 0.07], 10),
	put("K06_sponge_holder", [-1.02, COUNTER, wall + 0.06], 8),
	put("K05_sponge", [-1.02, COUNTER + 0.0064, wall + 0.06], 8),
	put("K53_oil_bottle", [1.2, COUNTER, wall + 0.07]),
	put("K54_pepper_mill", [1.13, COUNTER, wall + 0.06]),
	put("K57_spice_rack", [0.18, onShelf, wall + 0.082]),
	put("K55_salt_shaker", [0.1, onShelf + 0.093, wall + 0.042]),
	put("K55_salt_shaker", [0.16, onShelf + 0.093, wall + 0.042], 40),
	put("K55_salt_shaker", [0.24, onShelf + 0.017, wall + 0.12], 70),
	put("D20_jar_ribbed", [0.42, onShelf, wall + 0.08]),
	put("D20_jar_plain", [0.54, onShelf, wall + 0.08], 30),
	put("L07_wall_clock", [0.32, 1.97, wall]),
	put("K09_towel_bar", [ROOM.right, 1.12, -0.85], -90),
	put("K07_dish_towel_hung", [ROOM.right - 0.03, 1.116, -0.85], -90),
	put("L08_wall_picture", [ROOM.right, 1.62, 0.5], -90),
	put("L08_wall_picture", [ROOM.left, 1.5, 0.95], 90),
	put("K14_wagon", [WAGON.x, 0, WAGON.z], -90),
	put("K63_rice_cooker", [WAGON.x - 0.01, 0.693, WAGON.z], -90),
	put("P03_basket", [WAGON.x, 0.36, WAGON.z], 90),
	put("K15_pedal_bin", [2.02, 0, -0.32], -90),
	put("P03_basket", [CUPBOARD.x - 0.16, 1.8, CUPBOARD.z], 6),
	put("K25_teapot", [CUPBOARD.x + 0.22, 1.8, CUPBOARD.z], 30),
];
/** What is in the cupboard, on its shelves from the lowest up. */
const [OPEN, LOW, MIDDLE, UP] = [0.818, 1.198, 1.348, 1.578] as const;
const inside: readonly Put[] = (
	[
		["K52_container", -0.26, OPEN],
		["K52_container", -0.08, OPEN],
		["K19_soup_bowl", -0.3, LOW],
		["K19_soup_bowl", -0.16, LOW],
		["K17_rice_bowl", 0.14, LOW],
		["K17_rice_bowl", 0.29, LOW],
		["K18_plate", -0.24, MIDDLE],
		["K18_plate", -0.24, MIDDLE + 0.012],
		["K18_plate", -0.24, MIDDLE + 0.024],
		["K26_tea_cup", 0.13, MIDDLE],
		["K26_tea_cup", 0.24, MIDDLE],
		["K26_tea_cup", 0.35, MIDDLE],
		["K20_glass", -0.33, UP],
		["K20_glass", -0.23, UP],
		["K20_glass", -0.13, UP],
		["K20_glass", 0.2, UP],
		["K20_glass", 0.3, UP],
	] as const
).map(([file, x, high]) =>
	put(file, [CUPBOARD.x + x, high, CUPBOARD.z - 0.01]),
);
export const puts = [...builtIn, ...about, ...inside];
/** The files of all of it. */
export const fileNames = [...new Set(puts.map(({ file }) => file))];

/** Plain pieces: of the counter beyond the whole one, of what it stands on, and the shelf. */
export const boards: readonly (Box & { stuff: StuffName; edge?: number })[] = [
	{
		stuff: "quartz",
		low: [SEAM + 0.0015, COUNTER - LEDGE.thick, wall],
		high: [LEDGE.right, COUNTER, wall + 0.652],
		edge: 0.003,
	},
	{
		stuff: "oak",
		low: [LEDGE.left + 1.822, 0.1, wall],
		high: [LEDGE.right - 0.006, COUNTER - LEDGE.thick, wall + 0.605],
	},
	// (Its two drawers, a finger's breadth apart, and what one draws them by.)
	...[
		[0.12, 0.46],
		[0.47, 0.8],
	].flatMap(
		([low, high]) =>
			[
				{
					stuff: "oak",
					low: [LEDGE.left + 1.834, low!, wall + 0.6],
					high: [LEDGE.right - 0.018, high!, wall + 0.622],
					edge: 0.002,
				},
				{
					stuff: "nickel",
					low: [0.87, high! - 0.06, wall + 0.645],
					high: [1.05, high! - 0.05, wall + 0.655],
					edge: 0.003,
				},
			] as const,
	),
	{
		stuff: "print-dark",
		low: [LEDGE.left + 1.822, 0, wall],
		high: [LEDGE.right - 0.02, 0.1, wall + 0.55],
	},
	{ stuff: "oak", ...SHELF, edge: 0.002 },
	// (Bars over the right half of the sink, for what is filled or left to drain there.)
	...Array.from(
		{ length: 9 },
		(_, i) =>
			({
				stuff: "steel",
				low: [-0.7 + i * 0.042, COUNTER - 0.006, wall + 0.075],
				high: [-0.694 + i * 0.042, COUNTER, wall + 0.58],
				edge: 0.0025,
			}) as const,
	),
	...[0.1, 0.55].map(
		(z) =>
			({
				stuff: "steel",
				low: [-0.7, COUNTER - 0.012, wall + z],
				high: [-0.358, COUNTER - 0.006, wall + z + 0.006],
				edge: 0.0025,
			}) as const,
	),
	...[0.08, 0.55].flatMap(
		(x) =>
			[
				{
					stuff: "nickel",
					low: [x, 1.4, wall],
					high: [x + 0.014, 1.5, wall + 0.008],
				},
				{
					stuff: "nickel",
					low: [x, 1.492, wall],
					high: [x + 0.014, 1.5, wall + 0.13],
				},
			] as const,
	),
];

/** What takes light away from what is near it: the walls and the floor are darker round these. */
export const solids: readonly Box[] = [
	{ low: [LEDGE.left, 0, wall], high: [LEDGE.right, COUNTER, LEDGE.front] },
	{
		low: [CUPBOARD.x - 0.45, 0, wall],
		high: [CUPBOARD.x + 0.45, 1.8, CUPBOARD.z + 0.21],
	},
	{ low: [1.3, 0, wall], high: [1.9, 1.65, wall + 0.62] },
	{ low: [0.65, 1.68, wall], high: [1.25, 2.1, wall + 0.6] },
	SHELF,
	{
		low: [table.left, TOP - 0.06, table.back],
		high: [table.right, TOP, table.front],
	},
	{
		low: [WAGON.x - 0.16, 0.08, WAGON.z - 0.24],
		high: [WAGON.x + 0.16, 0.9, WAGON.z + 0.24],
	},
	{ low: [1.86, 0, -0.45], high: [2.17, 0.46, -0.19] },
];
