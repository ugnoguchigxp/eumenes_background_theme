import {
	board,
	GATE,
	from,
	oneOf,
	put,
	wallsOf,
	type Asked,
	type Board,
	type Layout,
	type Put,
	type Season,
} from "../layout";

const [LEFT, RIGHT] = [2000, 2300];
/** The earth lies so far below the stones that one goes on. */
const EARTH = 46;
const HIGH = 2700;
const [START, END] = wallsOf("garden");
/** The boards before the window, from there on and so high. */
const [DECK, RISE] = [2100, 60];

const stone = (x: number, y: number, turn: number) =>
	put("G01_paving_stone", x, y, -59, turn);
/** Stones as they came to hand, laid with their broad sides to one another. */
const paving: readonly Put[] = [
	stone(-40, 60, 4),
	stone(58, 398, 187),
	stone(-66, 742, 176),
	stone(40, 1082, 8),
	stone(-30, 1424, 182),
	stone(52, 1764, -6),
	stone(-506, 230, 96),
	stone(-560, 1210, 14),
	stone(520, 610, 84),
	stone(560, 1500, 192),
];
/** What grows in the joints and beside the stones; `dew` hangs on it. */
function green(random: () => number, season: Season): Put[] {
	const winter = season === "winter";
	const out: Put[] = [];
	const grows = (x: number, y: number) => {
		const turn = from(random, 0, 360);
		const size = from(random, 0.85, 1.25);
		const kind = random();
		const more = { sways: "grown", size } as const;
		if (winter && kind < 0.55)
			out.push(
				put("G20_lawn_tuft", x, y, -EARTH + 14, turn, {
					...more,
					as: { blade: "straw" },
				}),
			);
		else if (kind < 0.42)
			out.push(
				put("P09_clover", x, y, -EARTH + 14, turn, { ...more, dewy: true }),
			);
		else out.push(put("G20_lawn_tuft", x, y, -EARTH + 14, turn, more));
		if (season === "spring" && kind < 0.2)
			out.push(
				put("G24_clover_flower", x + 20, y - 24, -EARTH + 14, turn, more),
			);
	};
	for (let y = 120; y < 1860; y += 78)
		for (const side of [-1, 1]) grows(side * from(random, 136, 300), y);
	for (let i = 0; i < 70; i++)
		grows(
			(random() < 0.5 ? -1 : 1) * from(random, 300, 1250),
			from(random, 0, 1980),
		);
	if (season === "autumn" || winter)
		for (let i = 0; i < (winter ? 7 : 22); i++) {
			const far = i > 5;
			const side = random() < 0.5 ? -1 : 1;
			out.push(
				put(
					"G26_fallen_leaves",
					side * (far ? from(random, 150, 1100) : from(random, 122, 190)),
					from(random, 160, 2000),
					far ? -EARTH + 24 : 0.4,
					from(random, 0, 360),
				),
			);
		}
	if (winter)
		for (const [x, y] of [
			[-420, 560],
			[640, 1080],
			[-900, 1500],
		] as const)
			out.push(put("G27_dry_grass", x, y, -EARTH + 8, 40 * y));
	return out;
}

/** An earthen pot beside one, and clover in its shade. */
const pots = (random: () => number): Put[] => [
	put("D26_pot_saucer", 176, 560, 0),
	put("D25_flower_pot", 176, 560, 8.4),
	put("G02_pot_soil", 176, 560, 127),
	put("G25_herb", 176, 560, 122, from(random, 0, 360), { sways: "grown" }),
	put("P09_clover", 104, 440, -18, 20, {
		dewy: true,
		sways: "grown",
		size: 1.25,
	}),
	put("P09_clover", -112, 610, -24, 140, {
		dewy: true,
		sways: "grown",
		size: 1.3,
	}),
	put("D25_flower_pot", -300, 1010, 0, 0, { tilt: [0.3, 1, 0, 0] }),
	put("G15_plant_label", 196, 596, 108, 12),
	put("G09_watering_can", 420, 1090, 0, 200),
];
/** A saucer that has been rained into, and a leaf that hangs over it. */
const saucer = (random: () => number): Put[] => [
	put("D26_pot_saucer", 150, 520, 0),
	put("G02_pot_soil", 150, 520, 14, 0, {
		as: { soil: "black-glass" },
		size: 0.88,
	}),
	put("P09_clover", 104, 604, -10, 80, {
		dewy: true,
		sways: "grown",
		size: 1.35,
	}),
	put("P09_clover", 212, 606, -20, 200, {
		dewy: true,
		sways: "grown",
		size: 1.3,
	}),
	put("P09_clover", -92, 470, -26, 300, {
		dewy: true,
		sways: "grown",
		size: 1.2,
	}),
	put("G16_planter", -300, 900, 0, 84),
	...[-200, 0, 200].map((at) =>
		put("G25_herb", -300 + 0.1 * at, 900 + at, 150, from(random, 0, 360), {
			sways: "grown",
		}),
	),
	put("G12_trowel", 160, 960, 0, 30),
	put("G14_garden_gloves", 330, 1180, 0, 40),
];
/** The hose lies coiled, and pegs have fallen from the line. */
const hose = (random: () => number): Put[] => [
	put("D28_garden_hose", -350, 700, 0, 100),
	put("G10_hose_nozzle", 146, 560, 0, 60),
	put("D27_clothespin", 92, 420, 0, 74),
	put("D27_clothespin", -84, 960, 0, 118),
	put("D27_clothespin", 128, 806, 0, 160),
	put("G18_laundry_basket", 390, 1010, 0, 74),
	put("G17_bucket", -250, 1240, 0, from(random, -40, 30)),
	put("G13_garden_shears", 170, 1290, 0, 20),
	put("P09_clover", 100, 690, -18, 200, {
		dewy: true,
		sways: "grown",
		size: 1.2,
	}),
];

/** Towels on the rack, high over the way. */
const washing = [-760, -330, 420, 800].map((x, i) =>
	put("G08_towel", x, 1526 + (i % 2) * 176, 1503, 0, { sways: "hung" }),
);

/** What is left of a fence of boards from `y` on: like G07_fence, as long as is wanted. */
const fence = (x: number, y: number, to: number): Board[] =>
	[120, 350, 580].map((z) =>
		board("oak", [x - 11, y, z - EARTH], [x + 11, to, z + 200 - EARTH], {
			edge: 2,
			along: "y",
		}),
	);

export function garden({ random, set, season, out }: Asked): Layout {
	const earth = [-1020, -510, 0, 510, 1020].flatMap((x) =>
		[160, 670, 1180, 1690].map((y) =>
			put("G02_bed_soil", x, y, -EARTH, 90 * (y % 4)),
		),
	);
	const drop = EARTH + 2;
	const gate = out.kind === "gate";
	const roof = gate ? RISE + GATE : HIGH - drop;
	return {
		left: LEFT,
		right: RIGHT,
		drop,
		high: HIGH,
		wall: "stucco",
		floor: "soil",
		open: true,
		panes: [],
		// The one beside the door.
		lamp: {
			at: [620, 2230, roof - 118],
			wide: 150,
			bright: 1.6,
			shines: "round",
		},
		boards: [
			// Under the eaves the ground is laid out to the house.
			board("grout", [-1100, DECK + 40, -EARTH], [1400, END, -0.2], {
				edge: 5,
			}),
			board("grout", [-700, START, -EARTH], [900, START + 60, -0.2], {
				edge: 5,
			}),
			// Boards to go out on, on beams.
			...[0, 1].map((i) =>
				board(
					"oak",
					[-1000, DECK + i * 122, RISE - 22],
					[1360, DECK + 118 + i * 122, RISE],
					{ edge: 3, along: "x" },
				),
			),
			...[-960, -300, 360, 1290].map((x) =>
				board("oak", [x, DECK + 10, -0.2], [x + 40, END, RISE - 22], {
					along: "y",
				}),
			),
			board("oak", [-1000, DECK + 4, 4], [1360, DECK + 10, RISE - 22], {
				along: "x",
			}),
			...[-LEFT + 40, RIGHT - 40].flatMap((x) => fence(x, 1704, END)),
		],
		puts: [
			...earth,
			...paving,
			put("E30_threshold_ramp", 0, DECK - 100, 0),
			...green(random, season),
			...[-LEFT + 40, RIGHT - 40].map((x) =>
				put("G07_fence", x, 805, -EARTH, x < 0 ? 90 : -90),
			),
			put("G03_drying_rack", 60, 1610, 0, 0, { as: { steel: "alu" } }),
			...washing,
			put("G19_pinch_hanger", 60, 1434, 1513, 90, {
				sways: "hung",
				as: { steel: "alu" },
			}),
			put("E06_entry_light", 620, 2230, roof),
			put("G04_outdoor_tap", 1560, 1940, -EARTH, -150),
			put("G11_hose_reel", 1420, 1480, -EARTH, -60),
			put("G05_garden_bench", -1300, 1500, -EARTH, 72),
			put("G06_plant_stand", -640, 2220, RISE),
			put("L31_house_plant", -640, 2220, RISE + 160.2, 0, { sways: "grown" }),
			put("G16_planter", 1300, 900, -EARTH, 80),
			...(!gate
				? [put("P10_slippers", 330, 2230, RISE, 20)]
				: [
						put(
							oneOf(random, ["G17_bucket", "G09_watering_can"]),
							480,
							2220,
							RISE,
						),
					]),
			...[pots, saucer, hose][set]!(random),
		],
		steam: [],
	};
}
