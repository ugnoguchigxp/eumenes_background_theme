/** How the patients who are covered with hair, and those who learned from them (../play/tales/hairy-patients.json), are heard. */
import tale from "../play/tales/hairy-patients.json" with { type: "json" };
import { modern, office } from "./common";
import { around, music, once } from "./kinds";
import { taleScore } from "./tale";

const trio =
	"instrumental, light 1990s documentary comedy score, pizzicato strings, marimba, bassoon and acoustic guitar, clear melody, no vocals";
export const hairyPatients = taleScore("hairy-patients", tale, {
	walks: ["carpet-floor", "checked-floor", "oak-floor"],
	sounds: {
		office,
		clinic: around(
			"病院の部屋",
			"A quiet hospital room with a slow ceiling fan and birds outside",
			-37,
		),
		workshop: around(
			"研究会の部屋",
			"A quiet wooden room with a few birds outside the window",
			-38,
		),
		paper: once("紙を広げる", "A sheet of paper being unfolded", 1.2, -23, {
			above: 200,
		}),
		plane: once(
			"飛行機で出かける",
			"A passenger aeroplane flying past overhead",
			3.6,
			-27,
		),
		dog: once("犬がほえる", "A friendly dog barking twice", 1.3, -21, {
			above: 100,
		}),
		boing: once("ひげが伸びて戻る", "A cartoon spring boing", 1.1, -21, {
			above: 100,
		}),
		gasp: modern.gasp,
		lose: modern.lose,
		glad: modern.glad,
		end: modern.end,
		"music-stuck": music(
			"BGM（行き詰まり）",
			`${trio}, stuck and a little weary, the same few notes going round in a circle`,
			78,
			96,
		),
		"music-hospital": music(
			"BGM（海の向こう）",
			`${trio}, on a journey, hopeful, then thoughtful`,
			58,
			104,
		),
		"music-workshop": music(
			"BGM（意外な先生）",
			`${trio}, sly and teasing, a misunderstanding grows`,
			58,
			100,
		),
		"music-beard": music(
			"BGM（本物のひげ）",
			`${trio}, bright and cheerful, ideas falling into place`,
			98,
			116,
		),
	},
	scenes: {
		stuck: { around: ["office-1"], music: ["music-stuck-1"] },
		hospital: { around: ["clinic-1"], music: ["music-hospital-1"] },
		workshop: { around: ["workshop-1"], music: ["music-workshop-1"] },
		beard: { around: ["workshop-2"], music: ["music-beard-1"] },
	},
	deeds: [
		["「大丈夫です", "paper-1", 1.6],
		["「記録には、こうあります", "lose-1", 5],
		["「二人ずつ組んで", "plane-1", 0],
		["hospital use shor new-goal take-out", "paper-2", 1],
		["「うちは、布の", "lose-2", 2],
		["workshop startle helper flinch", "gasp-1", 0],
		["「私は、獣医です", "dog-1", 1.7],
		["「このひげも", "boing-1", 1.6],
		["「本物です", "gasp-2", 0],
		["「新製品の案が", "glad-1", 6],
		["「もちろん、そんなことは", "lose-1", 4.4],
		["「保険なら", "end-1", 1.7],
	],
});
