/** How the boy who liked games and the riddle of fifty years (../play/tales/game-boy-and-proteins.json) are heard. */
import tale from "../play/tales/game-boy-and-proteins.json" with { type: "json" };
import {
	cash,
	fallOn,
	hall,
	hangUp,
	modern,
	office,
	rimshot,
	ring,
} from "./common";
import { around, music, once } from "./kinds";
import { taleScore } from "./tale";

export const gameBoyAndProteins = taleScore("game-boy-and-proteins", tale, {
	walks: ["dark-floor", "oak-floor"],
	sounds: {
		pub: around(
			"酒場",
			"A cosy small pub with glasses clinking softly and a fire crackling",
			-37,
		),
		hall,
		office,
		bleeps: once("ゲームの音", "A cheerful old video game bleeping", 2.2, -25, {
			above: 200,
			takes: 3,
		}),
		clink: once("乾杯", "Two beer glasses clinking together once", 1.2, -20, {
			above: 200,
			takes: 3,
		}),
		billiards: once(
			"玉突き",
			"Billiard balls breaking on a pool table",
			2,
			-22,
			{ above: 150 },
		),
		boing: once(
			"ぐにゃっと曲がる",
			"A rubbery spring wobbling, boing",
			1.8,
			-21,
			{ above: 100, takes: 3 },
		),
		stone: once(
			"碁石を打つ",
			"A small stone placed on a wooden board with one sharp click",
			0.8,
			-18,
			{ above: 200, takes: 3 },
		),
		"fall-carpet": fallOn.carpet,
		"fall-wood": fallOn.wood,
		cash,
		ring,
		"hang-up": hangUp,
		rimshot,
		gasp: modern.gasp,
		glad: modern.glad,
		"music-pub": music(
			"BGM（酒場の宿題）",
			"instrumental, cosy British pub folk, acoustic guitar, fiddle and accordion, cheerful and curious, clear melody, no vocals",
			91,
			108,
		),
		"music-seoul": music(
			"BGM（囲碁の勝負）",
			"instrumental, tense duel on a board, plucked strings, marimba and soft ticking percussion, precise and quiet, no vocals",
			71,
			92,
		),
		"music-after": music(
			"BGM（宿題が解ける）",
			"instrumental, bright wonder, piano, marimba and strings folding and unfolding, warm and hopeful, no vocals",
			75,
			100,
		),
	},
	scenes: {
		pub: { around: ["pub-1"], music: ["music-pub-1"] },
		seoul: { around: ["hall-1"], music: ["music-seoul-1"] },
		after: { around: ["office-1"], music: ["music-after-1"] },
	},
	deeds: [
		["「チェスの賞金で", "bleeps-1", 5],
		["「会社は、七桁", "cash-1", 1.6],
		["「もったいない", "gasp-1"],
		["pub use friend toast", "clink-1", 1.4],
		["「玉突きの", "billiards-1", 0.2],
		["「こっちが、くるっ", "boing-1", 5.6],
		["「第二局", "stone-2", 5.4],
		["seoul startle colleague down", "fall-carpet-1", 0.35],
		["「第四局", "stone-3", 4.4],
		["「それでも、四勝", "glad-1", 1.9],
		["「……タンパク質", "gasp-2"],
		["after startle friend-later down", "fall-wood-1", 0.35],
		["「五十年の宿題が", "glad-2", 4.8],
		["「その知らせの電話", "ring-1", 0.4],
		["「その知らせの電話", "hang-up-1", 3.3],
		["「その知らせの電話", "ring-2", 6.4],
		["「いや。酒場から", "rimshot-1", 1.7],
		["「友人は今も", "clink-2", 7.2],
	],
});
