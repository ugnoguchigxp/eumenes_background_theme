/** How the bride with the beard (../play/tales/thor-the-bride.json) is heard; its voices are written there. */
import tale from "../play/tales/thor-the-bride.json" with { type: "json" };
import { form } from "../../src/play";
import { fallOn, feet } from "./common";
import { music, once, stings } from "./kinds";
import { place, type Score, type Sound, step, takesOf } from "./score";
import { writtenIn } from "./written";

const sting = stings("Nordic folk, nyckelharpa and jaw harp, dry");
const folk =
	"instrumental, Nordic folk music, nyckelharpa, wooden flute, jaw harp and hand drum, clear melody, acoustic, comic, no vocals";

const slabs = feet["slab-floor"];
const sounds = {
	pond: {
		means: "雪の日の、神々の国の水辺",
		task: "sound-effect",
		prompt: `Soft cold wind over a snowy forest, very calm, ${place}`,
		seconds: 30,
		takes: 2,
		loud: -36,
		goes: "steady",
	},
	fire: {
		means: "冬の夜の、巨人の館の広間",
		task: "sound-effect",
		prompt: `A wood fire crackling in a large old hall, wind outside, ${place}`,
		seconds: 30,
		takes: 2,
		loud: -36,
		goes: "steady",
	},
	"step-snow": step(
		"足音（雪）",
		"of a heavy boot crunching into fresh snow",
		-25,
	),
	"step-stone": slabs.sound,
	wings: once(
		"羽の衣で飛ぶ",
		"A large bird flapping its wings and flying away",
		2.6,
		-24,
		{ above: 150 },
	),
	snort: once("鼻息", "A big horse snorting loudly once", 1.4, -17, {
		alone: true,
		takes: 3,
	}),
	quake: once(
		"館が揺れる",
		"A deep earthquake rumble shaking an old wooden house",
		3.4,
		-22,
		{ above: 30 },
	),
	beads: once(
		"首飾りがはじけ飛ぶ",
		"A pearl necklace snapping and its beads scattering over a stone floor",
		2.4,
		-20,
		{ above: 200, takes: 3 },
	),
	jingle: once("首飾りを持つ", "Gold jewellery jingling in a hand", 1.4, -24, {
		above: 200,
	}),
	gasp: sting(
		"ぎょっとする",
		"One sudden loud startled stab of plucked strings, comic shock",
		1.4,
		-20,
	),
	fall: once(
		"雪に尻もち",
		"A heavy person falling on their backside into snow, one soft thud",
		1.2,
		-18,
	),
	"fall-stone": fallOn.stone,
	reveal: sting(
		"花嫁の登場",
		"A proud wedding fanfare on one old wooden horn that cracks on its last note, comic",
		3,
		-20,
	),
	belly: once("おなかが鳴る", "A very loud hungry stomach growling", 2.4, -18, {
		alone: true,
		takes: 3,
	}),
	burp: once("げっぷ", "A big man doing one long deep loud burp", 1.8, -18, {
		alone: true,
		takes: 3,
	}),
	bone: once("骨が皿に落ちる", "A bone dropped on a metal plate", 1.2, -22, {
		above: 150,
	}),
	cloth: once(
		"ベールを上げ下げする",
		"A light silk cloth swishing softly once",
		1.2,
		-25,
		{ above: 200 },
	),
	crack: once(
		"ハンマーに落ちる雷",
		"One short sharp thunderclap, very close",
		2.4,
		-18,
		{ above: 40, takes: 3 },
	),
	slam: once(
		"巨人が倒れる",
		"A giant heavy body falling flat on a stone floor, one deep thud",
		1.8,
		-16,
		{ above: 30, takes: 3 },
	),
	charm: sting(
		"うっとりする",
		"A dreamy love-struck harp glissando with a sweet fiddle slide, comic",
		2.4,
		-22,
	),
	eyes: once("目が燃える", "A sudden whoosh of fire flaring up", 1.8, -18, {
		alone: true,
	}),
	lift: once(
		"ハンマーを持ち上げる",
		"A heavy iron hammer scraping over stone and being lifted",
		1.8,
		-21,
	),
	laugh: once(
		"胸の中の大笑い",
		"A big man laughing deeply and heartily behind a thick wall, muffled",
		3.6,
		-25,
		{ takes: 3 },
	),
	thunder: once(
		"雷",
		"One huge close thunderclap, then rolling thunder that dies away",
		5.6,
		-15,
		{ above: 25, alone: true, takes: 3 },
	),
	end: sting(
		"おしまい",
		"One long wobbling twang of a jaw harp, then a short fiddle slide up",
		2.6,
		-21,
	),
	"music-stolen": music(
		"BGM（消えたハンマー）",
		`${folk}, grumpy and stomping, a big man searching everywhere, medium tempo`,
		100,
		104,
	),
	"music-dressed": music(
		"BGM（花嫁の出来上がり）",
		`${folk}, mock solemn wedding march, slow and wobbly`,
		50,
		84,
	),
	"music-wedding": music(
		"BGM（巨人の宴）",
		`${folk}, heavy pompous giants' feast, low drums and bagpipe drone`,
		35,
		92,
	),
	"music-eaten": music(
		"BGM（八日間）",
		`${folk}, sneaky tiptoeing plucked strings, short phrases with pauses`,
		65,
		100,
	),
	"music-bringing": music(
		"BGM（返ってきたハンマー）",
		"instrumental, Nordic folk music, solemn low strings and a slow frame drum, suspense that grows step by step, no vocals",
		50,
		76,
	),
	"music-home": music(
		"BGM（帰り道）",
		`${folk}, warm and cheerful walk home, light and bouncing`,
		40,
		108,
	),
} satisfies Record<string, Sound>;

const snow = takesOf("step-snow", sounds["step-snow"]);
export const thorTheBride: Score = {
	title: tale.title,
	work: "scripts/play/tales/thor-the-bride.json",
	out: "verification-reports/sound/thor-the-bride",
	sounds,
	heard: {
		...writtenIn(form.parse(tale), {
			steps: {
				"log-yard": snow,
				"slab-floor": takesOf(slabs.name, slabs.sound),
			},
			wet: [],
		}),
		scenes: {
			stolen: { around: ["pond-1"], music: ["music-stolen-1"] },
			dressed: { around: ["pond-1"], music: ["music-dressed-1"] },
			wedding: { around: ["fire-1"], music: ["music-wedding-1"] },
			eaten: { around: ["fire-1"], music: ["music-eaten-1"] },
			bringing: { around: ["fire-1"], music: ["music-bringing-1"] },
			home: { around: ["pond-1"], music: ["music-home-1"] },
		},
		deeds: [
			{ event: "「無い。無いぞ", clip: "gasp-1" },
			{ event: "「いたずらの神ロキ", clip: "wings-1", after: 2.6 },
			{ event: "「絶対に、いや", clip: "gasp-2" },
			{ event: "「女神が怒って", clip: "snort-1", after: 0.9 },
			{ event: "「女神が怒って", clip: "quake-1", after: 2.2 },
			{ event: "「女神が怒って", clip: "beads-3", after: 5.4 },
			{ event: "stolen startle down", clip: "fall-1", after: 0.35 },
			{ event: "dressed wait long", clip: "reveal-2" },
			{ event: "pickUp necklace", clip: "jingle-1", after: 1 },
			{ event: "「はい、花嫁さん", clip: "jingle-2", after: 2.6 },
			{ event: "dressed use veil", clip: "cloth-1", after: 1.2 },
			{ event: "wedding wait", clip: "belly-2" },
			{ event: "eaten wait long", clip: "burp-3", after: 0.5 },
			{ event: "「全部、花嫁", clip: "bone-1", after: 1.8 },
			{ event: "「あんなに大口", clip: "gasp-1" },
			{ event: "「かわいいやつ", clip: "charm-1", after: 0.8 },
			{ event: "eaten use veil", clip: "cloth-2", after: 1.4 },
			{ event: "eaten wait usual", clip: "eyes-2" },
			{ event: "eaten startle down", clip: "fall-stone-1", after: 0.35 },
			{ event: "「なんと、いじらしい", clip: "charm-2", after: 1 },
			{ event: "bringing pickUp hammer", clip: "lift-1", after: 0.9 },
			{ event: "「原作によれば", clip: "laugh-3", after: 2.2 },
			{ event: "「その声は", clip: "gasp-2" },
			{ event: "bringing use veil", clip: "cloth-1", after: 1.1 },
			{ event: "bringing cast hammer", clip: "crack-3" },
			{ event: "bringing cast thrym", clip: "thunder-1" },
			{ event: "bringing startle flat", clip: "slam-2", after: 0.9 },
			{ event: "home pickUp hammer", clip: "lift-2", after: 0.9 },
			{ event: "home wait long", clip: "end-2" },
		],
	},
};
