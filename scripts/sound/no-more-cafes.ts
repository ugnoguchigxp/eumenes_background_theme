/** How the man who failed to retire (../play/tales/no-more-cafes.json) is heard. */
import tale from "../play/tales/no-more-cafes.json" with { type: "json" };
import { fallOn, garden, hall, modern, rimshot, tick } from "./common";
import { around, music, once, stings } from "./kinds";
import { taleScore } from "./tale";

export const noMoreCafes = taleScore("no-more-cafes", tale, {
	walks: ["stone-square", "station-platform"],
	sounds: {
		cafe: around(
			"町のカフェ",
			"A quiet outdoor cafe with cups clinking softly and pigeons cooing",
			-37,
		),
		empty: around(
			"だれもいない町",
			"Lonely wind blowing through an empty town square",
			-37,
		),
		hall,
		garden,
		cup: once("カップを置く", "A coffee cup set down on a saucer", 1, -21, {
			above: 200,
			takes: 3,
		}),
		scratch: once(
			"音楽が止まる",
			"A vinyl record scratching to a sudden stop",
			1.2,
			-20,
			{ above: 150, alone: true, takes: 3 },
		),
		shutter: once(
			"シャッターが下りる",
			"A metal roller shutter pulled down with a slam",
			1.8,
			-22,
			{ takes: 3 },
		),
		wind: once("風だけが吹く", "One lonely gust of cold wind", 3.2, -26, {
			alone: true,
		}),
		espresso: once(
			"社内のカフェ",
			"An espresso machine hissing and pouring coffee",
			2.8,
			-26,
			{ above: 150 },
		),
		tada: stings("trumpet and piano, no drums")(
			"じゃじゃーん",
			"A proud ta-da fanfare",
			1.8,
			-21,
		),
		stone: fallOn.stone,
		tick,
		rimshot,
		gasp: modern.gasp,
		lose: modern.lose,
		"music-cafe": music(
			"BGM（完璧な計画）",
			"instrumental, sunny relaxed bossa nova, nylon guitar, flute and soft shaker, a perfect holiday, clear melody, no vocals",
			62,
			124,
		),
		"music-closed": music(
			"BGM（閉店）",
			"instrumental, lonely slow bossa nova, solo nylon guitar and melodica, empty streets, wistful and a little funny, no vocals",
			52,
			72,
		),
		"music-back": music(
			"BGM（会社へ戻る）",
			"instrumental, busy light funk, electric piano, bass, clean guitar and hand claps, first day at work, cheerful, no vocals",
			66,
			112,
		),
		"music-talk": music(
			"BGM（失敗を笑う）",
			"instrumental, warm easygoing bossa nova, nylon guitar, vibraphone and soft bass, smiling, no vocals",
			51,
			108,
		),
	},
	scenes: {
		cafe: { around: ["cafe-1"], music: ["music-cafe-1"] },
		closed: { around: ["empty-1"], music: ["music-closed-1"] },
		back: { around: ["hall-1"], music: ["music-back-1"] },
		talk: { around: ["garden-1"], music: ["music-talk-1"] },
	},
	deeds: [
		["「……カフェで", "gasp-1"],
		["putDown sergey mug", "cup-1"],
		["「三か月だけ", "scratch-1", 0.9],
		["「お客さま。閉店", "shutter-1", 2.5],
		["「この店も、隣", "shutter-2", 1.1],
		["「この店も、隣", "shutter-3", 3.4],
		["「計画に必要", "wind-1", 7.6],
		["「うまく行きません", "lose-1", 4.8],
		["「お金は、余る", "tick-1", 8.1],
		["back startle staff", "stone-1", 0.35],
		["back startle staff", "rimshot-2", 1.8],
		["「カフェなら、社内", "gasp-2", 3.2],
		["「町の店が", "espresso-1", 1.8],
		["「思ったんです", "tada-1", 6.9],
		["「……違ったん", "lose-2", 1.7],
		["「物理の勉強は", "rimshot-1", 3.3],
	],
});
