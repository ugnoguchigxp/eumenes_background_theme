/** How the seller of sugar water is courted (../play/tales/sugar-water.json) is heard. */
import tale from "../play/tales/sugar-water.json" with { type: "json" };
import {
	door,
	doorbell,
	fallOn,
	garden,
	home,
	modern,
	office,
	tick,
} from "./common";
import { music, once } from "./kinds";
import { taleScore } from "./tale";

export const sugarWater = taleScore("sugar-water", tale, {
	walks: ["city-park", "herring-floor", "carpet-floor"],
	sounds: {
		office,
		garden,
		home,
		fizz: once(
			"びんのふたが開く",
			"A soda bottle opened with a pop and a fizz",
			1.8,
			-20,
			{ above: 150, takes: 3 },
		),
		hops: once(
			"ふたが跳ねる",
			"A metal bottle cap bouncing on a table",
			1.8,
			-21,
			{ above: 200, takes: 3 },
		),
		wood: fallOn.wood,
		door,
		doorbell,
		tick,
		gasp: modern.gasp,
		lose: modern.lose,
		"music-caps": music(
			"BGM（誘い）",
			"instrumental, bright early 1980s advertising music, electric piano, slap bass and light drum machine, sly and charming, no vocals",
			66,
			116,
		),
		"music-weekends": music(
			"BGM（毎週末の求婚）",
			"instrumental, comic romantic serenade, mandolin, accordion and strings, a stubborn suitor, no vocals",
			39,
			104,
		),
		"music-sunday": music(
			"BGM（一生、砂糖水を）",
			"instrumental, tense romantic comedy, soft piano, plucked strings and quiet pulse, holding its breath, then bright, no vocals",
			69,
			92,
		),
		"music-after": music(
			"BGM（そのあと）",
			"instrumental, wistful electric piano and soft strings, looking back, gentle and a little sad, warm at its end, no vocals",
			62,
			76,
		),
	},
	scenes: {
		caps: { around: ["office-1"], music: ["music-caps-1"] },
		weekends: { around: ["garden-1"], music: ["music-weekends-1"] },
		sunday: { around: ["office-1"], music: ["music-sunday-1"] },
		after: { around: ["office-1"], music: ["music-after-1"] },
		old: { around: ["home-1"], music: ["music-after-1"] },
	},
	deeds: [
		["「画面の中で", "hops-3", 2.4],
		["caps startle aide", "gasp-1"],
		["「社長、しっかり", "fizz-1", 4],
		["「それから五か月", "doorbell-1", 5.2],
		["「ニューヨークの", "doorbell-2", 6.5],
		["「勝った！砂糖", "fizz-2", 3.6],
		["「ジョブズは、黙り", "tick-1", 2.7],
		["sunday startle sculley", "gasp-2"],
		["sunday startle aide", "wood-1", 0.35],
		["「うちは、炭酸も", "fizz-3", 3],
		["「砂糖水が、負けた", "lose-2", 2.2],
		["「取締役会が", "door-1", 3.5],
		["「砂糖水のほうも", "fizz-1", 4],
	],
});
