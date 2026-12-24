import {
	from,
	oneOf,
	put,
	someOf,
	wallsOf,
	type Asked,
	type Layout,
	type Put,
} from "../layout";
import { bagged, boarded, frenched, slid, tabled } from "./built-in";

/** One walks over the low table before the sofa, and over the one next to it. */
const [LEFT, RIGHT, DROP] = [1500, 2300, 380];
const WALLS = wallsOf("living");
/** The tables stand on a rug, so thick. */
const RUG = 15.2;
const [NEAR, SEAM, FAR] = [94, 1190, 1956];

/** A throw being knitted, its yarn in a basket. */
const knitting = (random: () => number): Put[] => [
	put("P03_basket", 206, 620, 0, 84),
	put("D15_yarn_ball", 206, 566, 11, 200),
	put("D15_yarn_ball", 208, 676, 11, 60, { as: { yarn: "cotton-blue" } }),
	put("D15_yarn_ball", -178, 760, 0, 140),
	put("L11_knitting_needles", 98, 900, 0, 78),
	put("P06_knitted_throw", -700, 1718, 584 - DROP, 0),
	put("L12_crochet_hook", -110, 480, 0, 14),
	put("L13_yarn_label", 118, 420, 0, 30),
	put("L16_pouch", 240, 1040, 0, from(random, 0, 90)),
];
/** A cup on its coaster, and a picture book face down where someone stopped reading aloud. */
const reading = (random: () => number): Put[] => [
	put("D16_coaster", 142, 600, 0, 40),
	put("D17_mug", 142, 600, 5.2, -30),
	put("D08_picture_book_facedown", -192, 760, 0, 82),
	put("K27_serving_tray", 212, 1010, 0, 84),
	put("K25_teapot", 206, 1000, 9, 130),
	put("K26_tea_cup", 214, 1120, 9, 50),
	put("L27_tea_bag", 96, 725, 0, 60),
	put("L14_magazine", -218, 402, 0, 12),
	put(oneOf(random, ["K74_bread_slice", "L26_sweets_tin"]), -186, 1120, 0, 24),
];
/** The remote control and the tissues, where one reaches them from the arm of the sofa. */
const remote = (random: () => number): Put[] => [
	put("D13_remote", 96, 540, 0, 12),
	put("D14_tissue_box", -196, 700, 0, 78),
	put("L30_controller", 200, 780, 0, -60),
	put("L26_sweets_tin", 214, 1136, 0, 74),
	put("L18_earphones", -100, 460, 0, 30),
	put("L19_earphone_case", -120, 1000, 0, 60),
	put("L17_smartphone", 116, 940, 0, 8),
	put("L20_charging_cable", 186, 430, 0, from(random, 20, 80)),
	put("L25_glasses_cloth", -210, 1140, 0, 20),
];

export function living({ random, set }: Asked): Layout {
	const window = 1000;
	return {
		left: LEFT,
		right: RIGHT,
		drop: DROP,
		high: 2400,
		wall: "plaster",
		floor: "oak",
		panes: [
			{
				wall: "right",
				from: window - 800,
				to: window + 800,
				low: 60 - DROP,
				high: 2000 - DROP,
				bars: 1,
				clear: 0.8,
			},
		],
		lamp: {
			at: [-1010, 2150, 1500 - DROP],
			wide: 440,
			bright: 1.6,
			shines: "round",
		},
		boards: [
			...tabled("walnut", [NEAR, SEAM - 2], [-340, 360], DROP, RUG),
			...tabled("oak", [SEAM + 1, FAR], [-300, 340], DROP, RUG),
		],
		puts: [
			...boarded(WALLS, LEFT, RIGHT, DROP),
			bagged(NEAR, -DROP, false),
			bagged(FAR, -DROP, true, { linen: "upholstery", "linen-pipe": "piping" }),
			slid(FAR, -DROP, true, { knit: "cushion-red", yarn: "cushion-red" }),
			frenched(RIGHT, window, -DROP),
			put("H07_curtain_rail", RIGHT - 62, window, 2150 - DROP, -90),
			...[-1, 1]
				.map((side) => window + side * 640)
				.map((y) =>
					put("P04_sheer_curtain", RIGHT - 62, y, 2115 - DROP, -90, {
						sways: "hung",
					}),
				),
			put("L05_rug", 104, 1036, -DROP, 90),
			put("P05_sofa", -840, 900, -DROP, 90),
			put("L10_cushion", -900, 1396, 165, 90, { tilt: [1, 0, 0, 72] }),
			put("L10_cushion", -880, 420, 165, 74, {
				tilt: [1, 0, 0, 72],
				as: { linen: "upholstery", "linen-pipe": "piping" },
			}),
			put("P06_knitted_throw", -700, 82, 584 - DROP, 180),
			put("L31_house_plant", 1330, 1610, -DROP, from(random, 0, 360), {
				sways: "grown",
			}),
			put("L06_floor_lamp", -1010, 2150, -DROP),
			// A second table, as high as the one that one walks on.
			put("L01_coffee_table", 1010, 560, -DROP, 0),
			put("L14_magazine", 900, 460, 0, 24),
			put("L28_candle", 840, 740, 0),
			put("L15_magazine_rack", 912, 1254, -DROP, 60),
			put("H11_air_conditioner", 1430, WALLS[1], 1980 - DROP),
			put("L02_side_table", -950, 2560, -DROP),
			put("E20_photo_frame", -950, 2560, 520 - DROP, from(random, -24, 10)),
			put("L03_tv_stand", 1440, 2590, -DROP),
			put("L04_television", 1440, 2600, 420 - DROP),
			put("L22_speaker", 780, 2560, 420 - DROP, 10),
			put("L29_game_console", 2030, 2510, 420 - DROP, 6),
			put("L08_wall_picture", -980, WALLS[1], 1200),
			...[knitting, reading, remote][set]!(random),
			...someOf(random, 3, [
				put("L23_desk_calendar", 236, 1500, 0, -40),
				put("L28_candle", -170, 1560, 0),
				put("C21_paper_crane", 170, 1640, 0, 60),
				put("L14_magazine", -170, 1430, 0, 76),
				put("E19_bud_vase", 230, 1700, 0),
				put("E23_wallet", 140, 1380, 0, 20),
				put("E22_card_case", -110, 1226, 0, 70),
				put("L24_glasses_case", -170, 1680, 0, 60),
			]),
		],
		steam: set === 1 ? [[142, 600, 92]] : [],
	};
}
