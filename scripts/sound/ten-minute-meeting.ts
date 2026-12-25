/** How the meeting that is over in ten minutes (../play/tales/ten-minute-meeting.json) is heard. */
import tale from "../play/tales/ten-minute-meeting.json" with { type: "json" };
import { cash, fallOn, gavel, modern, office, rimshot, tick } from "./common";
import { music, once } from "./kinds";
import { taleScore } from "./tale";

const combo =
	"instrumental, light comic jazz, clarinet, pizzicato bass, vibraphone and brushes, clear melody, no vocals";
export const tenMinuteMeeting = taleScore("ten-minute-meeting", tale, {
	walks: ["carpet-floor"],
	sounds: {
		office,
		adding: once(
			"計算する",
			"Someone tapping quickly on an old adding machine",
			2.4,
			-25,
			{ above: 150, takes: 3 },
		),
		carpet: fallOn.carpet,
		cash,
		gavel,
		rimshot,
		tick,
		gasp: modern.gasp,
		lose: modern.lose,
		"music-offer": music(
			"BGM（十億ドルの話）",
			`${combo}, a big secret offer, sneaking and excited`,
			50,
			112,
		),
		"music-board": music(
			"BGM（取締役会）",
			`${combo}, a very short meeting that does not end, dry and steady, small pauses`,
			120,
			100,
		),
		"music-after": music(
			"BGM（十五年後）",
			`${combo}, warm and amused, looking back, bouncing to a clear ending`,
			59,
			108,
		),
	},
	scenes: {
		offer: { around: ["office-1"], music: ["music-offer-1"] },
		board: { around: ["office-1"], music: ["music-board-1"] },
		after: { around: ["office-1"], music: ["music-after-1"] },
	},
	deeds: [
		["「値段は、十億", "cash-1", 2.1],
		["offer startle clerk", "gasp-1", 0.8],
		["「開会。売らない。閉会", "gavel-1", 3.3],
		["「書記の人、早すぎ", "tick-1", 4.6],
		["「話が、具体的に", "adding-1", 3.6],
		["board startle clerk", "carpet-1", 0.35],
		["「十億ドルあれば", "rimshot-1", 4.6],
		["「よくないです", "lose-2", 1.4],
		["「会社は、売られ", "gavel-1", 2],
		["after startle clerk", "carpet-2", 0.35],
		["「一兆！", "cash-2", 0.8],
		["「買おうとしたほう", "gasp-2", 2.5],
		["「議事録、書き直し", "gavel-1", 5.9],
	],
});
