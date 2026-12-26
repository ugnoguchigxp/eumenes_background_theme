/**
 * What the tales have in common that each say one thing to those who work: two people in an office who ask at the start,
 * who find out why, and before whose blackboard it is said in the end.
 */
import { modern, office } from "./common";
import { music, once, stings } from "./kinds";

/** By whom all of them are played, so that they are heard to belong together. */
export const band =
	"instrumental, warm light documentary score, piano, marimba, acoustic guitar and soft strings, clear melody, no vocals";
export const inOffice = {
	sounds: {
		office,
		chalk: once(
			"黒板に書く",
			"Chalk writing a few words on a blackboard",
			2.2,
			-23,
			{ above: 200 },
		),
		end: stings("piano and soft strings, dry")(
			"おしまい",
			"Two soft final chords, warm and settled ending",
			2.4,
			-23,
		),
		lose: modern.lose,
		"music-ask": music(
			"BGM（問い）",
			`${band}, a question at the end of a working day, curious and gentle`,
			42,
			92,
		),
		"music-why": music(
			"BGM（なぜか）",
			`${band}, thinking it over step by step, light and clear, something falls into place`,
			54,
			100,
		),
		"music-lesson": music(
			"BGM（言いたいこと）",
			`${band}, calm and certain, warm, slowly coming to rest`,
			44,
			84,
		),
	},
	scenes: {
		ask: { around: ["office-1"], music: ["music-ask-1"] },
		why: { around: ["office-2"], music: ["music-why-1"] },
		lesson: { around: ["office-1"], music: ["music-lesson-1"] },
	},
	deeds: [["「今日の話を", "chalk-1", 1.2]],
} as const;
