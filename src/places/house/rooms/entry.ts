import {
	board,
	from,
	oneOf,
	put,
	someOf,
	wallsOf,
	type Asked,
	type Layout,
	type Put,
} from "../layout";
import { boarded, lightOf, windowed } from "./built-in";

const [LEFT, RIGHT] = [560, 1240];
const [START, END] = wallsOf("entry");
/** Where the hall's floor ends and the tiles begin, and how high it lies over them. */
const [STEP, RISE] = [200, 60];

const sneakers = (x: number, y: number, turn: number): Put[] => [
	put("D21_sneakers", x, y, 0, turn),
	put("D21_sneakers_laces", x, y, 0, turn),
];
/** The sneakers stand side by side by the shoe cabinet; a child's boots beyond them. */
const paired = (random: () => number): Put[] => [
	...sneakers(222, 560, 168),
	put("D22_rain_boots", 240, 1130, 0, 148),
	put("E10_umbrella_stand", 640, 1560, 0),
	put("P08_umbrella", 596, 1580, 11.7, 0, { tilt: [0.4, 1, 0, 6] }),
	put(oneOf(random, ["E13_shoe_brush", "E14_shoe_cream"]), 138, 860, 0, 24),
];
/** Behind a shoehorn left on the tiles: someone has just sat on the step to put on their shoes. */
const shoehorn = (random: () => number): Put[] => [
	put("D24_shoehorn", 116, 560, 0, 74),
	put("E11_leather_shoes", 262, 820, 0, 150),
	put("E13_shoe_brush", -150, 980, 0, 80),
	put("E14_shoe_cream", -120, 790, 0),
	put("E12_sandals", 330, 1340, 0, 200),
	put("E28_shopping_bag", 520, 580, 0, from(random, -30, 30)),
];
/** Keys in a little dish on the floor by the bag, while the hands are full; the lamp overhead shines in the tiles. */
const keys = (random: () => number): Put[] => [
	put("D18_small_dish", 152, 560, 0),
	put("D23_key", 150, 558, 10.6, 30),
	put("E17_leather_fob", -92, 700, 0, 60),
	put("E18_handbag", 360, 800, 0, 24),
	put("E27_parcel", 290, 1240, 0, 20),
	put("E21_envelope", 176, 1010, 0, 24),
	put("E26_wrist_watch", -92, 500, 0, 40),
	put("E24_seal", 98, 480, 0, 70),
	put("E25_seal_case", 236, 480, 0, from(random, -20, 60)),
	...sneakers(-190, 1330, 8),
];

export function entry({ random, set, out }: Asked): Layout {
	const front = out.kind === "front";
	const tiles = [0, 1, 2, 3].flatMap((row) =>
		[-260, 340, 940].map((x) =>
			put("E03_entry_tile", x, STEP + 270 + row * 600, -10, 0, {
				cut: [STEP - 30, END],
			}),
		),
	);
	/** Of the door that stands open, and of the strip of glass beside it. */
	const light = (left: number, right: number, clear: number) =>
		({
			wall: "end",
			from: left,
			to: right,
			low: 20,
			high: 2090,
			bars: 0,
			clear,
			door: true,
		}) as const;
	return {
		left: LEFT,
		right: RIGHT,
		drop: 0.9,
		high: 2400,
		wall: "plaster",
		floor: "tile",
		panes: [
			...(front ? [light(-420, 420, 1), light(465, 695, 0.6)] : []),
			lightOf(1560, 900),
		],
		lamp: { at: [120, 900, 2240], wide: 150, bright: 2.1, shines: "down" },
		boards: [
			// What the hall's floorboards lie on.
			board("oak", [-LEFT, START, -1], [RIGHT, STEP - 102, RISE - 12]),
		],
		puts: [
			...tiles,
			...boarded([START, STEP - 100], LEFT, RIGHT, -RISE),
			put("E02_entry_step", (RIGHT - LEFT) / 2, STEP - 60, RISE - 180, 180),
			put("E30_threshold_ramp", 0, STEP + 100, 0, 180),
			...windowed(RIGHT, 1560, 900),
			// The cabinet stands on two sides alone: there is room beneath it.
			put("E01_shoe_cabinet", 206 - LEFT, 1070, 0, 90),
			put("E07_standing_mirror", 960, -60, RISE, 206),
			put("E08_bench", RIGHT - 170, 1000, 0, -90),
			put("P10_slippers", -230, 34, RISE, 184),
			put("P10_slippers", -440, -120, RISE, 176, {
				as: { felt: "cushion-red" },
			}),
			put("E16_door_mat", 0, 1960, -14.2),
			put("E06_entry_light", 120, 900, 2399),
			put("H10_wall_switch", 560, START, 1260, 180),
			put("E20_photo_frame", 206 - LEFT, 870, 900, 74),
			put("E19_bud_vase", 206 - LEFT, 1170, 900),
			put("E29_cut_branch", 206 - LEFT, 1170, 908, from(random, 0, 360), {
				sways: "grown",
			}),
			...(front
				? [
						put("E09_coat_hooks", 990, END, 1560),
						put("E18_handbag", 900, 2270, 1180, 6),
					]
				: []),
			// (Inside the front door; another door opens over the tiles there.)
			...someOf(random, front ? 1 : 0, [
				put("E15_folding_umbrella", -170, 1720, 0, 14),
				put("E12_sandals", 280, 1816, 0, 176),
				put("E27_parcel", 420, 1800, 0, 12),
			]),
			...[paired, shoehorn, keys][set]!(random),
		],
		steam: [],
	};
}
