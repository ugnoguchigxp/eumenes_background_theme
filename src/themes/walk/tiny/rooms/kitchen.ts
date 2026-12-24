import {
	board,
	from,
	group,
	oneOf,
	put,
	someOf,
	wallsOf,
	type Asked,
	type Layout,
	type Put,
} from "../layout";
import { boarded, lightOf, windowed } from "./built-in";

const [LEFT, RIGHT, DROP] = [2100, 832, 850];
const WALLS = wallsOf("kitchen");
/** Where the counter begins and ends. */
const [NEAR, FAR] = [80, 2070];
/** To its edge, and to where the part with the sink in it begins; and that one's middle. */
const [EDGE, SEAM, SINK] = [-430, 158, 483];
const ALONG = NEAR + 910;
/** The window over the sink. */
const WINDOW = ALONG + 450;
/** From an end of the counter to the middle of the steps before it: half of the climb over them. */
const STEPS = 565;

/** What was washed up stands to dry, with a cloth over the rack. */
const drying = (random: () => number): Put[] => [
	put("P07_dish_rack", -210, 700, 0, 86),
	put("K07_dish_towel_hung", -79, 750, 150, -6, { sways: "hung" }),
	put("K18_plate", -214, 650, 130, 0, { tilt: [1, 0, 0, 80] }),
	put("K18_plate", -214, 696, 130, 0, { tilt: [1, 0, 0, 80] }),
	put("D17_mug", 104, 820, 0, 20),
	put("D19_spoon", 92, 530, 0, 66),
	put("K20_glass", -108, 1040, 0),
	put("D18_small_dish", 158, 650, 0),
	put("K26_tea_cup", -190, 1070, 0, 40),
	put("K25_teapot", -250, 1250, 0, from(random, 0, 90)),
];
/** Jars from the shelf, and a little dish taken out for what is in them. */
const jars = (random: () => number): Put[] => [
	put("D20_jar_ribbed", -138, 620, 0),
	put("D20_jar_plain", -190, 760, 0),
	put("K78_oatmeal", -190, 760, 7.8),
	put("D18_small_dish", -150, 920, 0),
	put("K34_measuring_spoons", 180, 600, 0, 96),
	put("K31_mixing_bowl", -190, 1140, 0),
	put("K68_scales", -260, 480, 0, 84),
	put("K60_coffee_tin", 116, 920, 0),
	...[0, 1].map((i) =>
		put("K72_egg", 98 + i * 10, 710 + i * 62, 0, from(random, 0, 180)),
	),
	put("K33_measuring_cup", -250, 1320, 0, -30),
];
/** A folded cloth, a spoon, and a bag held shut by a clothes-peg. */
const folded = (random: () => number): Put[] => [
	put("K07_dish_towel_folded", -140, 620, 0, 8),
	put("D19_spoon", 96, 490, 0, 82),
	...group([-170, 880, 0], 4, [
		put("K51_food_bag", 0, 0),
		put("D27_clothespin", 0, 6, 163, 0, { tilt: [1, 0, 0, 90] }),
	]),
	put("K28_cutting_board", -270, 1180, 0, 86),
	put("K29_kitchen_knife", -216, 1170, 24, 88),
	put("K70_lemon", -100, 1070, 0, 30),
	put("K71_tomato", 108, 760, 0, 20),
	put("K74_bread_slice", -318, 1210, 24, 12),
	put("K24_butter_knife", 94, 940, 0, 8),
	put("K52_container", -290, 500, 0, from(random, 60, 100)),
];
const spices = group([142, 1756, 0], -90, [
	put("K57_spice_rack", 0, 0),
	put("K55_salt_shaker", -80, 42, 93),
	put("K55_salt_shaker", -20, 42, 93, 40),
	put("K55_salt_shaker", 58, -39, 17, 70),
]);
/** What stands by the stove. */
const crock = group([110, 384, 0], 0, [
	put("K47_utensil_crock", 40, 0),
	put("K45_wooden_spatula", 12, -2, 158, 0, { tilt: [0, 1, 0, 80] }),
	put("K46_whisk", 58, 30, 158, 0, { tilt: [0, 1, 0, -83] }),
	put("K44_ladle", 38, -20, 160, 0, { tilt: [0, 1, 0, 95] }),
]);
/** What was taken out for the next meal. */
const tools = [
	[
		put("K17_rice_bowl", -120, 1580, 0),
		put("K19_soup_bowl", -230, 1620, 0),
		put("K22_chopstick_rest", 92, 1398, 0, -2),
		put("K21_chopsticks", 92, 1486, 7, 88),
	],
	[
		put("K32_strainer", -230, 1560, 0),
		put("K38_tongs", 90, 1470, 0, 6),
		put("K36_kitchen_scissors", -96, 1390, 0, 170),
	],
	[
		put("K37_grater", -150, 1540, 0, 12),
		put("K48_turner", 100, 1426, 0, 6),
		put("K23_fork", -88, 1630, 0, 96),
	],
] as const;
const pans = [
	put("K41_saucepan", SINK - 90, 424, 6, 60),
	put("K43_casserole", SINK - 100, 414, 6, 20),
	put("K42_frying_pan", SINK - 80, 434, 6, 150),
] as const;

export function kitchen({ random, set }: Asked): Layout {
	const end = WALLS[1];
	/** A stand for the oven beside the door, as high as the counter. */
	const [front, back] = [end - 400, end - 6];
	return {
		left: LEFT,
		right: RIGHT,
		drop: DROP,
		high: 2400,
		wall: "plaster",
		floor: "oak",
		panes: [lightOf(WINDOW, 400, 0.95)],
		lamp: {
			at: [-150, 1075, 2250 - DROP],
			wide: 480,
			bright: 1.5,
			shines: "down",
		},
		boards: [
			board("quartz", [EDGE, NEAR, -30], [SEAM - 1.5, FAR, 0], { edge: 3 }),
			board("quartz", [SEAM, NEAR + 1820, -30], [RIGHT, FAR, 0], { edge: 3 }),
			board("quartz", [SINK + 325, NEAR, -30], [RIGHT, NEAR + 1820, 0]),
			// What it stands on: seen from the floor on three sides.
			board(
				"oak",
				[EDGE + 20, NEAR + 26, 100 - DROP],
				[EDGE + 38, FAR - 26, -30],
			),
			...[NEAR + 8, FAR - 26].map((y) =>
				board("oak", [EDGE + 20, y, -DROP], [RIGHT, y + 18, -30], {
					along: "x",
				}),
			),
			// The tiles behind the sink, up to the window.
			board("tile", [RIGHT - 9, NEAR, 0], [RIGHT, FAR, 372], { edge: 1 }),
			...[-DROP + 330, -20].map((z) =>
				board("white-metal", [-990, front, z], [-500, back, z + 20], {
					edge: 2,
				}),
			),
			...[-986, -522].flatMap((x) =>
				[front + 6, back - 24].flatMap((y) => [
					board("white-metal", [x, y, -DROP], [x + 18, y + 18, -DROP + 330], {
						along: "z",
					}),
					board("white-metal", [x, y, -DROP + 350], [x + 18, y + 18, -20], {
						along: "z",
					}),
				]),
			),
		],
		puts: [
			...boarded(WALLS, LEFT, RIGHT, DROP),
			// Steps for what is high up, at either end of it, with a towel over them to dry.
			...(
				[
					[NEAR, 1, undefined],
					[FAR, -1, { towel: "linen", sheet: "cotton" }],
				] as const
			).flatMap(([y, way, as]) =>
				(["K79_step_stool", "P12_bath_towel"] as const).map((file) =>
					put(file, 0, y - way * STEPS, -DROP, way > 0 ? 0 : 180, as && { as }),
				),
			),
			put("K10_worktop", SINK, ALONG, -30, -90),
			put("K01_sink", SINK, WINDOW, -30, -90),
			put("K03_drain_cover", SINK, WINDOW, -244),
			put("K02_mixer_tap", SINK + 260, WINDOW, 0, -90),
			...windowed(RIGHT, WINDOW, 400),
			put("K39_hob", SINK, 434, 0, -90),
			put("K40_range_hood", SINK + 40, 434, 750, -90),
			oneOf(random, pans),
			...crock,
			put("K04_soap_pump", 212, 1284, 0, -80),
			put("K06_sponge_holder", 216, 1174, 0, -96),
			put("K05_sponge", 216, 1174, 6.4, -96),
			put("K08_dish_brush", 222, 1404, 0, from(random, -10, 40)),
			put("K64_fridge", -1760, 420, -DROP, 90),
			put("K13_crockery_cupboard", -1860, 1240, -DROP, 90),
			put("K15_pedal_bin", -1840, 1960, -DROP, 80),
			put("K14_wagon", -1250, 3080, -DROP),
			put("K61_rice_bin", -1250, 3080, 113 - DROP, 90),
			put("K63_rice_cooker", -1250, 3080, 693.4 - DROP, 90),
			put("K12_wall_unit", -980, end - 176, 700),
			set === 1
				? put("K66_toaster_oven", -745, front + 200, 0)
				: put("K65_microwave", -745, front + 200, 0),
			put("K43_casserole", -745, front + 190, 350 - DROP, 84),
			put("H10_wall_switch", -570, end, 400),
			put("L07_wall_clock", 660, end, 900),
			...spices,
			...[drying, jars, folded][set]!(random),
			put("K59_paper_stand", 736, 1990, 0),
			put("K58_kitchen_paper", 736, 1990, 15.4),
			put(oneOf(random, ["K62_kettle", "K67_coffee_maker"]), -316, 1948, 0, 60),
			put("K09_towel_bar", RIGHT - 20, 1700, 260, -90),
			put("K07_dish_towel_hung", RIGHT - 49, 1700, 256, 0, { sways: "hung" }),
			...oneOf(random, tools),
			...someOf(random, 3, [
				put("K53_oil_bottle", 290, 1880, 0),
				put("K54_pepper_mill", 300, 1990, 0),
				put("K56_soy_bottle", 222, 1962, 0),
				put("K75_milk_carton", -250, 1756, 0, 20),
				put("K69_kitchen_timer", 100, 1180, 0, -75),
				put("K73_apple", -128, 1766, 0, 80),
				put("K77_onion", -122, 1856, 0, 120),
				put("K76_greens", 440, 1900, 0, 40),
				put("K30_knife_block", 580, 1890, 0, -80),
				put(oneOf(random, ["K49_trivet", "K50_pot_holder"]), 460, 2010, 0, 28),
				put("K35_peeler", 104, 1060, 0, 20),
			]),
		],
		// (In the dish that is all but dry.)
		drops: set === 0 ? [[146, 634, 9]] : [],
		steam: [],
	};
}
