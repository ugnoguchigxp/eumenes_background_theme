/** How a joke is thanked for with pasta (../play/tales/three-baskets-of-pasta.json) is heard. */
import tale from "../play/tales/three-baskets-of-pasta.json" with { type: "json" };
import {
	applause,
	audience,
	doorbell,
	fallOn,
	modern,
	office,
	rimshot,
} from "./common";
import { around, music, once } from "./kinds";
import { taleScore } from "./tale";

export const threeBasketsOfPasta = taleScore("three-baskets-of-pasta", tale, {
	walks: ["old-house"],
	sounds: {
		party: around(
			"授賞式の会場",
			"A large ballroom with glasses clinking softly and a distant crowd",
			-38,
		),
		home: office,
		crickets: once(
			"だれからも来ない",
			"Crickets chirping in an awkward silence",
			1.8,
			-24,
			{ above: 300, alone: true, takes: 3 },
		),
		basket: once(
			"重いかごを置く",
			"A heavy wicker basket dropped on a wooden floor",
			1.2,
			-20,
			{ takes: 3 },
		),
		pasta: once(
			"乾いたパスタ",
			"Dry pasta poured rattling into a bowl",
			2.2,
			-23,
			{ above: 200, takes: 3 },
		),
		stone: fallOn.stone,
		wood: fallOn.wood,
		audience,
		applause,
		doorbell,
		rimshot,
		gasp: modern.gasp,
		"music-globes": music(
			"BGM（授賞式）",
			"instrumental, glamorous awards show big band, brass, piano and brushes, swinging and cheeky, no vocals",
			64,
			128,
		),
		"music-flowers": music(
			"BGM（花を贈る）",
			"instrumental, light Italian comedy, mandolin and accordion, waiting politely, no vocals",
			36,
			96,
		),
		"music-delivery": music(
			"BGM（三かご）",
			"instrumental, lively Italian tarantella, mandolin, accordion and tambourine, more and more, comic, no vocals",
			69,
			144,
		),
		"music-show": music(
			"BGM（乾いたパスタ）",
			"instrumental, relaxed late night show jazz, saxophone, piano, upright bass and brushes, smiling, no vocals",
			61,
			104,
		),
	},
	scenes: {
		globes: { around: ["party-1"], music: ["music-globes-1"] },
		flowers: { around: ["home-1"], music: ["music-flowers-1"] },
		delivery: { around: ["home-1"], music: ["music-delivery-1"] },
		show: { around: ["home-1"], music: ["music-show-1"] },
	},
	deeds: [
		["「司会は、ニッキー", "applause-1", 1.6],
		["globes startle leo back", "gasp-1"],
		["「好きな食べ物は", "audience-1", 4.2],
		["globes startle leo down", "stone-1", 0.35],
		["look nikki door", "crickets-1", 1.2],
		["「一人だけ", "doorbell-1", 2],
		["「まず、一つ", "basket-1", 0.6],
		["「はい。", "basket-2", 0.6],
		["「そして、二つ目", "basket-3", 1.7],
		["putDown nikki basket-a", "basket-1"],
		["「最後に、三つ目", "basket-2", 2.4],
		["delivery startle nikki", "gasp-2"],
		["delivery startle courier", "wood-1", 0.35],
		["「パスタ、パスタ", "pasta-1", 3.4],
		["「お花を贈った", "audience-2", 8.9],
		["「でも、好きな子", "pasta-2", 5],
		["「乾いたパスタは", "rimshot-1", 3.7],
	],
});
