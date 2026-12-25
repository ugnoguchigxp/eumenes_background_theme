/** How the firm that began at a table with free refills (../play/tales/coffee-refills.json) is heard. */
import tale from "../play/tales/coffee-refills.json" with { type: "json" };
import { cash, fallOn, modern, tick } from "./common";
import { around, music, once } from "./kinds";
import { taleScore } from "./tale";

const diner =
	"instrumental, warm 1990s American diner jazz, electric piano, upright bass, brushes and guitar, clear melody, no vocals";
export const coffeeRefills = taleScore("coffee-refills", tale, {
	sounds: {
		diner: around(
			"ファミリーレストラン",
			"A small diner with cups and plates clinking softly and a coffee machine",
			-37,
		),
		night: around(
			"夜のファミリーレストラン",
			"A nearly empty diner at night with a humming refrigerator",
			-38,
		),
		pour: once(
			"コーヒーを注ぐ",
			"Hot coffee poured from a pot into a cup",
			2.4,
			-21,
			{ above: 150, takes: 3 },
		),
		dishes: once(
			"皿洗い",
			"Dishes and cutlery clattering in a kitchen sink with running water",
			2.8,
			-25,
			{ above: 150 },
		),
		roll: once(
			"紙が転がる",
			"A roll of paper unrolling quickly across the floor",
			1.8,
			-23,
			{ above: 150 },
		),
		pulse: once(
			"命が延びる",
			"A hospital heart monitor beeping slowly",
			3,
			-27,
			{ above: 200 },
		),
		wood: fallOn.wood,
		cash,
		tick,
		gasp: modern.gasp,
		lose: modern.lose,
		glad: modern.glad,
		end: modern.end,
		"music-booth": music(
			"BGM（隅の席）",
			`${diner}, relaxed and playful, three friends with a big plan`,
			95,
			104,
		),
		"music-failure": music(
			"BGM（あと三十日）",
			`${diner}, nervous and comic, sneaking bass, trouble and more trouble`,
			67,
			120,
		),
		"music-later": music(
			"BGM（三十年後）",
			`${diner}, proud and warm, a little tired, gentle humour`,
			66,
			92,
		),
	},
	scenes: {
		booth: { around: ["diner-1"], music: ["music-booth-1"] },
		failure: { around: ["night-2"], music: ["music-failure-1"] },
		later: { around: ["diner-1"], music: ["music-later-1"] },
	},
	deeds: [
		["「聞こえてますよ", "gasp-1"],
		["「しかも、フアン", "dishes-2", 7.4],
		["「おかわり、いかが", "pour-1", 1.5],
		["「正直、分からない", "gasp-2", 4.6],
		["「会社の名前にも", "roll-1", 5.2],
		["failure startle chris down", "wood-1", 0.35],
		["「売れない", "lose-2", 1.3],
		["「助けてくれた", "cash-1", 7.4],
		["「フアンさんは、あれで", "pulse-1", 0.8],
		["「うちの会社は", "tick-1", 3.3],
		["「つぶれませんでした", "glad-1", 5.9],
		["later startle waiter-later down", "wood-2", 0.35],
		["「即答", "gasp-1", 0.9],
		["pickUp waiter-later mug", "pour-2", 0.6],
		["「それは、何杯でも", "end-2", 1.6],
	],
});
