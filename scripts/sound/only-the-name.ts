/** How Romeo and Juliet love for five days (../play/tales/only-the-name.json) is heard. */
import tale from "../play/tales/only-the-name.json" with { type: "json" };
import { harp, lutes } from "./common";
import { around, music, once } from "./kinds";
import { taleScore } from "./tale";

const lute =
	"instrumental, Italian Renaissance, lute, recorder and viola da gamba, clear melody, acoustic, no vocals";
export const onlyTheName = taleScore("only-the-name", tale, {
	walks: ["stone-square", "temple-veranda"],
	sounds: {
		town: around(
			"ヴェローナの広場",
			"An old Italian town square in the daytime with pigeons cooing",
		),
		night: around(
			"夜の庭",
			"A quiet garden on a summer night with crickets",
			-37,
		),
		dawn: around(
			"夜明け",
			"Birds singing softly at dawn near an old chapel",
			-37,
		),
		sigh: once("ため息", "A young man sighing deeply", 1.6, -22, {
			above: 150,
			takes: 3,
		}),
		bushes: once(
			"茂みに隠れる",
			"Someone pushing through rustling bushes",
			1.8,
			-23,
			{ above: 200 },
		),
		nightingale: once(
			"夜の鳥",
			"A small songbird chirping and trilling",
			4,
			-28,
			{
				above: 300,
			},
		),
		stumble: once(
			"つまずく",
			"Someone tripping over a wooden bucket",
			1.6,
			-20,
			{ takes: 3 },
		),
		toll: once(
			"遠くの教会の鐘",
			"A distant church bell tolling slowly three times over a city, soft and far away",
			7,
			-27,
		),
		harp,
		gasp: lutes.gasp,
		lose: lutes.lose,
		"music-street": music(
			"BGM（昼の恋）",
			`${lute}, exaggerated lovesick sighing, comic and light`,
			64,
			96,
		),
		"music-night": music(
			"BGM（夜の庭）",
			`${lute}, tender and playful, a secret meeting under the moon, slow`,
			102,
			72,
		),
		"music-dawn": music(
			"BGM（走る朝）",
			`${lute}, breathless running, quick and merry`,
			43,
			144,
		),
		"music-end": music(
			"BGM（名前だけ）",
			"instrumental, Italian Renaissance, solo viola da gamba and soft lute, sad, quiet and simple, very slow, no vocals",
			44,
			56,
		),
	},
	scenes: {
		street: { around: ["town-1"], music: ["music-street-1"] },
		night: { around: ["night-1"], music: ["music-night-1"] },
		dawn: { around: ["dawn-1"], music: ["music-dawn-1"] },
		end: { around: ["night-1"], music: ["music-end-1"] },
	},
	deeds: [
		["「その一方の", "sigh-1", 5.7],
		["「お相手は", "gasp-1", 2.6],
		["「そして、その夜", "harp-1", 5.4],
		["「昼のあれは", "lose-1", 2.9],
		["「ただし、そこは", "bushes-1", 6.4],
		["night walk romeo meeting-beside", "bushes-2", 0.3],
		["「だれ！", "gasp-2"],
		["「おやすみなさい", "nightingale-1", 5.6],
		["dawn startle friar", "gasp-1"],
		["「もう、走って", "stumble-1", 1.7],
		["「そのとおりに", "toll-1", 6.8],
	],
});
