/** How the two notes that Einstein gave instead of a tip (../play/tales/instead-of-a-tip.json) are heard. */
import tale from "../play/tales/instead-of-a-tip.json" with { type: "json" };
import { cash, fallOn, gavel, hall, oldtime, pen, rimshot } from "./common";
import { around, music, once } from "./kinds";
import { taleScore } from "./tale";

const salon =
	"instrumental, 1920s hotel salon orchestra, violin, clarinet, piano and double bass, clear melody, acoustic, no vocals";
export const insteadOfATip = taleScore("instead-of-a-tip", tale, {
	walks: ["temple-veranda", "stone-square"],
	sounds: {
		room: around(
			"ホテルの部屋",
			"A quiet hotel room with a clock ticking softly",
			-39,
		),
		hall,
		horn: once("船の汽笛", "A big steamship horn blowing once", 3, -27),
		knock: once(
			"扉をたたく",
			"Someone knocking quickly on a wooden door",
			1.4,
			-21,
			{ above: 100 },
		),
		pockets: once(
			"ポケットを探る",
			"Hands rummaging in cloth pockets",
			2.6,
			-24,
			{ above: 200, takes: 3 },
		),
		paper: once(
			"紙を渡す",
			"A folded sheet of stiff old paper unfolded quickly, crisp rustling",
			1.4,
			-22,
			{ above: 200 },
		),
		murmur: once(
			"会場がざわつく",
			"A crowd in a hall murmuring excitedly",
			3.6,
			-28,
		),
		stone: fallOn.stone,
		pen,
		gavel,
		cash,
		rimshot,
		gasp: oldtime.gasp,
		lose: oldtime.lose,
		"music-hotel": music(
			"BGM（小銭が無い）",
			`${salon}, absent-minded and friendly, strolling, sly humour`,
			120,
			100,
		),
		"music-auction": music(
			"BGM（競り合い）",
			`${salon}, a bidding war, getting faster and more excited, comic`,
			90,
			132,
		),
	},
	scenes: {
		hotel: { around: ["room-1"], music: ["music-hotel-1"] },
		auction: { around: ["hall-1"], music: ["music-auction-1"] },
	},
	deeds: [
		["「一九二二年、秋", "horn-1", 1.8],
		["「授賞式には", "knock-1", 12.6],
		["hotel startle einstein", "gasp-1"],
		["「右のポケット", "pockets-1", 0.8],
		["「若者が断った", "pen-1", 9.6],
		["hotel give einstein note", "paper-1"],
		["「……読めません", "lose-1", 1.1],
		["「すると先生は", "pen-2", 1.6],
		["hotel give einstein second", "paper-2"],
		["open auctioneer box", "gavel-1"],
		["「一万、出ました", "gavel-1", 1.1],
		["auction startle auctioneer back", "gasp-2", 0.8],
		["「競り合いは", "murmur-1", 1],
		["auction startle auctioneer down", "stone-1", 0.35],
		["「ひ、百五十六", "gavel-1", 2.7],
		["「二枚目の", "cash-1", 5.8],
		["「いちばん高く", "rimshot-1", 7.3],
	],
});
