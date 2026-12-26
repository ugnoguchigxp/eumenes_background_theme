/** How the ship is heard on which one man alone could not keep up with the sums (../play/tales/five-feeble-blasts.json). */
import tale from "../play/tales/five-feeble-blasts.json" with { type: "json" };
import { modern } from "./common";
import { around, music, once } from "./kinds";
import { band, inOffice } from "./lessons";
import { taleScore } from "./tale";

export const fiveFeebleBlasts = taleScore("five-feeble-blasts", tale, {
	walks: ["carpet-floor", "painted-floor"],
	sounds: {
		...inOffice.sounds,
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
		keys: once(
			"電卓を打つ",
			"Small plastic calculator keys being pressed quickly",
			1.4,
			-22,
			{ above: 200 },
		),
		glad: modern.glad,
		bell: once("船の鐘", "A ship's brass bell rung twice", 2.6, -22, {
			alone: true,
		}),
		"music-home": music(
			"BGM（船のいる場所）",
			`${band}, a large ship comes home on a calm sea, broad and peaceful`,
			46,
			88,
		),
		"music-alone": music(
			"BGM（間に合わない）",
			`${band}, ticking and uneasy, one person falls further and further behind`,
			100,
			112,
		),
		"music-together": music(
			"BGM（そろう）",
			`${band}, two rhythms that find each other and go on together, growing brighter`,
			44,
			108,
		),
	},
	scenes: {
		...inOffice.scenes,
		home: { around: ["bridge-1"], music: ["music-home-1"] },
		engine: { around: ["engine-1"], music: [] },
		dark: { around: ["dead-2"], music: [] },
		alone: { around: ["dead-1"], music: ["music-alone-1"] },
		tool: { around: ["dead-2"], music: ["music-alone-1"] },
		messy: { around: ["dead-1"], music: ["music-alone-1"] },
		together: { around: ["bridge-2"], music: ["music-together-1"] },
		met: { around: ["bridge-1"], music: ["music-home-1"] },
	},
	deeds: [
		...inOffice.deeds,
		["engine feel engineer troubled", "steam-1"],
		["dark startle chief flinch", "down-1"],
		["「……まだ、間に合いません", "lose-1", 1.6],
		["「これなら、速い", "keys-1", 1.4],
		["「……手が、足りん", "lose-2", 1.2],
		["met wait usual", "bell-1", 0.2],
		["「百に、二百二十四", "keys-2", 2.4],
		["「よし", "glad-1", 0.6],
		["「それだけで、間に合う", "end-1", 4.6],
	],
});
