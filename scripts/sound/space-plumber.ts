/** How the plumber of space (../play/tales/space-plumber.json) is heard. */
import tale from "../play/tales/space-plumber.json" with { type: "json" };
import { cheer, fallOn, modern, rimshot, rocket } from "./common";
import { around, music, once } from "./kinds";
import { taleScore } from "./tale";

const band =
	"instrumental, retro space age lounge, vibraphone, electric organ, plucked bass and brushes, clear melody, no vocals";
export const spacePlumber = taleScore("space-plumber", tale, {
	walks: ["slab-floor"],
	sounds: {
		ship: around(
			"宇宙船の中",
			"Steady low hum of air fans inside a small spacecraft",
			-37,
		),
		flush: once("トイレを流す", "A toilet flushing", 2.6, -24, { takes: 3 }),
		dying: once(
			"ファンが止まる",
			"An electric fan motor slowing down and stopping",
			2.4,
			-22,
		),
		alarm: once("警告の音", "An electronic warning alarm beeping", 1.8, -24, {
			above: 200,
		}),
		radio: once("交信の音", "A short burst of radio static", 0.8, -26, {
			above: 300,
			takes: 3,
		}),
		float: once("空中を漂う", "A slide whistle gliding slowly upward", 2, -24, {
			above: 200,
			takes: 3,
		}),
		wrench: once(
			"部品を外す",
			"A metal wrench clinking and turning a tight bolt",
			2.4,
			-25,
			{ above: 150 },
		),
		switch: once(
			"切って、入れる",
			"A big electric switch clicked off and on again",
			1.2,
			-20,
			{ above: 150, takes: 3 },
		),
		stone: fallOn.stone,
		rocket,
		cheer,
		rimshot,
		gasp: modern.gasp,
		glad: modern.glad,
		lose: modern.lose,
		"music-fault": music(
			"BGM（自慢のトイレ）",
			`${band}, proud take-off, then small comic trouble, sneaking`,
			103,
			112,
		),
		"music-repair": music(
			"BGM（修理）",
			`${band}, careful and tense tinkering, ticking, tiptoeing`,
			53,
			100,
		),
		"music-fixed": music(
			"BGM（使用よし）",
			`${band}, triumphant and silly, happy march of a plumber`,
			67,
			120,
		),
	},
	scenes: {
		fault: { around: ["ship-1"], music: ["music-fault-1"] },
		repair: { around: ["ship-1"], music: ["music-repair-1"] },
		fixed: { around: ["ship-1"], music: ["music-fixed-1"] },
	},
	deeds: [
		["「二〇二六年四月一日", "rocket-1", 3.2],
		["「月へ行く船では", "flush-1", 4.4],
		["「その自慢の", "dying-1", 3.2],
		["fault startle koch", "alarm-1"],
		["fault startle mate down", "stone-1", 0.35],
		["fault startle mate down", "lose-2", 1.5],
		["「まだ、一時間", "radio-2", 4.6],
		["「故障したのは", "float-1", 9.2],
		["「今は、うんち", "radio-2", 3.4],
		["「一日に、何回", "gasp-1", 2.9],
		["g34", "wrench-1", 1.8],
		["g37", "wrench-1", 1.8],
		["「ヒューストンの", "radio-2", 5.6],
		["「月へ行く船でも", "switch-1", 1.8],
		["「その間、飛行士", "radio-2", 6.9],
		["「急がなくて", "rimshot-1", 3.6],
		["「およそ六時間後", "radio-2", 1.5],
		["「うれしいお知らせ", "glad-1", 4.2],
		["「やった", "cheer-1", 0.2],
		["「管制室は、続けて", "radio-2", 7.7],
		["「寄付。", "gasp-2"],
		["「人類が半世紀", "flush-2", 5.7],
	],
});
