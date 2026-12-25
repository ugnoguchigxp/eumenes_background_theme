/** How a magnet turns that nobody sees (../play/tales/tesla-at-sunset.json) is heard. */
import tale from "../play/tales/tesla-at-sunset.json" with { type: "json" };
import {
	cash,
	courtyard,
	door,
	evening,
	fallOn,
	hall,
	oldtime,
} from "./common";
import { music, once } from "./kinds";
import { taleScore } from "./tale";

const salon =
	"instrumental, 1880s Central European salon, piano, violin, clarinet and double bass, clear melody, acoustic, no vocals";
export const teslaAtSunset = taleScore("tesla-at-sunset", tale, {
	walks: ["garden-pond", "old-house"],
	sounds: {
		courtyard,
		evening,
		hall,
		book: once("厚い本を閉じる", "A thick heavy book slammed shut", 0.9, -20, {
			takes: 3,
		}),
		sparks: once("火花", "Electric sparks crackling and buzzing", 2, -23, {
			above: 200,
		}),
		crack: once(
			"ひらめき",
			"One short sharp thunderclap, very close",
			2.4,
			-19,
			{ above: 40, takes: 3 },
		),
		drawing: once(
			"砂に図を描く",
			"A stick scratching lines in sand",
			2.6,
			-25,
			{ above: 150, takes: 3 },
		),
		motor: once(
			"見えないモーター",
			"An electric motor starting up and humming",
			3.6,
			-25,
			{ takes: 3 },
		),
		clap: once("一人だけの拍手", "One person clapping slowly", 2.4, -21, {
			above: 150,
			takes: 3,
		}),
		grass: fallOn.grass,
		stone: fallOn.stone,
		cash,
		door,
		gasp: oldtime.gasp,
		lose: oldtime.lose,
		"music-lecture": music(
			"BGM（やめられない性格）",
			`${salon}, eager and stubborn, always one step further, comic`,
			66,
			112,
		),
		"music-park": music(
			"BGM（夕日の公園）",
			`${salon}, slow walk at sunset, poetic, then turning round and round with joy`,
			90,
			88,
		),
		"music-joke": music(
			"BGM（五万ドルの冗談）",
			`${salon}, brisk factory work, hurried and proud`,
			42,
			132,
		),
		"music-proof": music(
			"BGM（回っている）",
			`${salon}, bright waltz turning smoothly, proud and warm`,
			44,
			120,
		),
	},
	scenes: {
		lecture: { around: ["courtyard-1"], music: ["music-lecture-1"] },
		park: { around: ["evening-1"], music: ["music-park-1"] },
		joke: { around: ["hall-1"], music: ["music-joke-1"] },
		proof: { around: ["courtyard-1"], music: ["music-proof-1"] },
	},
	deeds: [
		["「ある作家の", "book-1", 9.9],
		["「その彼が、授業", "sparks-1", 2],
		["「それは、永久機関", "lose-1", 3.7],
		["park startle tesla", "crack-1"],
		["「どうした。虫", "gasp-1", 2.3],
		["「テスラは、砂に", "drawing-1", 0.8],
		["「止めて、逆へ", "motor-1", 2.2],
		["park startle szigeti down", "grass-1", 0.35],
		["「……拍手、した", "clap-1", 2.9],
		["「この仕事を仕上げ", "cash-1", 3.6],
		["「あれは、冗談", "gasp-2", 2.1],
		["joke walk tesla", "door-1", 1.6],
		["proof startle professor", "stone-1", 0.35],
		["「火花の出ない", "motor-2", 1.4],
	],
});
