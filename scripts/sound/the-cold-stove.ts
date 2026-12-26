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
		bell: once("授業の鐘", "A school bell ringing", 2.4, -26),
		sizzle: once(
			"熱いストーブ",
			"Meat sizzling on a very hot iron pan",
			1.6,
			-22,
			{ above: 150 },
		),
		cat: once("猫が驚く", "A startled cat yowling once", 1.2, -23, {
			above: 150,
		}),
		glad: modern.glad,
		"music-stove": music(
			"BGM（猫と、ストーブ）",
			`${band}, tiptoeing like a cat, soft pizzicato`,
			54,
			100,
		),
		"music-two-jobs": music(
			"BGM（みがく、さがす）",
			`${band}, two melodies side by side, one steady and one wandering`,
			68,
			96,
		),
		"music-companies": music(
			"BGM（二つの会社）",
			`${band}, a small orderly march that slowly opens up`,
			50,
			104,
		),
	},
	scenes: {
		...inOffice.scenes,
		stove: { around: ["class-1"], music: ["music-stove-1"] },
		"two-jobs": { around: ["class-2"], music: ["music-two-jobs-1"] },
		companies: { around: ["class-1"], music: ["music-companies-1"] },
	},
	deeds: [
		...inOffice.deeds,
		["「アメリカの、スタンフォード", "bell-1"],
		["「猫が、熱い", "sizzle-1", 2],
		["「猫が、熱い", "cat-1", 2.6],
		["「長い目で見て、たくさん", "glad-1", 5],
		["「どれくらい", "end-1", 6.6],
	],
});
