/** How the cheque for a company that is none yet (../play/tales/check-for-no-company.json) is heard. */
import tale from "../play/tales/check-for-no-company.json" with { type: "json" };
import {
	cash,
	fallOn,
	garden,
	hall,
	modern,
	pen,
	rimshot,
	tick,
	typing,
	wrong,
} from "./common";
import { around, music, once } from "./kinds";
import { taleScore } from "./tale";

const jazz =
	"instrumental, light comic jazz, vibraphone, upright bass, brushes and piano, clear melody, no vocals";
export const checkForNoCompany = taleScore("check-for-no-company", tale, {
	walks: ["temple-veranda", "front-steps"],
	sounds: {
		garden,
		hall,
		home: around(
			"夜の家",
			"A quiet living room in the evening with a clock ticking softly",
			-39,
		),
		rub: once(
			"背中をさする",
			"A hand rubbing cloth back and forth quickly",
			1.6,
			-21,
			{ above: 200, takes: 3 },
		),
		car: once(
			"車で行ってしまう",
			"A car starting and driving away quickly",
			3.4,
			-26,
		),
		stamp: once(
			"はんこを押す",
			"A heavy rubber stamp thumped once on a desk",
			0.9,
			-19,
			{ takes: 3 },
		),
		drawer: once(
			"引き出しを開ける",
			"A wooden desk drawer sliding open",
			1.6,
			-21,
		),
		wood: fallOn.wood,
		typing,
		wrong,
		pen,
		cash,
		tick,
		rimshot,
		gasp: modern.gasp,
		lose: modern.lose,
		glad: modern.glad,
		"music-name": music(
			"BGM（名前）",
			`${jazz}, clever and curious, two students with an odd idea, bouncing`,
			52,
			116,
		),
		"music-porch": music(
			"BGM（玄関先の小切手）",
			`${jazz}, hurried and excited, always in a rush`,
			48,
			138,
		),
		"music-bank": music(
			"BGM（銀行の窓口）",
			"instrumental, deadpan comic waltz, pizzicato strings and bassoon, very polite and dry, short phrases with pauses, no vocals",
			59,
			96,
		),
		"music-waiting": music(
			"BGM（引き出しの小切手）",
			`${jazz}, cheerful and growing bigger and bigger`,
			74,
			112,
		),
	},
	scenes: {
		name: { around: ["garden-1"], music: ["music-name-1"] },
		porch: { around: ["garden-1"], music: ["music-porch-1"] },
		bank: { around: ["hall-1"], music: ["music-bank-1"] },
		waiting: { around: ["home-1"], music: ["music-waiting-1"] },
	},
	deeds: [
		["「背中を、", "rub-1", 1.9],
		["「そこで、新しい名前", "typing-1", 6.2],
		["「そこで、新しい名前", "wrong-1", 9.8],
		["「直しませんでした", "rimshot-1", 1.1],
		["「仕組みを、少し", "pen-1", 5],
		["「十万ドル！", "cash-1", 0.9],
		["「急いでいるので", "car-1", 0.6],
		["porch startle larry", "gasp-1"],
		["「お金が無いと", "tick-1", 3.9],
		["「お帰りください", "stamp-1", 1.3],
		["open larry drawer", "drawer-1"],
		["「ありました", "glad-1", 0.6],
		["waiting startle larry", "wood-1", 0.35],
		["「それも、断られ", "lose-2", 1.8],
		["「今、その会社の", "rimshot-1", 9.2],
	],
});
