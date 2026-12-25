/** How the teacher who is never angry (../play/tales/on-one-foot.json) is heard. */
import tale from "../play/tales/on-one-foot.json" with { type: "json" };
import { courtyard, dusk, fallOn, klezmer } from "./common";
import { music, once } from "./kinds";
import { taleScore } from "./tale";

const folk =
	"instrumental, klezmer trio, clarinet, accordion and plucked double bass, clear melody, acoustic, comic, no vocals";
export const onOneFoot = taleScore("on-one-foot", tale, {
	walks: ["mud-village", "earth"],
	sounds: {
		dusk,
		courtyard,
		coins: once(
			"銀貨の袋",
			"A bag full of coins shaken and dropped",
			1.6,
			-21,
			{ above: 200, takes: 3 },
		),
		washing: once(
			"頭を洗う",
			"Someone splashing water on their face over a sink",
			2.6,
			-25,
			{ above: 150 },
		),
		pound: once(
			"扉をどんどんたたく",
			"A fist pounding on a wooden door",
			1.6,
			-20,
		),
		stick: once(
			"物差しで追い払う",
			"A wooden stick hitting a wooden table once",
			0.9,
			-18,
			{ takes: 3 },
		),
		boing: once("片足で立つ", "A rubbery spring wobbling, boing", 1.8, -24, {
			above: 100,
			takes: 3,
		}),
		books: once(
			"何十冊もの本",
			"A tall pile of heavy books falling on the floor",
			2.2,
			-19,
			{ takes: 3 },
		),
		grass: fallOn.grass,
		gasp: klezmer.gasp,
		lose: klezmer.lose,
		glad: klezmer.glad,
		"music-bet": music(
			"BGM（怒らせる賭け）",
			`${folk}, a sly bet, sneaking and pestering, the same question again and again`,
			101,
			108,
		),
		"music-first": music(
			"BGM（厳しい先生）",
			`${folk}, stern stomping steps, short and grumpy`,
			46,
			120,
		),
		"music-second": music(
			"BGM（一行の教え）",
			"instrumental, warm and gentle, clarinet, accordion and soft strings, quiet wisdom with a smile, no vocals",
			60,
			80,
		),
	},
	scenes: {
		bet: { around: ["dusk-1"], music: ["music-bet-1"] },
		first: { around: ["courtyard-1"], music: ["music-first-1"] },
		second: { around: ["courtyard-1"], music: ["music-second-1"] },
	},
	deeds: [
		["「怒らせたら", "coins-3", 2.8],
		["「ねらったのは", "washing-2", 4.4],
		["「ねらったのは", "pound-1", 6.8],
		["「ヒレルは、バビ", "gasp-1", 2.2],
		["「男は、しばらく", "washing-2", 4],
		["bet startle joker down", "grass-1", 0.35],
		["「あんたのせいで", "coins-2", 3.5],
		["「怒ったのは", "lose-1", 2.5],
		["「片足で立っていると", "boing-1", 2.6],
		["「帰れ！", "stick-1", 0.6],
		["「原文によれば", "stick-3", 2.8],
		["second startle man back", "gasp-2"],
		["「何十冊が", "glad-1", 5.4],
		["second startle man down", "grass-2", 0.35],
		["「その説明が", "books-1", 2.6],
	],
});
