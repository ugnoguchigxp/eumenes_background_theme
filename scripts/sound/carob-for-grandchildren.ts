/** How the man who slept for seventy years (../play/tales/carob-for-grandchildren.json) is heard. */
import tale from "../play/tales/carob-for-grandchildren.json" with { type: "json" };
import { fallOn, klezmer, river } from "./common";
import { around, music, once } from "./kinds";
import { taleScore } from "./tale";

const folk =
	"instrumental, old Middle Eastern folk music, oud, clarinet and frame drum, clear melody, acoustic, no vocals";
export const carobForGrandchildren = taleScore(
	"carob-for-grandchildren",
	tale,
	{
		walks: ["river-bank"],
		sounds: {
			dry: around(
				"日照りの広場",
				"Dry hot wind blowing over an empty stone square, a cicada far away",
			),
			river,
			drip: once(
				"ぽつぽつと降る",
				"A few single raindrops falling on dry ground",
				2.6,
				-22,
				{ above: 200, takes: 3 },
			),
			downpour: once(
				"樽の口ほどの大雨",
				"Extremely heavy rain pouring down and hammering on the ground",
				4.6,
				-24,
			),
			drizzle: once(
				"恵みの雨",
				"Gentle steady soft rain falling on leaves",
				5,
				-29,
			),
			rock: once(
				"岩が盛り上がる",
				"Heavy stone slabs grinding against each other",
				3.2,
				-23,
				{ above: 40 },
			),
			snore: once(
				"昼寝のいびき",
				"A man snoring softly and peacefully",
				3.2,
				-24,
				{ takes: 3 },
			),
			pods: once(
				"実を集める",
				"Dry seed pods dropped into a wicker basket",
				1.6,
				-22,
				{ above: 150 },
			),
			donkeys: once("ろばの群れ", "Several donkeys braying loudly", 3, -24, {
				takes: 3,
			}),
			stone: fallOn.stone,
			grass: fallOn.grass,
			gasp: klezmer.gasp,
			lose: klezmer.lose,
			"music-rain": music(
				"BGM（雨の注文）",
				`${folk}, stubborn and comic, a man arguing with the sky, medium tempo`,
				76,
				100,
			),
			"music-planting": music(
				"BGM（木を植える人）",
				`${folk}, calm and curious, slow walk in the morning, warm`,
				69,
				76,
			),
			"music-seventy": music(
				"BGM（七十年後）",
				`${folk}, waking up in a changed world, puzzled at first, then tender and hopeful`,
				75,
				84,
			),
		},
		scenes: {
			rain: { around: ["dry-1"], music: ["music-rain-1"] },
			planting: { around: ["river-2"], music: ["music-planting-1"] },
			seventy: { around: ["river-2"], music: ["music-seventy-1"] },
		},
		deeds: [
			["「神さまに向かって", "drip-1", 3.6],
			["「今度は、一粒が", "downpour-1", 1.6],
			["rain startle pupil down", "stone-1", 0.35],
			["「注文の多い人", "drizzle-1", 2.2],
			["planting startle honi", "gasp-1"],
			["「すると、岩が", "rock-1", 0.6],
			["「すると、岩が", "snore-1", 4.6],
			["pickUp grandson basket", "pods-1", 0.4],
			["seventy startle honi down", "grass-1", 0.35],
			["「自分のろばを", "donkeys-1", 2.6],
			["「それも、信じて", "lose-1", 1.8],
		],
	},
);
