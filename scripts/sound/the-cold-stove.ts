/** How the teacher is heard who has never been relevant, and the cat that is no cat (../play/tales/the-cold-stove.json). */
import tale from "../play/tales/the-cold-stove.json" with { type: "json" };
import { modern, pen } from "./common";
import { around, music, once } from "./kinds";
import { taleScore } from "./tale";

const quartet =
	"instrumental, witty chamber music for a comedy in a university, string quartet, clarinet and upright piano, clear melody, no vocals";
export const theColdStove = taleScore("the-cold-stove", tale, {
	walks: ["oak-floor"],
	sounds: {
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
			-20,
			{ above: 150 },
		),
		creak: once("椅子がきしむ", "A wooden stool creaking once", 0.9, -23, {
			above: 100,
		}),
		clap: once(
			"一人の拍手",
			"One person clapping slowly in a quiet room",
			2.6,
			-24,
		),
		pen,
		gasp: modern.gasp,
		lose: modern.lose,
		glad: modern.glad,
		end: modern.end,
		"music-first-day": music(
			"BGM（最初の授業）",
			`${quartet}, dignified at first, then something is not as it should be`,
			72,
			96,
		),
		"music-cat": music(
			"BGM（熱いストーブ）",
			`${quartet}, tiptoeing like a cat, sly pizzicato`,
			78,
			108,
		),
		"music-model": music(
			"BGM（二つの会社）",
			`${quartet}, a small orderly march, and one player who is always late`,
			86,
			112,
		),
		"music-foolish": music(
			"BGM（冷たいストーブ）",
			`${quartet}, warm and tender, a gentle waltz at the end of the day`,
			74,
			84,
		),
	},
	scenes: {
		"first-day": { around: ["class-1"], music: ["music-first-day-1"] },
		cat: { around: ["class-2"], music: ["music-cat-1"] },
		model: { around: ["class-1"], music: ["music-model-1"] },
		foolish: { around: ["class-2"], music: ["music-foolish-1"] },
	},
	deeds: [
		["「スタンフォード大学に", "bell-1", 0],
		["first-day startle eager back", "gasp-1", 0],
		["「聞いたら、首", "pen-1", 0],
		["「経営の本が", "lose-1", 2.4],
		["cat startle slow back", "sizzle-1", 0],
		["「あつい", "gasp-2", 0.2],
		["cat gesture slow refuse", "lose-2", 0.9],
		["model cheer slow", "glad-1", 0],
		["「新しい考えは", "lose-1", 3],
		["「答えたら、首", "end-1", 1.8],
		["foolish sit eager stove", "creak-1", 2.2],
		["foolish clap march", "clap-1", 0.4],
		["foolish clap march", "end-2", 1.6],
	],
});
