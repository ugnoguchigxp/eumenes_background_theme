import {
	board,
	from,
	oneOf,
	put,
	type Asked,
	type Layout,
	type Put,
} from "../layout";
import { across } from "../kinds";
import { boarded } from "./built-in";

/** It runs across the way, from a wall without a door to a narrow window at its other end. */
const [LEFT, RIGHT] = [1300, 2300];
/** The window's sides and its height. */
const PANE = { from: 190, to: 670, low: 900, high: 2000 } as const;

/** What has its place there, or is on its way to another room. */
const things: readonly ((random: () => number) => Put[])[] = [
	() => [
		put("G18_laundry_basket", 1900, 560, 0, 80),
		put("K07_dish_towel_folded", 1880, 560, 60, 30),
	],
	(random) => [
		put("L15_magazine_rack", 1820, 640, 0, 6),
		put("C08_ball", 1240, from(random, 180, 260)),
	],
	(random) => [
		put("G06_plant_stand", 2080, 430, 0),
		put("L31_house_plant", 2080, 430, 160.2, from(random, 0, 360)),
		put("C07_toy_car", 1190, 640, 0, 200),
	],
];

export function hall({ random, set }: Asked): Layout {
	const deep = across.on;
	const { from: near, to: far, low, high } = PANE;
	const side = (y: number) =>
		board(
			"white-paint",
			[RIGHT - 16, y, low - 40],
			[RIGHT + 60, y + 40, high + 40],
			{
				along: "z",
			},
		);
	return {
		left: LEFT,
		right: RIGHT,
		drop: 0,
		high: 2400,
		wall: "plaster",
		floor: "oak",
		panes: [{ wall: "right", ...PANE, bars: 0, clear: 0.7 }],
		lamp: { at: [264, 430, 2250], wide: 400, bright: 1.2, shines: "down" },
		boards: [
			board("frosted", [RIGHT + 30, near, low], [RIGHT + 36, far, high]),
			side(near - 40),
			side(far),
			...[low - 40, high].map((z) =>
				board("white-paint", [RIGHT - 16, near, z], [RIGHT + 60, far, z + 40], {
					along: "y",
				}),
			),
		],
		puts: [
			...boarded([0, deep], LEFT, RIGHT, 0),
			put("H08_ceiling_light", 264, 430, 2399),
			put("H09_socket", 1140, deep, 230),
			put("L08_wall_picture", 1500, deep, oneOf(random, [1480, 1540])),
			put("L08_wall_picture", 940, 0, 1500, 180),
			put("H10_wall_switch", 580, 0, 1200, 180),
			...things[set]!(random),
		],
		steam: [],
	};
}
