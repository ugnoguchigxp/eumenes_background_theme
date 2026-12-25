/** How the rocket that flew at the fourth try (../play/tales/fourth-launch.json) is heard. */
import tale from "../play/tales/fourth-launch.json" with { type: "json" };
import { cheer, fallOn, modern, rimshot, rocket } from "./common";
import { around, music, once } from "./kinds";
import { taleScore } from "./tale";

const band =
	"instrumental, suspenseful heist comedy, plucked bass, muted trumpet, vibraphone and ticking hi-hat, clear melody, no vocals";
export const fourthLaunch = taleScore("fourth-launch", tale, {
	walks: ["station-platform", "old-house"],
	sounds: {
		control: around(
			"管制室",
			"A quiet control room with soft computer hum and faint beeps",
			-38,
		),
		cargo: around(
			"輸送機の中",
			"Inside a military cargo plane in flight, a steady low engine drone",
			-35,
		),
		boom: once("失敗", "One distant deep explosion", 2.6, -21, {
			above: 30,
			takes: 3,
		}),
		clang: once(
			"ロケットが追突する",
			"Two big metal tanks colliding with one loud clang",
			1.6,
			-19,
		),
		dent: once(
			"機体がへこむ",
			"A big metal sheet buckling with one loud bang",
			1.6,
			-19,
			{ takes: 3 },
		),
		straw: once(
			"紙パックを吸う",
			"Someone slurping the last of a drink through a straw",
			1.8,
			-22,
			{ above: 150 },
		),
		hiss: once(
			"空気が入る",
			"Air rushing through a valve with a loud hiss",
			2.4,
			-23,
			{ above: 200 },
		),
		drag: once(
			"引きずられる",
			"Something heavy dragged over a rough metal floor",
			2.8,
			-23,
		),
		pop: once(
			"元の形に戻る",
			"A dented metal can popping back into shape",
			1,
			-18,
			{ takes: 3 },
		),
		wrench: once(
			"組み直す",
			"An electric drill driving screws into metal",
			2.4,
			-27,
		),
		clunk: once(
			"切り離し",
			"A heavy mechanical latch releasing with a clunk",
			1.4,
			-20,
		),
		stone: fallOn.stone,
		rocket,
		cheer,
		rimshot,
		gasp: modern.gasp,
		lose: modern.lose,
		"music-before": music(
			"BGM（三回の失敗）",
			`${band}, three failures in a row, sneaking and dry, then a new plan`,
			66,
			108,
		),
		"music-plane": music(
			"BGM（飛行機の中）",
			`${band}, hectic and urgent, racing against the clock, fast`,
			91,
			144,
		),
		"music-launch": music(
			"BGM（四度目）",
			"instrumental, tense quiet pulse of strings and piano growing slowly, then bright and triumphant with brass, no vocals",
			81,
			110,
		),
	},
	scenes: {
		before: { around: ["control-1"], music: ["music-before-1"] },
		plane: { around: ["cargo-1"], music: ["music-plane-1"] },
		launch: { around: ["control-1"], music: ["music-launch-1"] },
	},
	deeds: [
		["「マスク氏が用意した", "boom-1", 4.9],
		["「二回目、失敗", "boom-2", 1.7],
		["before startle ann down", "stone-1", 0.35],
		["「三回目も、失敗", "boom-3", 1.9],
		["「算数なら", "lose-2", 2.4],
		["「切り離した一段目", "clang-1", 4.9],
		["「この家を、その飛行機", "dent-1", 7.4],
		["「外の気圧が", "straw-1", 8.6],
		["「ダンは、暗い", "hiss-1", 6.4],
		["「爆発だ", "gasp-1"],
		["「早とちりした", "drag-1", 6],
		["plane startle dunn down", "stone-2", 0.35],
		["「ロケットは、ぽこん", "pop-3", 1],
		["「ふつうに直せば", "wrench-1", 5.4],
		["「発射", "rocket-1", 0.8],
		["「一段目、切り離し", "clunk-1", 1.6],
		["「そして、軌道に", "cheer-1", 2.4],
		["「三度目は、もう", "rimshot-1", 2.5],
	],
});
