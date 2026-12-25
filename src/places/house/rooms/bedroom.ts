import {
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
import { boarded, curtained, lightOf, sillless } from "./built-in";

const [LEFT, RIGHT] = [2050, 1870];
const WALLS = wallsOf("bedroom");

/** The bed along the way to the left: its edge at `x`, its foot at `y`. The sheet hangs over the edge. */
function bed(x: number, y: number): Put[] {
	const [middle, long] = [x - 700, y + 975];
	return [
		put("B01_bed_frame", middle, long),
		put("B02_mattress", middle, long, 250),
		// (Its edge hangs down outside the sheet's.)
		put("B08_duvet", middle + 42, long - 240, 471),
		put("B07_pillow", middle - 350, long + 734, 470, 2),
		put("B07_pillow", middle + 342, long + 734, 470, -3),
		...[-470, 470].map((at) =>
			put("P01_bed_sheet", x, long + at, 470, 90, { sways: "hung" }),
		),
	];
}
/** A chair with a shirt hung over its back. */
const chair = (x: number, y: number, turn: number): readonly Put[] =>
	group([x, y, 0], turn, [
		put("S04_chair", 0, 0),
		put("P02_shirt", 0, 168, 999, 0, { sways: "hung" }),
	]);
/** What may lie on the chest and stick out over its edge. */
const toilet = [
	"B11_pyjamas",
	"B19_jewel_box",
	"B18_perfume",
	"B14_hand_cream",
	"B15_hair_brush",
	"B17_hair_clip",
	"L28_candle",
	"E19_bud_vase",
] as const;

/** The hem of the sheet beside one's head, and the lamp by the pillow ahead. */
function sheetAndLamp(random: () => number): Put[] {
	return [
		...bed(-95, 190),
		...chair(690, 700, -104),
		put("B20_ring", 88, 610, 0, 30),
		put("P10_slippers", 215, 1330, 0, 196 + from(random, -10, 10)),
		...(random() < 0.5
			? [put("B10_socks", 300, 470, 0, 40)]
			: [put("B12_eye_mask", 250, 420, 0, 24)]),
	];
}
/** A folded handkerchief with a pair of glasses on it, put down by the bed for the night. */
function glasses(random: () => number): Put[] {
	return [
		...bed(-330, 260),
		...chair(1010, 1160, -70),
		put("D03_handkerchief", 168, 560, 0, 24),
		put("D04_glasses_folded", 172, 556, 7.2, 12),
		put("S07_book_closed", -205, 940, 0, 74),
		put("S13_bookmark", -196, 940, 28.2, 66),
		put("P10_slippers", 250, 1480, 0, 172 + from(random, -12, 12)),
		put(oneOf(random, ["B14_hand_cream", "L24_glasses_case"]), 200, 960, 0, 60),
	];
}
/** The sewing basket stands open: reels, buttons and pins are out for a shirt that hangs over the chair. */
function sewing(random: () => number): Put[] {
	const button = (x: number, y: number, turn = 0) =>
		put("D01_button", x, y, 0, turn);
	return [
		...bed(-420, 330),
		...chair(560, 1040, -118),
		put("P03_basket", 232, 560, 0, 78),
		put("D02_thread_spool", 214, 500, 9, 20),
		put("D02_thread_spool", 262, 590, 9, 120, {
			as: { "spool-thread": "cushion-red" },
		}),
		put("D02_thread_spool", 208, 600, 9, 220, {
			as: { "spool-thread": "paper" },
		}),
		put("D02_thread_spool", -104, 470, 0, 60),
		put("D02_thread_spool", 104, 806, 0, 200, {
			as: { "spool-thread": "yarn" },
		}),
		button(74, 402),
		button(92, 416, 40),
		button(83, 440, 90),
		button(-76, 545, 10),
		button(-90, 700, 70),
		put("B21_thread_snips", -122, 620, 0, 62),
		put("B22_pincushion", -132, 780, 0),
		put("B23_pin", -140, 764, 38, 0, { tilt: [1, 0.3, 0, 24] }),
		put("B23_pin", -118, 772, 36, 0, { tilt: [0.2, 1, 0, 26] }),
		put("B25_tape_measure", 128, 980, 0, 200),
		put("B24_thimble", 78, 640, 0),
		...(random() < 0.5 ? [put("B16_hair_tie", 104, 1160, 0)] : []),
	];
}

export function bedroom({ random, set, into }: Asked): Layout {
	const window = 1230;
	return {
		left: LEFT,
		right: RIGHT,
		drop: 0,
		high: 2400,
		wall: "plaster",
		floor: "oak",
		panes: [
			lightOf(window, 840),
			// The french window that one came in by.
			...(into.kind === "window"
				? [
						{
							wall: "start",
							from: into.from + 30,
							to: into.to - 30,
							low: 0,
							high: 1970,
							bars: 1,
							clear: 0.9,
							door: true,
						} as const,
					]
				: []),
		],
		lamp: { at: [650, 2160, 712], wide: 200, bright: 0.42, shines: "round" },
		boards: [],
		puts: [
			...boarded(WALLS, LEFT, RIGHT, 0),
			...sillless(RIGHT, window, 840),
			...curtained(RIGHT, window, 2130),
			put("B03_night_table", 690, 2110, 0),
			put("B04_bedside_lamp", 650, 2160, 474),
			put("B13_alarm_clock", 780, 2020, 474, from(random, -18, 14)),
			put("P03_basket", 690, 2090, 138),
			put("B05_chest", 1330, 2090, 0),
			...someOf(random, 3, toilet).map((file, i) =>
				put(file, 1070 + i * 205, 1960, 766, from(random, -20, 20)),
			),
			put("B06_coat_rack", 1240, 400, 0, -78),
			...[-120, 0, 260].map((at) =>
				put("B09_hanger", 1240 + 0.21 * at, 400 - 0.98 * at, 1607.6, 12),
			),
			put("H08_ceiling_light", 0, 1125, 2399),
			put("H11_air_conditioner", -900, 2343, 1980),
			put("H10_wall_switch", 700, 2343, 1200),
			put("L08_wall_picture", 960, 2343, 1480),
			...[sheetAndLamp, glasses, sewing][set]!(random),
		],
		steam: [],
	};
}
