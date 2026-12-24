import {
	board,
	END,
	from,
	group,
	oneOf,
	put,
	someOf,
	START,
	type Asked,
	type Layout,
	type Put,
} from "../layout";
import { boarded, lightOf, windowed } from "./built-in";

const [LEFT, RIGHT, DROP] = [2100, 832, 850];
/** The counter: to its edge, and to where the one with the sink in it begins; and that one's middle. */
const [EDGE, SEAM, SINK] = [-430, 158, 483];
const ALONG = START + 910;

/** What was washed up stands to dry, with a cloth over the rack. */
const drying = (random: () => number): Put[] => [
	put("P07_dish_rack", -210, 640, 0, 86),
	put("K07_dish_towel_hung", -79, 690, 150, -6, { sways: "hung" }),
	put("K18_plate", -214, 590, 130, 0, { tilt: [1, 0, 0, 80] }),
	put("K18_plate", -214, 636, 130, 0, { tilt: [1, 0, 0, 80] }),
	put("D17_mug", 104, 760, 0, 20),
	put("D19_spoon", 92, 470, 0, 66),
	put("K20_glass", -108, 980, 0),
	put("D18_small_dish", 158, 590, 0),
	put("K26_tea_cup", -190, 1010, 0, 40),
	put("K25_teapot", -250, 1190, 0, from(random, 0, 90)),
];
/** Jars from the shelf, and a little dish taken out for what is in them. */
const jars = (random: () => number): Put[] => [
	put("D20_jar_ribbed", -138, 560, 0),
	put("D20_jar_plain", -190, 700, 0),
	put("K78_oatmeal", -190, 700, 7.8),
	put("D18_small_dish", -150, 860, 0),
	put("K34_measuring_spoons", 180, 540, 0, 96),
	put("K31_mixing_bowl", -190, 1080, 0),
	put("K68_scales", -260, 420, 0, 84),
	put("K60_coffee_tin", 116, 860, 0),
	...[0, 1].map((i) =>
		put("K72_egg", 98 + i * 10, 650 + i * 62, 0, from(random, 0, 180)),
	),
	put("K33_measuring_cup", -250, 1260, 0, -30),
];
/** A folded cloth, a spoon, and a bag held shut by a clothes-peg. */
const folded = (random: () => number): Put[] => [
	put("K07_dish_towel_folded", -140, 560, 0, 8),
	put("D19_spoon", 96, 430, 0, 82),
	...group([-170, 820, 0], 4, [
		put("K51_food_bag", 0, 0),
		put("D27_clothespin", 0, 6, 163, 0, { tilt: [1, 0, 0, 90] }),
	]),
	put("K28_cutting_board", -270, 1120, 0, 86),
	put("K29_kitchen_knife", -216, 1110, 24, 88),
	put("K70_lemon", -100, 1010, 0, 30),
	put("K71_tomato", 108, 700, 0, 20),
	put("K74_bread_slice", -318, 1150, 24, 12),
	put("K24_butter_knife", 94, 880, 0, 8),
	put("K52_container", -290, 440, 0, from(random, 60, 100)),
];
const spices = group([142, 1700, 0], -90, [
	put("K57_spice_rack", 0, 0),
	put("K55_salt_shaker", -80, 42, 93),
	put("K55_salt_shaker", -20, 42, 93, 40),
	put("K55_salt_shaker", 58, -39, 17, 70),
	// (Too wide for the rack.)
	put("K56_soy_bottle", -196, -34, 0, 90),
]);
/** What stands by the stove. */
const crock = group([110, 210, 0], 0, [
	put("K47_utensil_crock", 40, 0),
	put("K45_wooden_spatula", 12, -2, 158, 0, { tilt: [0, 1, 0, 80] }),
	put("K46_whisk", 58, 30, 158, 0, { tilt: [0, 1, 0, -83] }),
	put("K44_ladle", 38, -20, 160, 0, { tilt: [0, 1, 0, 95] }),
]);
/** What was taken out for the next meal. */
const tools = [
	[
		put("K17_rice_bowl", -120, 1520, 0),
		put("K19_soup_bowl", -230, 1560, 0),
		put("K22_chopstick_rest", 92, 1338, 0, -2),
		put("K21_chopsticks", 92, 1426, 7, 88),
	],
	[
		put("K32_strainer", -230, 1500, 0),
		put("K38_tongs", 90, 1410, 0, 6),
		put("K36_kitchen_scissors", -96, 1330, 0, 170),
	],
	[
		put("K37_grater", -150, 1480, 0, 12),
		put("K48_turner", 100, 1366, 0, 6),
		put("K23_fork", -88, 1570, 0, 96),
	],
] as const;
const pans = [
	put("K41_saucepan", SINK - 90, 250, 6, 60),
	put("K43_casserole", SINK - 100, 240, 6, 20),
	put("K42_frying_pan", SINK - 80, 260, 6, 150),
] as const;

export function kitchen({ random, set, out }: Asked): Layout {
	const low = out === "low";
	const [front, back] = [END - 330, END - 4];
	return {
		left: LEFT,
		right: RIGHT,
		drop: DROP,
		high: 2400,
		wall: "plaster",
		floor: "oak",
		way: "white-paint",
		panes: [lightOf(ALONG + 450, 400, 0.95)],
		lamp: {
			at: [-150, 1000, 2250 - DROP],
			wide: 480,
			bright: 1.5,
			shines: "down",
		},
		boards: [
			board("quartz", [EDGE, START, -30], [SEAM - 1.5, END, 0], { edge: 3 }),
			board("quartz", [SEAM, START + 1820, -30], [RIGHT, END, 0], { edge: 3 }),
			board("quartz", [SINK + 325, START, -30], [RIGHT, START + 1820, 0]),
			board("oak", [EDGE + 20, START, -DROP + 100], [EDGE + 38, END, -32]),
			// The tiles behind the sink, up to the window.
			board("tile", [RIGHT - 9, START, 0], [RIGHT, END, 372], { edge: 1 }),
			...(low
				? [
						// A stand for the oven: under it there is room for a tray.
						board("white-metal", [-300, front, 178], [300, back, 192], {
							edge: 2,
						}),
						...[-296, 278].flatMap((x) =>
							[front + 6, back - 24].map((y) =>
								board("white-metal", [x, y, 0], [x + 18, y + 18, 178], {
									edge: 2,
									along: "z",
								}),
							),
						),
					]
				: [
						board("oak", [-292, END - 30, 0], [-260, END + 4, 502]),
						board("oak", [260, END - 30, 0], [292, END + 4, 502]),
						board("oak", [-292, END - 32, 470], [292, END + 4, 502]),
					]),
		],
		puts: [
			...boarded(LEFT, RIGHT, DROP),
			put("K10_worktop", SINK, ALONG, -30, -90),
			put("K01_sink", SINK, ALONG + 450, -30, -90),
			put("K03_drain_cover", SINK, ALONG + 450, -244),
			put("K02_mixer_tap", SINK + 260, ALONG + 450, 0, -90),
			...windowed(RIGHT, ALONG + 450, 400),
			put("K39_hob", SINK, 260, 0, -90),
			put("K40_range_hood", SINK + 40, 260, 750, -90),
			oneOf(random, pans),
			...crock,
			put("K04_soap_pump", 212, 1110, 0, -80),
			put("K06_sponge_holder", 216, 1000, 0, -96),
			put("K05_sponge", 216, 1000, 6.4, -96),
			put("K08_dish_brush", 222, 1300, 0, from(random, -10, 40)),
			put("K64_fridge", -1760, 420, -DROP, 90),
			put("K13_crockery_cupboard", -1860, 1240, -DROP, 90),
			put("K15_pedal_bin", -1840, 1880, -DROP, 80),
			put("K14_wagon", -1150, 2120, -DROP),
			put("K61_rice_bin", -1150, 2120, 113 - DROP, 90),
			put("K43_casserole", -1150, 2120, 693.4 - DROP, 84),
			put("K12_wall_unit", -1000, 2167, 700),
			put("H10_wall_switch", -470, 2343, 350),
			put("L07_wall_clock", -370, 2343, 1160),
			...spices,
			...[drying, jars, folded][set]!(random),
			...(low
				? [
						set === 1
							? put("K66_toaster_oven", -30, front + 182, 192, 0)
							: put("K65_microwave", -30, front + 140, 192, 0),
						put("K58_kitchen_paper", 380, 2150, 15.4),
						put("K59_paper_stand", 380, 2150, 0),
					]
				: [put("K63_rice_cooker", -284, 2130, 0, 4)]),
			put(oneOf(random, ["K62_kettle", "K67_coffee_maker"]), -316, 1764, 0, 60),
			put("K09_towel_bar", RIGHT - 20, 1660, 260, -90),
			put("K07_dish_towel_hung", RIGHT - 49, 1660, 256, 0, { sways: "hung" }),
			...oneOf(random, tools),
			...someOf(random, 3, [
				put("K53_oil_bottle", 330, 1750, 0),
				put("K54_pepper_mill", 112, 1966, 0),
				put("K75_milk_carton", -128, 1706, 0, 20),
				put("K69_kitchen_timer", 100, 1120, 0, -75),
				put("K73_apple", -116, 1810, 0, 80),
				put("K77_onion", -122, 1912, 0, 120),
				put("K76_greens", 440, 1910, 0, 40),
				put("K30_knife_block", 300, 1850, 0, -80),
				put(oneOf(random, ["K49_trivet", "K50_pot_holder"]), 600, 2050, 0, 28),
				put("K35_peeler", 104, 1000, 0, 20),
			]),
		],
		// (In the dish that is all but dry.)
		drops: set === 0 ? [[146, 574, 9]] : [],
		steam: [],
	};
}
