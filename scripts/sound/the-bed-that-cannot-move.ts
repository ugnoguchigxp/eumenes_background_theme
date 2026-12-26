/** How the bed that cannot be moved (../play/tales/the-bed-that-cannot-move.json) is heard. */
import tale from "../play/tales/the-bed-that-cannot-move.json" with { type: "json" };
import { fallOn, lyres } from "./common";
import { around, music, once } from "./kinds";
import { taleScore } from "./tale";

const lyre =
	"instrumental, ancient Greek, lyre, reed pipes and frame drum, clear melody, acoustic, no vocals";
export const theBedThatCannotMove = taleScore(
	"the-bed-that-cannot-move",
	tale,
	{
		walks: ["clay-pavers"],
		sounds: {
			hall: around(
				"館の広間",
				"A wood fire crackling in a large old hall, wind outside",
				-37,
			),
			night: around(
				"夜の館",
				"Calm sea waves at night far away with a few crickets",
				-38,
			),
			feast: once(
				"百八人の宴",
				"A big crowd of men feasting and laughing loudly",
				3.8,
				-28,
			),
			burp: once(
				"げっぷ",
				"A big man doing one long deep loud burp",
				1.8,
				-20,
				{
					alone: true,
					takes: 3,
				},
			),
			loom: once(
				"機を織る",
				"Wooden sticks clacking together in a steady rhythm",
				3,
				-25,
			),
			dog: once("老犬が気づく", "An old dog whining happily", 2, -24, {
				above: 150,
				takes: 3,
			}),
			tub: once(
				"たらいをひっくり返す",
				"A metal basin knocked over with splashing water",
				2,
				-21,
				{ takes: 3 },
			),
			strain: once(
				"弓が曲がらない",
				"Old wood creaking slowly under a heavy weight",
				2,
				-23,
			),
			arrow: once(
				"矢が十二の穴を通る",
				"An arrow shot from a bow whooshing through the air",
				1.4,
				-20,
				{ above: 100, takes: 3 },
			),
			havoc: once(
				"食堂のようす",
				"Pots and furniture crashing in the next room",
				3.4,
				-26,
			),
			stone: fallOn.stone,
			gasp: lyres.gasp,
			lose: lyres.lose,
			glad: lyres.glad,
			"music-suitors": music(
				"BGM（百八人の求婚者）",
				`${lyre}, greedy feast, pompous and comic, stomping`,
				76,
				104,
			),
			"music-bow": music(
				"BGM（弓くらべ）",
				`${lyre}, sneaking disguise, suspense that grows step by step`,
				94,
				88,
			),
			"music-bed": music(
				"BGM（寝台のためし）",
				`${lyre}, cool and careful at first, then tender and warm, slow`,
				97,
				72,
			),
		},
		scenes: {
			suitors: { around: ["hall-1"], music: ["music-suitors-1"] },
			"bow-test": { around: ["hall-1"], music: ["music-bow-1"] },
			bed: { around: ["night-1"], music: ["music-bed-1"] },
		},
		deeds: [
			["「その間に、妻", "feast-1", 3],
			["「夫は、もう死んだ", "burp-1", 8.1],
			["「ペネロペは、昼", "loom-2", 0.8],
			["「百八人いて", "lose-1", 4],
			["「年老いた飼い犬", "dog-1", 3.6],
			["bow-test startle nurse", "gasp-1"],
			["「驚いた乳母は", "tub-1", 1.6],
			["bow-test use suitor bend", "strain-1", 1.2],
			["「曲がりも", "lose-2", 1.9],
			["bow-test startle suitor down", "stone-1", 0.35],
			["bow-test use beggar shoot", "arrow-1", 3.6],
			["「このあとの", "havoc-1", 1.4],
			["bed startle odysseus", "gasp-2"],
			["「ええ。動かして", "glad-1", 2.1],
		],
	},
);
