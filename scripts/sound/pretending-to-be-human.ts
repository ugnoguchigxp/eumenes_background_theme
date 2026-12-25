/** How the machine that pretends to be human (../play/tales/pretending-to-be-human.json) is heard. */
import { music, once, stings } from "./kinds";
import {
	type Heard,
	place,
	type Score,
	type Sound,
	step,
	takesOf,
} from "./score";

const sting = stings("1940s light orchestra, dry, no drums");
const orchestra =
	"instrumental, 1940s British light comedy, clarinet, pizzicato strings and upright bass, clear melody, acoustic, no vocals";

const sounds = {
	platform: {
		means: "海のそばの駅のホーム（朝）",
		task: "sound-effect",
		prompt: `A small empty railway platform beside a calm sea in the morning, small distant waves, light breeze, a few birds far away, ${place}`,
		seconds: 30,
		takes: 2,
		loud: -36,
		goes: "steady",
	},
	garden: {
		means: "温室のある石の広場（昼）",
		task: "sound-effect",
		prompt: `A quiet stone courtyard with a garden at noon, small birds chirping, light wind in leaves, very calm, ${place}`,
		seconds: 30,
		takes: 2,
		loud: -36,
		goes: "steady",
	},
	dusk: {
		means: "温室のある石の広場（夕方）",
		task: "sound-effect",
		prompt: `A quiet stone courtyard in the evening, a few crickets, faint wind, very calm, ${place}`,
		seconds: 30,
		takes: 2,
		loud: -37,
		goes: "steady",
	},
	"step-platform": step(
		"足音（ホーム）",
		"of a leather sole on smooth concrete",
		-26,
	),
	"step-stone": step(
		"足音（石畳）",
		"of a leather sole on hard stone paving",
		-26,
	),
	mask: once(
		"ガスマスクの息",
		"One slow muffled breath in and out through a rubber gas mask filter, hollow and hissing",
		2.8,
		-23,
	),
	chain: once(
		"自転車の鎖が外れる",
		"A metal chain falling and rattling on the ground",
		2.4,
		-20,
		{ above: 150 },
	),
	train: once(
		"電車が通り過ぎる",
		"A train blowing its horn twice and rushing past a small station, wheels clacking over the rails, fading away",
		5,
		-21,
		{ takes: 3 },
	),
	lock: once(
		"鎖に錠を掛ける",
		"Someone locking a padlock on a metal chain",
		2.4,
		-20,
		{ above: 150 },
	),
	type: once(
		"文字を送る機械が打つ",
		"Someone typing quickly on a loud mechanical keyboard",
		1.9,
		-24,
		{ above: 150, takes: 3 },
	),
	gears: once(
		"歯車が回る",
		"A wind-up clockwork mechanism running, small brass gears ticking and whirring steadily, close and dry",
		5.6,
		-22,
		{ above: 150, takes: 3 },
	),
	// (While it thinks, and at last quite near.)
	"gears-short": once(
		"歯車が少し回る",
		"A wind-up clockwork mechanism running, small brass gears ticking and whirring quickly, close and dry",
		2.6,
		-22,
		{ above: 150 },
	),
	"gears-near": once(
		"歯車が、すぐそばで回る",
		"A big wind-up clockwork mechanism running down, brass gears ticking and whirring loudly, slower and slower, very close",
		4.6,
		-17,
		{ above: 120, alone: true, takes: 3 },
	),
	right: once(
		"当たりの音",
		"Two quick rising bright chimes of a quiz show, correct answer, ding dong",
		1.6,
		-22,
		{ above: 200 },
	),
	wrong: once(
		"外れの音",
		"One loud harsh low quiz show buzzer, wrong answer, two short blasts",
		1.4,
		-21,
	),
	gasp: sting(
		"ぎょっとする",
		"One sudden loud startled stab of plucked strings and clarinet, comic shock",
		1.4,
		-20,
	),
	fall: once(
		"尻もち",
		"A person falling down on their backside on stone paving, one soft heavy thud with rustling cloth",
		1.2,
		-18,
	),
	ghost: once(
		"超能力",
		"Theremin, spooky wobbling glide up and down, 1950s flying saucer movie",
		2.8,
		-23,
		{ above: 150, alone: true },
	),
	lid: once(
		"台のふたが開く",
		"A metal latch clicking open and the lid of a steel box squeaking open slowly",
		2.2,
		-21,
	),
	key: sting(
		"鍵が出てくる",
		"A wind-up music box plays four bright slowing notes and stops, surprising, uncanny and funny",
		3,
		-21,
	),
	wind: once(
		"ぜんまいを巻く",
		"A large clockwork spring being wound up by hand with a big key, slow heavy ratchet clicks, four turns",
		3.2,
		-20,
		{ above: 100, takes: 3 },
	),
	"music-oddities": music(
		"BGM（変わり者）",
		`${orchestra}, quirky and cheerful, an odd professor strolling, bouncing`,
		56,
		112,
	),
	"music-cup": music(
		"BGM（カップ）",
		`${orchestra}, sneaky and dry, tiptoeing, short phrases with pauses`,
		30,
		100,
	),
	"music-game": music(
		"BGM（ゲーム）",
		"instrumental, playful quiz game, vibraphone, pizzicato strings, soft ticking woodblock, curious, light and steady, no vocals",
		115,
		104,
	),
	"music-later": music(
		"BGM（七十五年後）",
		"instrumental, warm and a little wistful, music box, clarinet and soft strings, gentle humour, hopeful at its end, no vocals",
		90,
		80,
	),
} satisfies Record<string, Sound>;

const heard: Heard = {
	// (Two that are nearly as high as another in the scene are set a little apart from them.)
	voices: {
		"": { model: "theater-ja", voice: "young-woman-calm", pace: 1.08 },
		turing: { model: "theater-ja", voice: "man-calm", pace: 1.04 },
		judge: { model: "theater-ja", voice: "woman-lively", pace: 1.06 },
		first: {
			model: "theater-ja",
			voice: "young-man-serious",
			high: 1.07,
			pace: 1.03,
		},
		other: {
			model: "theater-ja",
			voice: "young-woman-dry",
			high: 1.06,
			pace: 1.03,
		},
	},
	readings: {
		"すみません。ぜんまいを、巻いてもらえますか。":
			"すみません。ゼンマイを、巻いてもらえますか。",
		"直しません。回数を数えて、外れる直前に降ります。":
			"直しません。回数を数えて、外れる直前に、おります。",
	},
	scenes: {
		oddities: { around: ["platform-1"], music: ["music-oddities-1"] },
		cup: { around: ["garden-1"], music: ["music-cup-1"] },
		game: { around: ["garden-1"], music: ["music-game-1"] },
		later: { around: ["dusk-1"], music: ["music-later-1"] },
	},
	deeds: [
		{ event: "oddities startle", clip: "mask-1", after: 0.4 },
		{ event: "「その自転車は", clip: "chain-1", after: 3.2 },
		{ event: "oddities wait", clip: "train-1" },
		{ event: "「職場では", clip: "lock-2", after: 4.6 },
		{ event: "「鉄橋について", clip: "type-1" },
		{ event: "「それは、勘弁", clip: "type-2" },
		{ event: "「人間っぽい", clip: "gasp-1" },
		{ event: "「では、三万", clip: "type-3" },
		{ event: "「三十秒ほど", clip: "gears-1", after: 1.2 },
		{ event: "「……十万五千", clip: "type-1" },
		{ event: "「百だけ、間違っ", clip: "right-2", after: 2.6 },
		{ event: "「では、チェス", clip: "type-2" },
		{ event: "「十五秒ほど", clip: "gears-short-1", after: 0.6 },
		{ event: "「ルークで", clip: "type-3" },
		{ event: "「急に、強い", clip: "gasp-2" },
		{ event: "「彼は、大まじめに", clip: "ghost-1", after: 2.4 },
		{ event: "game wait", clip: "gasp-1" },
		{ event: "「人間は、こちら", clip: "right-1", after: 1.2 },
		{ event: "open ring", clip: "gears-near-1" },
		{ event: "open ring", clip: "lid-2", after: 0.8 },
		{ event: "pickUp key", clip: "key-1", after: 0.6 },
		{ event: "「機械！", clip: "wrong-1", after: 0.5 },
		{ event: "later startle down", clip: "fall-1", after: 0.35 },
		{ event: "later wait", clip: "wind-1" },
	],
	steps: {
		"station-platform": takesOf("step-platform", sounds["step-platform"]),
		"stone-square": takesOf("step-stone", sounds["step-stone"]),
	},
	wet: [],
};
export const pretendingToBeHuman: Score = {
	title: "人間のふりをする機械",
	work: "scripts/play/tales/pretending-to-be-human.json",
	out: "verification-reports/sound/pretending-to-be-human",
	sounds,
	heard,
};
