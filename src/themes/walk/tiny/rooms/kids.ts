import type { ThingName } from "../../../../parts/household/load";
import {
	from,
	group,
	put,
	someOf,
	type Asked,
	type Board,
	type Layout,
	type Put,
} from "../layout";
import { boarded, curtained, legged, lightOf, sillless } from "./built-in";

const [LEFT, RIGHT] = [2000, 1750];
/** How far the mats' faces lie over the floor: one walks on them. */
const MAT = 16.2;

const cube = (x: number, y: number, z = 0, turn = 0, more?: Partial<Put>) =>
	put("D05_block_cube", x, y, z, turn, more);
const plank = (x: number, y: number, z = 0, turn = 0, more?: Partial<Put>) =>
	put("D05_block_plank", x, y, z, turn, more);

/** The wooden train beside one's shoulder, and a tower that is not done yet. */
function trainAndTower(random: () => number): Put[] {
	return [
		put("D06_wooden_train", 128, 470, 0, 62),
		...group([-190, 800, 0], 14, [
			plank(0, 0, 0, 90),
			plank(44, 0, 0, 90),
			cube(-2, -18, 20, 6),
			cube(46, 20, 20, -8),
			plank(22, 0, 60, 4),
			cube(18, 2, 80, 20),
			cube(24, -2, 120, -7),
			plank(21, 0, 160, 96),
		]),
		cube(94, 860, 0, 22),
		cube(150, 905, 0, -16),
		plank(-106, 1130, 0, 34),
		cube(-150, 1190, 0, 8),
		put("C06_rabbit", 330, 1180, 0, -24),
		put("C07_toy_car", -120, 330, 0, 70 + from(random, -14, 14)),
		put("C08_ball", 420, 760),
		put("C12_stacking_cups", -390, 1120),
	];
}
/** Picture books by the window: one lies open, one on its face, and the rabbit listens. */
function books(random: () => number): Put[] {
	return [
		put("D08_picture_book_open", 224, 620, 0, 74),
		put("D08_picture_book_facedown", -238, 930, 0, 104),
		put("D08_picture_book_closed", -200, 460, 0, 24),
		put("D08_picture_book_closed", -206, 456, 10.4, 8, {
			as: { "print-blue": "print-orange", memo: "card" },
		}),
		put("C06_rabbit", 260, 1010, 0, 12),
		put("C05_low_chair", 640, 900, 0, -58),
		put("L10_cushion", -600, 1190, 0, 30),
		put("C21_paper_crane", 150, 1330, 0, 30 + from(random, -20, 20)),
		cube(-104, 1180, 0, 30),
	];
}
/** A flower half drawn, and the crayons out of their box. */
function drawing(random: () => number): Put[] {
	const box = group([222, 760, 0], 78, [
		put("C16_crayon_box", 0, 0, 0),
		...[-4.5, -3.5, -1.5, -0.5, 0.5, 2.5, 4.5].map((k, i) =>
			put("D07_crayon", 11.3 * k, 0, 5.1, 90, {
				as: {
					wax: (["print-orange", "yarn", "memo", "hanky"] as const)[i % 4]!,
				},
			}),
		),
	]);
	return [
		put("C15_drawing_paper", -212, 640, 0, 82),
		...box,
		put("D07_crayon", 78, 520, 0, 74),
		put("D07_crayon", -176, 700, 1.4, 24, { as: { wax: "yarn" } }),
		put("D07_crayon", 96, 1010, 0, 118, { as: { wax: "hanky" } }),
		put("C20_glue_stick", -92, 960, 0),
		put("C19_palette", 230, 1130, 0, 100),
		put("C17_paint_tube", 98, 1210, 0, 30),
		put("C17_paint_tube", 128, 1262, 0, 82),
		put("C18_paint_brush", 82, 1130, 0, 12),
		put("C21_paper_crane", -180, 1160, 0, from(random, 0, 60)),
	];
}
/** What may lie about besides, as far off the way as that. */
const toys: readonly (readonly [ThingName, number])[] = [
	["C09_shape_puzzle", 128],
	["C10_marbles", 40],
	["C11_spinning_top", 48],
	["C13_dice", 42],
	["C14_kendama", 90],
	["C07_toy_car", 66],
];

/** The shelf that one goes on under, with boxes and books on it. */
const shelf = legged("beech", 520, 640, 330, 178, 640);

export function kids({ random, set, out }: Asked): Layout {
	const window = 1120;
	const low = out === "low";
	const boards: Board[] = low ? shelf : [];
	const mats = [-1200, 0, 1200].flatMap((x) =>
		[506, 1706].map((y) => put("C01_play_mat", x, y, -MAT, 0, { cut: true })),
	);
	return {
		left: LEFT,
		right: RIGHT,
		drop: 18,
		high: 2400,
		wall: "plaster",
		floor: "oak",
		way: "white-paint",
		tread: "oak",
		panes: [lightOf(window, 700)],
		lamp: { at: [-100, 1000, 2250], wide: 480, bright: 2.4, shines: "down" },
		boards,
		puts: [
			...boarded(LEFT, RIGHT, 18),
			...mats,
			...sillless(RIGHT, window, 700),
			...curtained(RIGHT, window, 2010),
			put("C02_toy_box", -860, 1690, 0, 62, {
				swing: {},
				as: { oak: "beech", "oak-in": "beech" },
			}),
			put("C03_book_rack", 1240, 2110, 0),
			...[-240, -20, 210].flatMap((x, i) =>
				[0, 1].map((step) =>
					put(
						"D08_picture_book_closed",
						1240 + x,
						2005 + step * 88,
						168.8 + step * 150,
						0,
						{
							tilt: [1, 0, 0, 76],
							as: [
								{},
								{
									"print-blue": "print-orange",
									"print-green": "memo",
								} as const,
								{ "print-blue": "print-green", "print-green": "card" } as const,
							][(i + step) % 3]!,
						},
					),
				),
			),
			put("S01_writing_desk", -1690, 720, -18, 90),
			put("S02_side_desk", -1690, 1520, -18, 90),
			put("L23_desk_calendar", -1560, 420, 702, 60),
			put("S09_pencil_pot", -1500, 1130, 702),
			put("C04_low_table", -1040, 760, 0, 8),
			put("C05_low_chair", -610, 720, 0, -76),
			put("C22_school_bag", 900, 1690, 0, -28),
			put("H08_ceiling_light", -100, 1000, 2381),
			put("H09_socket", -900, 2343, 230),
			put("L07_wall_clock", 760, 2343, 1560),
			...(low
				? [
						put("C06_rabbit", 420, 2190, 640, 18),
						put("C08_ball", -330, 2200, 640),
						put("C12_stacking_cups", 40, 2170, 640),
						...[-440, -170, 110, 390].map((x) =>
							put("L16_pouch", x, 2180, 196, x),
						),
					]
				: []),
			...[trainAndTower, books, drawing][set]!(random),
			...someOf(random, 3, toys).map(([file, half], i) =>
				put(
					file,
					(i % 2 ? 1 : -1) * (66 + half + from(random, 0, 60)),
					1480 + i * 150,
					0,
					from(random, 0, 360),
				),
			),
		],
		steam: [],
	};
}
