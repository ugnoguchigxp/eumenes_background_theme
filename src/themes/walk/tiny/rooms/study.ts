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
import {
	bagged,
	boarded,
	booksOn,
	covered,
	curtained,
	lightOf,
	pile,
	sillless,
	slid,
	tabled,
} from "./built-in";

/** The low desk stands along the wall to the right, under the window: one sits on the floor at it. The room lies open to the left. */
const [LEFT, RIGHT, DROP] = [2350, 540, 380];
const WALLS = wallsOf("study");
/** The desk's edges, and where it begins and ends: one sits at the left one, and behind the other hangs the curtain. */
const [EDGE, BACK] = [320, 400];
const [NEAR, FAR] = [94, 1956];

/** The boards of the bookshelf, over its foot, and how high it is over each. */
const ROWS = [
	[78, 350],
	[448, 290],
	[758, 250],
	[1028, 230],
	[1278, 200],
] as const;

/** Notes half written, and what they are written with. */
function notes(random: () => number): Put[] {
	return [
		put("D12_ring_notebook", -188, 640, 0, 86),
		put("S10_ballpoint", -165, 588, 9.1, 3),
		put("D09_pencil", 92, 500, 0, 98),
		put("D10_eraser", 98, 660, 0, 72),
		put("S12_sticky_notes", 176, 560, 0, -12),
		put("D11_paper_clip", 82, 396, 0, 40),
		put("S11_binder_clip", 176, 420, 0, 30),
		put("S09_pencil_pot", 214, 780, 0),
		put("D09_pencil", 222, 785, 93.1, 0, { tilt: [0, 1, 0, -80] }),
		put("D09_pencil", 206, 772, 93, 0, { tilt: [0.2, 1, 0, -99] }),
		put("S10_ballpoint", 214, 796, 76, 0, { tilt: [0.5, 1, 0, -84] }),
		put("S30_calculator", -212, 1010, 0, 14),
		put("S23_pencil_sharpener", 214, 1010, 0, from(random, -40, 40)),
	];
}
/** A book laid open with the glasses on it, and tea that still steams. */
function reading(random: () => number): Put[] {
	return [
		...group([252, 660, 0], 54, [
			put("S07_book_open", 60, 160, 0, 34),
			put("D04_glasses_open", 20, 120, 16, 28, {
				tilt: [-0.4, -0.92, 0, 5.3],
			}),
		]),
		put("D16_coaster", -150, 900, 0, 20),
		put("D17_mug", -150, 900, 5.2, 168),
		...pile(random, 3, -200, 560, 80),
		put("S21_book_end", -192, 700, 0, 78),
		put("S13_bookmark", 136, 520, 0, 96),
		put("L25_glasses_cloth", -170, 1110, 0, 14),
		put("L24_glasses_case", 206, 1080, 0, 104),
	];
}
/** Papers in clips under the lamp. */
function papers(random: () => number): Put[] {
	return [
		...group([-180, 620, 0], 8, [
			put("S08_paper_stack", 0, 0, 0, 0),
			put("S11_binder_clip", -30, 101, 1, 180),
			put("S11_binder_clip", 34, 101, 1, 180),
		]),
		put("S08_paper_stack", -190, 900, 0, 24),
		put("S08_paper_sheet", 164, 520, 0.6, 82),
		put("D11_paper_clip", 78, 410, 0, 12),
		put("D11_paper_clip", 96, 640, 0, 100),
		put("S17_stapler", 112, 700, 0, 26),
		put("S18_tape_cutter", 224, 720, 0, 14),
		put("S15_fountain_pen", 92, 850, 0, 82),
		put("S16_ink_bottle", 158, 910, 0, 20),
		put("S14_ruler", -96, 1090, 0, 86),
		put("S19_paper_scissors", 170, 1030, 0, from(random, -20, 30)),
	];
}
/** At the far half of the desk: a screen with its keyboard, a laptop, or drawers with this and that. */
const far = (random: () => number): readonly Put[] =>
	oneOf(random, [
		[
			put("S28_monitor", 226, 1630, 0, -90),
			put("S25_keyboard", -186, 1548, 0, -90),
			put("S27_mouse_pad", -190, 1838, 0, -90),
			put("S26_mouse", -184, 1826, 2.6, -84),
		],
		[
			put("S24_laptop", 196, 1590, 0, -78),
			put("S29_tablet", -188, 1562, 0, 66),
			put("L17_smartphone", -140, 1792, 0, 16),
			put("L19_earphone_case", -172, 1910, 0, 30),
		],
		[
			put("S06_small_drawers", 232, 1560, 0, -88),
			put("S22_pen_case", 232, 1560, 236, 20),
			put("S20_file_box", 250, 1780, 0, -92),
			put("S20_file_box", 252, 1891, 0, -88),
			put("L23_desk_calendar", -200, 1500, 0, 74),
			put("L22_speaker", -210, 1840, 0, 30),
		],
	]);

export function study({ random, set }: Asked): Layout {
	const window = 1100;
	const reads = set === 1;
	return {
		left: LEFT,
		right: RIGHT,
		drop: DROP,
		high: 2400,
		wall: "plaster",
		floor: "oak",
		panes: [lightOf(window, 250, 0.7)],
		lamp:
			set === 2
				? { at: [150, 1060, 500], wide: 150, bright: 0.42, shines: "down" }
				: { at: [190, 1270, 500], wide: 150, bright: 0.42, shines: "down" },
		boards: [
			// Two of them side by side.
			...tabled("oak", [NEAR, 1024], [-EDGE, BACK], DROP),
			...tabled("oak", [1027, FAR], [-EDGE, BACK], DROP),
		],
		puts: [
			...boarded(WALLS, LEFT, RIGHT, DROP),
			...sillless(RIGHT, window, 250),
			...curtained(RIGHT, window + 24, 1370, 500),
			// A cushion to sit on, and what one leans back on or puts one's feet up on.
			put("L10_cushion", -610, 760, -DROP, 8),
			slid(NEAR, -DROP, false),
			bagged(NEAR, -DROP, false, {
				linen: "upholstery",
				"linen-pipe": "piping",
			}),
			bagged(FAR, -DROP, true, { linen: "box-cloth", "linen-pipe": "piping" }),
			put("S03_bookshelf", -2200, 1500, -DROP, 90),
			...[-374, 14].flatMap((x) =>
				ROWS.flatMap(([z, tall]) =>
					group(
						[-2200, 1500, 0],
						90,
						booksOn(random, x, x + 350, -30, z + 0.4 - DROP, tall),
					),
				),
			),
			put("S03_bookshelf", -2200, 660, -DROP, 90),
			put("L06_floor_lamp", -1500, 2360, -DROP),
			put("L09_ottoman", -1450, 1240, -DROP, 14),
			put("L14_magazine", -1450, 1240, 444 - DROP, 40),
			put("H08_ceiling_light", -1000, 1125, 2399 - DROP),
			put("L08_wall_picture", -2349, 1080, 1800 - DROP, 90),
			// The lamp on the desk bends over what one was at.
			put(
				"S05_desk_lamp",
				set === 2 ? 236 : 262,
				set === 2 ? 1230 : 1300,
				0,
				set === 2 ? -34 : -52,
			),
			...[notes, reading, papers][set]!(random),
			...far(random),
			...someOf(random, 2, [
				put("S13_bookmark", 100, 1168, 0, -3),
				oneOf(random, [
					put("L20_charging_cable", -190, 1292, 0, 90),
					put("S07_book_closed", -190, 1326, 0, 96, { as: covered(random) }),
				]),
				put("L21_usb_adapter", 96, 1350, 0, 40),
				put("D10_eraser", 100, 1282, 0, 110),
			]),
		],
		steam: reads ? [[-150, 900, 92]] : [],
	};
}
