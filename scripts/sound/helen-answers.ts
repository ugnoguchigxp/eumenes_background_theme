/** How Helen Keller answers an audience (../play/tales/helen-answers.json) is heard. */
import tale from "../play/tales/helen-answers.json" with { type: "json" };
import { applause, audience, fallOn, oldtime, rimshot } from "./common";
import { around, music, once } from "./kinds";
import { taleScore } from "./tale";

const rag =
	"instrumental, 1920 vaudeville theatre, ragtime piano, clarinet, tuba and light drums, clear melody, acoustic, no vocals";
export const helenAnswers = taleScore("helen-answers", tale, {
	walks: ["temple-veranda"],
	sounds: {
		theatre: around(
			"寄席の客席",
			"A small old theatre with a quiet audience rustling in their seats",
			-38,
		),
		animals: once(
			"猿とオウム",
			"A monkey screeching and a parrot squawking",
			2.4,
			-25,
			{ above: 150 },
		),
		murmur: once(
			"客席がざわつく",
			"A theatre crowd murmuring in surprise",
			3.4,
			-28,
		),
		wood: fallOn.wood,
		audience,
		applause,
		rimshot,
		gasp: oldtime.gasp,
		"music-bill": music(
			"BGM（今日の出し物）",
			`${rag}, bright overture, the curtain goes up, bouncing`,
			48,
			126,
		),
		"music-stage": music(
			"BGM（一問一答）",
			`${rag}, soft and witty, strolling, leaves room for jokes`,
			120,
			96,
		),
		"music-pulse": music(
			"BGM（客席の脈）",
			"instrumental, 1920 theatre, warm slow waltz, piano, clarinet and strings, tender and proud, no vocals",
			54,
			84,
		),
	},
	scenes: {
		bill: { around: ["theatre-1"], music: ["music-bill-1"] },
		stage: { around: ["theatre-1"], music: ["music-stage-1"] },
		pulse: { around: ["theatre-1"], music: ["music-pulse-1"] },
	},
	deeds: [
		["「今日の出し物", "animals-1", 3.4],
		["「並びが", "gasp-1"],
		["walk helen middle", "applause-1", 0.4],
		["「たぶん。起きて", "audience-1", 4.5],
		["「おしゃべりに疲れた", "audience-2", 4.6],
		["「舞台の上に、年齢", "audience-3", 3.7],
		["「ええ。ときどき", "audience-1", 4.3],
		["「いいえ。でも、にお", "audience-2", 3.7],
		["「本です", "rimshot-1", 0.6],
		["「革命家と", "murmur-1", 3.4],
		["stage startle guest down", "wood-1", 0.35],
		["「えっ、いや、あの", "audience-3", 2.6],
		["「曲芸師と、猿と", "applause-2", 5.4],
	],
});
