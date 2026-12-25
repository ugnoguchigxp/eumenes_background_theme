/** How the bank that hung up on the pope (../play/tales/hung-up-on-the-pope.json) is heard. */
import tale from "../play/tales/hung-up-on-the-pope.json" with { type: "json" };
import {
	fallOn,
	hall,
	hangUp,
	modern,
	office,
	right,
	ring,
	typing,
} from "./common";
import { music, once, stings } from "./kinds";
import { taleScore } from "./tale";

export const hungUpOnThePope = taleScore("hung-up-on-the-pope", tale, {
	walks: ["herring-floor", "carpet-floor"],
	sounds: {
		office,
		hall,
		dial: once(
			"電話をかける",
			"A telephone dialing with quick touch tones",
			1.8,
			-25,
			{ above: 200 },
		),
		busy: once("切れた電話の音", "A telephone busy signal beeping", 2.4, -25, {
			above: 200,
			alone: true,
		}),
		organ: stings("grand church organ")(
			"教皇だと名乗る",
			"One majestic chord of a church organ",
			2.4,
			-23,
		),
		laugh: once(
			"みんなが笑う",
			"A small group of people laughing warmly",
			2.6,
			-26,
			{ takes: 3 },
		),
		bell: once(
			"窓口の呼び鈴",
			"One single ding of a small desk bell",
			1.2,
			-21,
			{ above: 200, alone: true },
		),
		carpet: fallOn.carpet,
		typing,
		right,
		ring,
		"hang-up": hangUp,
		gasp: modern.gasp,
		glad: modern.glad,
		"music-call": music(
			"BGM（本人確認）",
			"instrumental, cheerful telephone hold music, soft bossa nova, electric organ, flute and light percussion, very polite and a little silly, no vocals",
			120,
			108,
		),
		"music-second": music(
			"BGM（頭取）",
			"instrumental, pompous comic march, bassoon, pizzicato strings and tuba, a very important office, no vocals",
			56,
			100,
		),
		"music-after": music(
			"BGM（ふつうの人）",
			"instrumental, warm and friendly, acoustic guitar, accordion and soft strings, gentle humour, no vocals",
			49,
			88,
		),
	},
	scenes: {
		call: { around: ["office-1"], music: ["music-call-1"] },
		second: { around: ["office-1"], music: ["music-second-1"] },
		after: { around: ["hall-1"], music: ["music-after-1"] },
	},
	deeds: [
		["「銀行に届けた", "dial-1", 1.2],
		// (It has rung out by the time she has it at her ear.)
		["call pickUp clerk", "ring-1", -1.6],
		["「ご本人かどうか", "typing-1", 6.4],
		["「お客さまは、質問", "right-1", 4.6],
		["「とうとう教皇は", "organ-1", 2.5],
		["call startle clerk", "gasp-1"],
		["call putDown clerk-phone", "hang-up-1"],
		["「電話が、切れました", "busy-1", 1.8],
		["「教皇です", "organ-2", 1],
		["second startle priest", "gasp-2"],
		["「決まりですので、窓口", "bell-1", 3],
		["second startle president down", "carpet-1", 0.35],
		["「お電話で、承り", "typing-2", 4.6],
		["「住所は、無事に", "glad-1", 2],
		["「『想像できますか", "laugh-1", 5],
		["「その人は、決まり", "bell-2", 6.1],
	],
});
