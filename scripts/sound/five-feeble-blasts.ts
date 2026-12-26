/** How the ship that lost its steam, and called with a horn as small as a jug (../play/tales/five-feeble-blasts.json), is heard. */
import tale from "../play/tales/five-feeble-blasts.json" with { type: "json" };
import { modern } from "./common";
import { around, music, once } from "./kinds";
import { taleScore } from "./tale";

const band =
	"instrumental, 1960s naval comedy film score, snare drum, tuba, clarinet and piccolo, clear melody, no vocals";
export const fiveFeebleBlasts = taleScore("five-feeble-blasts", tale, {
	walks: ["painted-floor", "asphalt"],
	sounds: {
		bridge: around(
			"船を動かす部屋",
			"Inside a large ship at sea with a low engine rumble and a soft fan",
			-37,
		),
		engine: around(
			"機関室",
			"A ship's engine room with hissing steam and heavy machinery",
			-34,
		),
		dead: around(
			"電気の消えた船",
			"Quiet water lapping along the steel hull of a drifting ship",
			-37,
		),
		deck: around(
			"甲板",
			"Gentle sea waves and a few seagulls far away on open water",
		),
		steam: once(
			"蒸気が抜ける",
			"Steam escaping from an old boiler with a long falling hiss",
			3.4,
			-22,
		),
		down: once(
			"電気が落ちる",
			"A large electric machine powering down until it is silent",
			2.8,
			-22,
		),
		gear: once(
			"手で歯車を回す",
			"A heavy rusty iron crank being turned by hand",
			2.4,
			-22,
		),
		toot: once(
			"小さな警笛",
			"A small squeaky bulb horn honking once, weak and short",
			0.9,
			-18,
			{ takes: 4, above: 150, alone: true },
		),
		laugh: once(
			"みんなで笑う",
			"A few men laughing together in a room",
			2.6,
			-25,
		),
		gasp: modern.gasp,
		lose: modern.lose,
		glad: modern.glad,
		end: modern.end,
		"music-home": music(
			"BGM（もうすぐ港）",
			`${band}, cheerful and lazy, sailors on their way home`,
			44,
			104,
		),
		"music-silence": music(
			"BGM（静かな部屋）",
			`${band}, hushed and tense, ticking strings, trouble held back by calm people`,
			82,
			96,
		),
		"music-sail": music(
			"BGM（ヨット）",
			`${band}, hurried and comic, a small boat in the way of a huge ship`,
			40,
			132,
		),
		"music-sums": music(
			"BGM（足し算）",
			`${band}, busy and playful, counting on fingers, slowly falling into step`,
			112,
			112,
		),
	},
	scenes: {
		home: { around: ["bridge-1"], music: ["music-home-1"] },
		engine: { around: ["engine-1"], music: [] },
		silence: { around: ["dead-1"], music: ["music-silence-1"] },
		sail: { around: ["dead-2"], music: ["music-sail-1"] },
		deck: { around: ["deck-1"], music: [] },
		sums: { around: ["bridge-2"], music: ["music-sums-1"] },
	},
	deeds: [
		["engine feel engineer surprised", "steam-1"],
		["「四十秒で", "down-1"],
		["「船の後ろで", "gear-1", 1.2],
		["「なんでもない", "lose-1", 1],
		["「あと少しで", "gasp-1", 3.4],
		["「蒸気、ありません", "lose-2", 1.4],
		["deck feel rookie calm", "toot-1", 0.1],
		["deck feel rookie troubled", "toot-2", 0.1],
		["「あのう", "toot-3", 2.4],
		["「大きいほうが", "toot-1", 2.4],
		["「大きいほうが", "toot-4", 3.9],
		["「数秒後", "glad-1", 4],
		["「その現代の技術", "laugh-1", 1.6],
		["「ところが、続けるうちに", "glad-2", 7],
		["「論文には、「弱々しい", "end-1", 3],
	],
});
