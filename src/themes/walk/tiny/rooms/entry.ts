import {
	board,
	END,
	from,
	oneOf,
	put,
	someOf,
	START,
	type Asked,
	type Layout,
	type Put,
} from "../layout";
import { legged, lightOf, windowed } from "./built-in";

const [LEFT, RIGHT] = [900, 2150];
/** Where the tiles end and the hall begins, and how high it lies over them. */
const [STEP, RISE] = [760, 180];

const sneakers = (x: number, y: number, turn: number): Put[] => [
	put("D21_sneakers", x, y, 0, turn),
	put("D21_sneakers_laces", x, y, 0, turn),
];
/** The sneakers stand side by side by the shoe cabinet; a child's boots beyond them. */
const paired = (random: () => number): Put[] => [
	...sneakers(222, 560, 168),
	put("D22_rain_boots", 240, 1130, 0, 148),
	put("E10_umbrella_stand", 420, 1560, 0),
	put("P08_umbrella", 376, 1580, 11.7, 0, { tilt: [0.4, 1, 0, 6] }),
	put(oneOf(random, ["E13_shoe_brush", "E14_shoe_cream"]), 138, 860, 0, 24),
];
/** Behind a shoehorn left on the tiles: someone has just sat on the step to put on their shoes. */
const shoehorn = (random: () => number): Put[] => [
	put("D24_shoehorn", 116, 470, 0, 74),
	put("E11_leather_shoes", 262, 820, 0, 150),
	put("E13_shoe_brush", -150, 980, 0, 80),
	put("E14_shoe_cream", -120, 790, 0),
	put("E12_sandals", 330, 1340, 0, 200),
	put("E28_shopping_bag", 520, 520, 0, from(random, -30, 30)),
];
/** Keys in a little dish on the floor by the bag, while the hands are full; the lamp overhead shines in the tiles. */
const keys = (random: () => number): Put[] => [
	put("D18_small_dish", 152, 560, 0),
	put("D23_key", 150, 558, 10.6, 30),
	put("E17_leather_fob", -92, 700, 0, 60),
	put("E18_handbag", 360, 800, 0, 24),
	put("E27_parcel", 290, 1240, 0, 20),
	put("E21_envelope", 176, 1010, 0, 24),
	put("E26_wrist_watch", -92, 480, 0, 40),
	put("E24_seal", 98, 470, 0, 70),
	put("E25_seal_case", 92, 380, 0, from(random, -20, 60)),
	...sneakers(-190, 1330, 8),
];

export function entry({ random, set, out }: Asked): Layout {
	const door = out === "door";
	const tiles = Array.from({ length: 5 * 3 }, (_, i) =>
		put(
			"E03_entry_tile",
			-600 + (i % 3) * 600,
			START + 300 + Math.floor(i / 3) * 600,
			-10,
			0,
			{ cut: true },
		),
	);
	return {
		left: LEFT,
		right: RIGHT,
		drop: 0.9,
		high: 2400,
		wall: "plaster",
		floor: "tile",
		way: "white-paint",
		tread: "granite",
		panes: [
			...(door
				? [
						{
							wall: "end",
							from: -390,
							to: 390,
							low: 0,
							high: 2030,
							bars: 0,
							clear: 1,
						} as const,
					]
				: []),
			lightOf(1560, 900),
			// (Beside the door a strip of glass.)
			{
				wall: "end",
				from: 560,
				to: 720,
				low: 100,
				high: 2000,
				bars: 0,
				clear: 0.6,
			},
		],
		lamp: { at: [120, 900, 2240], wide: 150, bright: 2.1, shines: "down" },
		boards: [
			// The hall's floor, and the sill of it that one steps up to.
			board("oak", [STEP, START + 1800, -1], [STEP + 110, END, RISE], {
				edge: 4,
				along: "y",
			}),
			...Array.from({ length: 14 }, (_, i) =>
				board(
					"oak",
					[STEP + 111 + i * 90, START, RISE - 20],
					[STEP + 200 + i * 90, END, RISE - 4],
					{ edge: 1, along: "y" },
				),
			),
			board("frosted", [552, END - 6, 92], [728, END - 2, 2008]),
			...(door ? [] : legged("oak", 420, 560, 320, 178, 560)),
		],
		puts: [
			...tiles,
			put("E02_entry_step", STEP + 60, START + 900, 0, -90),
			...windowed(RIGHT, 1560, 900),
			// The cabinet stands on two sides alone: there is room beneath it.
			put("E01_shoe_cabinet", -330, 760, 0, 90),
			put("E07_standing_mirror", 1500, 2020, RISE - 4, -24),
			put("E09_coat_hooks", 1360, 2343, 1560),
			put("E18_handbag", 1240, 2270, 1180, 6),
			put("E08_bench", 1820, 900, RISE - 4, -90),
			put("P10_slippers", 1130, 900, RISE - 4, 96),
			put("P10_slippers", 1120, 1290, RISE - 4, 84, {
				as: { felt: "cushion-red" },
			}),
			put("E16_door_mat", 0, 2030, -14.2),
			put("E06_entry_light", 120, 900, 2399),
			put("H10_wall_switch", 860, 2343, 1200),
			put("E20_photo_frame", -330, 560, 900, 74),
			put("E19_bud_vase", -330, 860, 900),
			put("E29_cut_branch", -330, 860, 908, from(random, 0, 360), {
				sways: "grown",
			}),
			...(door
				? []
				: [
						put("E12_sandals", -250, 2170, 196, 180),
						put("E11_leather_shoes", 40, 2168, 196, 176),
						...sneakers(340, 2180, 186).map((one) => ({
							...one,
							at: [one.at[0], one.at[1], 196] as const,
						})),
						put("L31_house_plant", 320, 2180, 560, 40, { size: 0.6 }),
						put("E27_parcel", -200, 2180, 560, 8),
					]),
			...someOf(random, 1, [
				put("E15_folding_umbrella", -170, 1720, 0, 14),
				put("E12_sandals", 280, 1816, 0, 176),
				put("E27_parcel", 420, 1800, 0, 12),
			]),
			...[paired, shoehorn, keys][set]!(random),
		],
		steam: [],
	};
}
