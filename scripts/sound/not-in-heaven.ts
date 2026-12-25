/** How the wise men quarrel with heaven (../play/tales/not-in-heaven.json) is heard. */
import tale from "../play/tales/not-in-heaven.json" with { type: "json" };
import { fallOn, klezmer, river } from "./common";
import { around, music, once, stings } from "./kinds";
import { taleScore } from "./tale";

const folk =
	"instrumental, klezmer trio, clarinet, violin and plucked double bass, clear melody, acoustic, comic, no vocals";
export const notInHeaven = taleScore("not-in-heaven", tale, {
	walks: ["river-bank"],
	sounds: {
		river,
		dusk: around(
			"夕方の川",
			"A calm river at dusk with crickets and soft water",
		),
		uproot: once(
			"木が根から抜ける",
			"A big tree cracking and falling with snapping branches",
			2.8,
			-21,
			{ above: 40, takes: 3 },
		),
		whoosh: once(
			"木が飛んでいく",
			"A huge object whooshing through the air",
			2,
			-23,
			{ above: 40 },
		),
		reverse: once(
			"川が逆に流れる",
			"A big wave of water crashing and splashing",
			3.2,
			-24,
		),
		wall: once(
			"壁が傾く",
			"An old stone wall creaking and grinding slowly",
			3.2,
			-23,
			{ above: 40, takes: 3 },
		),
		heaven: stings("harp, church organ and bells")(
			"天の声",
			"One majestic shining chord from heaven",
			3.4,
			-23,
		),
		laugh: once(
			"神さまが笑う",
			"A very old man laughing deeply and warmly",
			3.2,
			-22,
			{ alone: true, takes: 3 },
		),
		grass: fallOn.grass,
		gasp: klezmer.gasp,
		glad: klezmer.glad,
		"music-oven": music(
			"BGM（証拠にならない）",
			`${folk}, a stubborn quarrel, question and answer, getting more and more worked up`,
			120,
			112,
		),
		"music-voice": music(
			"BGM（天の声と多数決）",
			`${folk}, solemn and slow at first, then warm and smiling`,
			81,
			84,
		),
	},
	scenes: {
		oven: { around: ["river-2"], music: ["music-oven-1"] },
		voice: { around: ["dusk-1"], music: ["music-voice-1"] },
	},
	deeds: [
		["「木が。", "gasp-1"],
		["「すると、いなご豆", "uproot-1", 1],
		["「すると、いなご豆", "whoosh-1", 4],
		["oven startle sage down", "grass-1", 0.35],
		["「川は、下から", "reverse-1", 0.4],
		["「壁が、ぐらりと", "wall-1", 0.6],
		["「壁は、困りました", "wall-2", 6.2],
		["voice startle sage", "grass-2", 0.35],
		["「もう、これより", "heaven-1", 3.2],
		["voice startle eliezer", "gasp-2"],
		["「神さまは、笑って", "laugh-1", 2.4],
		["「『わが子らに", "glad-1", 6.4],
	],
});
