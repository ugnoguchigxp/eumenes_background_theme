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
import { boarded, shelved } from "./built-in";

/** One walks over the low table before the sofa, and over the one next to it. */
const [LEFT, RIGHT, DROP] = [1500, 2010, 380];
const [NEAR, FAR] = [-340, 360];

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
	put("L25_glasses_cloth", -210, 1180, 0, 20),
];

export function living({ random, set, out }: Asked): Layout {
	const window = 1000;
	const shelf = out === "shelf";
	const shelves = shelf
		? shelved(random, { left: LEFT, right: RIGHT, drop: DROP }, 1300)
		: undefined;
	const deep = shelf ? 236 : 0;
	/** The floor lamp stands behind the sofa, before the shelves if there are any. */
	const floor = shelf ? 1870 : 1960;
	return {
		left: LEFT,
		right: RIGHT,
		drop: DROP,
		high: 2400,
		wall: "plaster",
		floor: "oak",
		way: shelf ? "oak" : "white-paint",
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
			at: [-1010, floor, 1500 - DROP],
			wide: 440,
			bright: 1.6,
			shines: "round",
		},
		boards: [
			board("walnut", [NEAR, START, -30], [FAR, 1384, 0], {
				edge: 5,
				along: "y",
			}),
			board("oak", [NEAR + 40, 1392, -34], [FAR - 20, END - deep, 0], {
				edge: 5,
				along: "y",
			}),
			...[1340, 1430].map((y) =>
				board("walnut", [FAR - 70, y, -DROP + 15], [FAR - 30, y + 40, -30], {
					along: "z",
				}),
			),
			...(shelves?.boards ?? [
				// The frame of the hatch, and the ledge of it.
				board("oak", [-292, END - 30, 0], [-260, END + 4, 502]),
				board("oak", [260, END - 30, 0], [292, END + 4, 502]),
				board("oak", [-292, END - 32, 470], [292, END + 4, 502]),
			]),
		],
		puts: [
			...boarded(LEFT, RIGHT, DROP + 0.4),
			...(shelves?.puts ?? []),
			put("H06_french_window", RIGHT + 50, window, -DROP, -90),
			...[830, 1418].map((y, i) =>
				put("H07_curtain_rail", RIGHT - 62 - i, y, 2150 - DROP, -90),
			),
			...[340, 1900].map((y) =>
				put("P04_sheer_curtain", RIGHT - 62, y, 2115 - DROP, -90, {
					sways: "hung",
				}),
			),
			put("L05_rug", 104, 774, -DROP, 90),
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
			put("L06_floor_lamp", -1010, floor, -DROP),
			// A second table, as high as the one that one walks on.
			put("L01_coffee_table", 1010, 560, -DROP, 0),
			put("L14_magazine", 900, 460, 0, 24),
			put("L28_candle", 840, 740, 0),
			put("L15_magazine_rack", 912, 1254, -DROP, 60),
			put("H11_air_conditioner", 760, 2343, 1980 - DROP),
			...(shelf
				? []
				: [
						put("L02_side_table", -676, 2080, -DROP),
						put(
							"E20_photo_frame",
							-676,
							2080,
							520 - DROP,
							from(random, -24, 10),
						),
						put("L03_tv_stand", 1124, 2130, -DROP),
						put("L04_television", 1124, 2140, 420 - DROP),
						put("L22_speaker", 470, 2100, 420 - DROP, 10),
						put("L29_game_console", 1700, 2050, 420 - DROP, 6),
						put("L08_wall_picture", -640, 2343, 1200),
						put("L07_wall_clock", 0, 2343, 900),
						put("L28_candle", -230, 2300, 502),
					]),
			...[knitting, reading, remote][set]!(random),
			...someOf(random, 3, [
				put("L23_desk_calendar", 236, 1560, 0, -40),
				put("L28_candle", -170, 1620, 0),
				put("C21_paper_crane", 170, 1760, 0, 60),
				put("L14_magazine", -222, 1800, 0, 76),
				put("E19_bud_vase", 230, 1960, 0),
				put("E23_wallet", 140, 1480, 0, 20),
				put("E22_card_case", -110, 1470, 0, 70),
				put("L24_glasses_case", -170, 2030, 0, 60),
			]),
		],
		steam: set === 1 ? [[142, 600, 92]] : [],
	};
}
