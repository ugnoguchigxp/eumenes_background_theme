/** How the pilots are heard who do not keep the most important number in their heads (../play/tales/who-remembers-the-speed.json). */
import tale from "../play/tales/who-remembers-the-speed.json" with { type: "json" };
import { around, music, once } from "./kinds";
import { band, inOffice } from "./lessons";
import { taleScore } from "./tale";

export const whoRemembersTheSpeed = taleScore("who-remembers-the-speed", tale, {
	walks: ["carpet-floor"],
	sounds: {
		...inOffice.sounds,
		lounge: around(
			"操縦士の部屋",
			"A quiet airport lounge with a soft air conditioner hum",
			-38,
		),
		pages: once(
			"紙をめくる",
			"Pages of a paper booklet being flipped quickly",
			1.5,
			-23,
			{ above: 200 },
		),
		slide: once(
			"目印を滑らせる",
			"A small plastic slider clicking a few times",
			1.2,
			-20,
			{ above: 200 },
		),
		field: around(
			"滑走路のそば",
			"An open airfield with light wind over the grass",
			-37,
		),
		flyby: once(
			"飛行機が降りてくる",
			"A jet airliner flying low overhead",
			5,
			-28,
		),
		landing: once(
			"飛行機が降りる",
			"A jet airliner landing on a runway",
			4.6,
			-23,
			{ alone: true },
		),
		"music-number": music(
			"BGM（着陸の速さ）",
			`${band}, an important task ahead, attentive and quiet`,
			38,
			96,
		),
		"music-prepare": music(
			"BGM（三つの準備）",
			`${band}, neat and orderly, one step after the other`,
			48,
			104,
		),
		"music-landing": music(
			"BGM（着陸）",
			`${band}, high up in the air, calm and sure of itself`,
			54,
			92,
		),
	},
	scenes: {
		...inOffice.scenes,
		sky: { around: ["field-1"], music: ["music-number-1"] },
		number: { around: ["lounge-1"], music: ["music-number-1"] },
		prepare: { around: ["lounge-2"], music: ["music-prepare-1"] },
		check: { around: ["lounge-2"], music: ["music-number-1"] },
		landing: { around: ["lounge-1"], music: ["music-landing-1"] },
		touch: { around: ["field-2"], music: ["music-number-1"] },
	},
	deeds: [
		...inOffice.deeds,
		["「一つ目", "pages-1", 3.4],
		["「この目印を", "slide-1", 2.6],
		["「飛行機が、地面に", "flyby-1"],
		["touch wait usual", "landing-1"],
		["ask wait usual", "lose-1"],
		["「……それも、貼ります", "lose-2", 1.6],
		["「見れば分かる", "end-1", 4.6],
	],
});
