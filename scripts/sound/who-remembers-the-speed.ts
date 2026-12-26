/** How the great detective is heard who looks for whoever remembers how fast an aeroplane is to land (../play/tales/who-remembers-the-speed.json). */
import tale from "../play/tales/who-remembers-the-speed.json" with { type: "json" };
import { fallOn, modern } from "./common";
import { around, music, once, stings } from "./kinds";
import { taleScore } from "./tale";

const sleuth =
	"instrumental, sneaky detective jazz, walking upright bass, vibraphone, muted trumpet and finger snaps, clear melody, no vocals";
export const whoRemembersTheSpeed = taleScore("who-remembers-the-speed", tale, {
	walks: ["carpet-floor"],
	sounds: {
		lounge: around(
			"空港の待合室",
			"A quiet airport lounge with a soft air conditioner hum",
			-38,
		),
		clue: stings("detective jazz, dry")(
			"名探偵の決めぜりふ",
			"One dramatic rising stab of muted trumpets and vibraphone, a detective points at somebody",
			1.8,
			-21,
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
		landing: once(
			"飛行機が降りる",
			"A jet airliner landing on a runway",
			4.6,
			-26,
		),
		carpet: fallOn.carpet,
		gasp: modern.gasp,
		lose: modern.lose,
		glad: modern.glad,
		end: modern.end,
		"music-lounge": music(
			"BGM（待合室）",
			`${sleuth}, mysterious and playful, a detective whom nobody has asked for`,
			80,
			108,
		),
		"music-clues": music(
			"BGM（証拠）",
			`${sleuth}, curious, clue after clue, one wrong guess after the other`,
			58,
			116,
		),
		"music-truth": music(
			"BGM（真相）",
			`${sleuth}, the case is solved, warm and clever, quietly proud`,
			104,
			100,
		),
	},
	scenes: {
		lounge: { around: ["lounge-1"], music: ["music-lounge-1"] },
		clues: { around: ["lounge-2"], music: ["music-clues-1"] },
		truth: { around: ["lounge-1"], music: ["music-truth-1"] },
	},
	deeds: [
		["「この名探偵が", "clue-1", 2.6],
		["「覚えていません", "gasp-1", 1.4],
		["lounge startle passenger down", "carpet-1", 0.35],
		["「まだ、乗って", "lose-1", 1.4],
		["「着陸の、三十分", "pages-1", 3.4],
		["「犯人は、その冊子だ", "clue-2", 0],
		["「でも、冊子は", "lose-2", 2.8],
		["「これは、速度計", "slide-1", 6.4],
		["「犯人は、速度計だ", "clue-1", 0],
		["「着陸のときは", "landing-1", 0],
		["「分かった！", "clue-2", 1],
		["「紙を、家に", "lose-1", 1.8],
		["「犯人は、あなただ", "end-1", 1.6],
	],
});
