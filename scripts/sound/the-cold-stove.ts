/** How the teacher is heard who tells of a cat and two stoves (../play/tales/the-cold-stove.json). */
import tale from "../play/tales/the-cold-stove.json" with { type: "json" };
import { modern } from "./common";
import { around, music, once } from "./kinds";
import { band, inOffice } from "./lessons";
import { taleScore } from "./tale";

export const theColdStove = taleScore("the-cold-stove", tale, {
	walks: ["carpet-floor", "oak-floor"],
	sounds: {
		...inOffice.sounds,
		class: around(
			"教室",
			"A quiet old classroom with a few birds outside an open window",
			-38,
		),
		bell: once(
			"授業の鐘",
			"A large hand bell clanging in an old school corridor",
			2.4,
			-26,
		),
		cat: once("猫が驚く", "A surprised cat meowing once", 1, -23, {
			above: 150,
		}),
		purr: once("猫がのどを鳴らす", "A cat purring", 4, -28),
		gasp: modern.gasp,
		"music-stove": music(
			"BGM（猫と、ストーブ）",
			`${band}, tiptoeing like a cat, soft pizzicato`,
			54,
			100,
		),
		"music-two-jobs": music(
			"BGM（みがく、さがす）",
			`${band}, two melodies side by side, one steady and one wandering`,
			76,
			96,
		),
	},
	scenes: {
		...inOffice.scenes,
		"class-begins": { around: ["class-1"], music: ["music-stove-1"] },
		// (It is still until the cat leaps, and so it is after that.)
		stove: { around: ["class-1"], music: [] },
		leap: { around: ["class-1"], music: [] },
		shun: { around: ["class-1"], music: ["music-stove-1"] },
		"two-jobs": { around: ["class-2"], music: ["music-two-jobs-1"] },
		seat: { around: ["class-2"], music: ["music-stove-1"] },
	},
	deeds: [
		...inOffice.deeds,
		["「アメリカの、スタンフォード", "bell-1"],
		["ask wait usual", "lose-1", 0.2],
		["leap wait usual", "gasp-1"],
		["leap wait usual", "cat-1", 0.5],
		["「冷たいストーブは、いちばん", "purr-1", 0.4],
		["「どれくらい", "end-1", 6.6],
	],
});
