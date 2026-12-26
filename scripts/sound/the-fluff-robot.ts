/** How the robot is heard that lays fluff on batteries, and he who made it better before he asked what for (../play/tales/the-fluff-robot.json). */
import tale from "../play/tales/the-fluff-robot.json" with { type: "json" };
import { around, music, once } from "./kinds";
import { band, inOffice } from "./lessons";
import { taleScore } from "./tale";

export const theFluffRobot = taleScore("the-fluff-robot", tale, {
	walks: ["carpet-floor", "painted-floor"],
	sounds: {
		...inOffice.sounds,
		plant: around(
			"電池の工場",
			"A large factory hall with a steady low hum of machines and distant clanks",
			-37,
		),
		servo: once(
			"ロボットが動く",
			"A robot arm moving with an electric servo whir",
			1.8,
			-22,
		),
		fails: once(
			"ロボットが止まる",
			"A machine powering down with a falling electric whine",
			1.8,
			-21,
		),
		glue: once(
			"のりを、ちょん、ちょん",
			"Two small wet blobs squirted from a tube",
			1.2,
			-21,
			{ above: 200 },
		),
		"music-choking": music(
			"BGM（止まる工場）",
			`${band}, tense and stumbling, a machine that keeps on failing`,
			36,
			104,
		),
		"music-better": music(
			"BGM（ロボットを直す）",
			`${band}, faster and faster, busy and eager`,
			40,
			126,
		),
		"music-what-for": music(
			"BGM（何のため）",
			`${band}, puzzled, slow and quiet, somebody asks from door to door`,
			82,
			88,
		),
		"music-rule": music(
			"BGM（五つの順番）",
			`${band}, clear and honest, counting up step by step`,
			58,
			96,
		),
	},
	scenes: {
		...inOffice.scenes,
		choking: { around: ["plant-1"], music: ["music-choking-1"] },
		better: { around: ["plant-2"], music: ["music-better-1"] },
		"what-for": { around: ["plant-1"], music: ["music-what-for-1"] },
		listen: { around: ["plant-2"], music: ["music-what-for-1"] },
		rule: { around: ["plant-1"], music: ["music-rule-1"] },
	},
	deeds: [
		...inOffice.deeds,
		["「仕事の流れ", "servo-1"],
		["「また、マットを", "fails-1", 2.2],
		["「もっと、良い", "servo-2", 3],
		["「のりは", "glue-1", 3.6],
		["「何度も直してもらった", "fails-2", 3],
		["「……三か月、かかりました", "lose-1", 1.8],
		["「いらない仕事は", "end-1", 5.4],
	],
});
