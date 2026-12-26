/** How the horse is heard that could do sums (../play/tales/clever-hans.json): its hoof above all, which is what it says. */
import tale from "../play/tales/clever-hans.json" with { type: "json" };
import { applause, courtyard, dusk, home, office, oldtime } from "./common";
import { around, music, once } from "./kinds";
import { taleScore } from "./tale";

const band =
	"small salon orchestra of the 1900s, clarinet, violin and upright bass, no drums, no vocals";

export const cleverHans = taleScore("clever-hans", tale, {
	walks: ["apartment-court", "canvas-tent", "herring-floor", "carpet-floor"],
	hoofs: {
		...once(
			"ひづめが石だたみを打つ",
			"One single horse hoof striking a cobblestone street once, clear clop",
			0.4,
			-17,
			{ above: 90 },
		),
		takes: 4,
	},
	knocks: {
		...once(
			"こぶしで机をたたく",
			"One single knuckle knock on a wooden table",
			0.3,
			-18,
			{ above: 90 },
		),
		takes: 3,
	},
	sounds: {
		courtyard,
		dusk,
		home,
		office,
		tent: around(
			"テントの中",
			"Inside a large canvas tent, cloth moving softly in a light wind",
			-37,
		),
		snow: around(
			"雪の中庭",
			"A silent snowy courtyard in winter, very faint wind",
			-39,
		),
		snort: once("馬が鼻を鳴らす", "A horse snorting once", 1.2, -21),
		neigh: once("馬がいななく", "A frightened horse neighing", 2.2, -20),
		crunch: once("馬がにんじんを食べる", "A horse crunching a carrot", 2, -26),
		flap: once(
			"布が風ではためく",
			"A big canvas tent flapping hard in a gust of wind",
			2,
			-22,
		),
		rope: once(
			"綱を引っぱる",
			"A leather harness and rope creaking under strain",
			2,
			-25,
		),
		applause,
		gasp: oldtime.gasp,
		lose: oldtime.lose,
		glad: oldtime.glad,
		end: oldtime.end,
		"music-court": music(
			"BGM（中庭の見物）",
			`${band}, light curious waltz on a sunny square, playful pizzicato`,
			100,
			112,
		),
		"music-lesson": music(
			"BGM（四年間の授業）",
			"warm gentle duet of cello and piano, evening light, patient and tender, no vocals",
			60,
			72,
		),
		"music-trick": music(
			"BGM（仕掛けをさがす）",
			`${band}, tiptoeing detective, comic, bassoon and pizzicato`,
			90,
			104,
		),
		"music-test": music(
			"BGM（実験）",
			"quiet investigation, ticking pizzicato strings, low clarinet, curious and tense, no drums, no vocals",
			90,
			88,
		),
		"music-teacher": music(
			"BGM（怒った先生）",
			"slow lonely solo cello with sparse piano, sad but dignified, no vocals",
			90,
			60,
		),
		"music-now": music(
			"BGM（いまの研究所）",
			"sparse modern electronic pulse with soft marimba, thoughtful, no vocals",
			70,
			90,
		),
	},
	scenes: {
		noon: { around: ["courtyard-1"], music: ["music-court-1"] },
		"straw-hats": { around: ["courtyard-1"], music: ["music-court-1"] },
		school: { around: ["dusk-1"], music: ["music-lesson-1"] },
		"where-is-the-trick": { around: ["courtyard-2"], music: ["music-trick-1"] },
		"a-stranger": { around: ["courtyard-2"], music: ["music-court-1"] },
		thirteen: { around: ["courtyard-1"], music: ["music-trick-1"] },
		"the-tent": { around: ["tent-1"], music: ["music-test-1"] },
		"the-eight": { around: ["tent-1"], music: ["music-test-1"] },
		blinders: { around: ["tent-2"], music: ["music-test-1"] },
		"the-angry-teacher": { around: ["dusk-1"], music: ["music-teacher-1"] },
		// (Nothing but the hoof from here on, until it is known what stops it.)
		"what-he-sees": { around: ["tent-2"], music: [] },
		"noon-again": { around: ["courtyard-1"], music: [] },
		"a-note": { around: ["tent-1"], music: ["music-test-1"] },
		"the-man-who-was-a-horse": { around: ["home-1"], music: ["music-trick-1"] },
		"the-report": { around: ["snow-1"], music: ["music-teacher-1"] },
		"the-machine": { around: ["office-1"], music: ["music-now-1"] },
		"the-car": { around: ["office-1"], music: ["music-now-1"] },
		"the-hat-was-close": { around: ["dusk-1"], music: ["music-court-1"] },
	},
	deeds: [
		["「……十二。合ってるわ", "applause-1", 0.2],
		["noon act eat", "crunch-1", 0.9],
		["school act eat", "crunch-2", 0.9],
		["straw-hats feel surprised", "gasp-1"],
		["「あの黒い帽子が", "snort-1", 2],
		["a-stranger feel surprised", "gasp-1"],
		["the-tent act shy", "flap-1"],
		["the-tent act shy", "neigh-1", 0.4],
		["the-tent act nip", "snort-2", 0.2],
		["the-eight feel surprised", "lose-1", 0.2],
		["「八。当たりです", "glad-1", 1.6],
		["blinders light gloom", "rope-1"],
		["blinders startle back", "neigh-2", 0.5],
	],
});
