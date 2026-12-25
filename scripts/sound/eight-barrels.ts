/** How the serpent with eight heads (../play/tales/eight-barrels.json) is heard; its voices are written there. */
import tale from "../play/tales/eight-barrels.json" with { type: "json" };
import { form } from "../../src/play";
import { feet } from "./common";
import { music, once, stings } from "./kinds";
import { place, type Score, type Sound, takesOf } from "./score";
import { writtenIn } from "./written";

const sting = stings("Japanese folk, shamisen and wooden clappers, dry");
const folk =
	"instrumental, Japanese folk music, shamisen, koto, bamboo flute and small taiko drum, clear melody, acoustic, comic, no vocals";

const pebbles = feet["river-bank"];
const sounds = {
	"step-stones": pebbles.sound,
	river: {
		means: "昼の川",
		task: "sound-effect",
		prompt: `A gentle stream of water flowing, birds chirping far away, ${place}`,
		seconds: 30,
		takes: 2,
		loud: -36,
		goes: "steady",
	},
	basin: {
		means: "滝つぼ",
		task: "sound-effect",
		prompt: `A waterfall pouring into a deep pool among rocks, steady, ${place}`,
		seconds: 30,
		takes: 2,
		loud: -35,
		goes: "steady",
	},
	fish: once(
		"箸を水から拾う",
		"A hand reaching into water and lifting something out, a small splash and drips",
		1.8,
		-22,
		{ above: 150 },
	),
	gasp: sting(
		"ぎょっとする",
		"One sudden loud pluck of banjo strings, comic shock",
		1.4,
		-20,
	),
	propose: stings("solo concert harp, no percussion")(
		"いきなりの求婚",
		"A dreamy love-struck harp glissando with a sweet flute, comic",
		2,
		-22,
	),
	gather: once(
		"魔法が集まる",
		"Tiny glass bells swirling faster and faster, rising magical shimmer",
		2,
		-23,
		{ above: 200, takes: 3 },
	),
	changed: once(
		"姫がくしに変わる",
		"One big soft whoosh of wind, then sparkling chimes fading away",
		2,
		-20,
		{ above: 150, takes: 3 },
	),
	rattle: once(
		"くしが鳴る",
		"Small wooden sticks rattling quickly against each other",
		1.4,
		-21,
		{ above: 200, takes: 3 },
	),
	cork: once(
		"樽を持ち上げる",
		"Old wood creaking slowly under a heavy weight",
		2,
		-23,
	),
	thud: once(
		"樽を置く",
		"A heavy wooden barrel dropped on the ground, one deep thud",
		1.2,
		-19,
	),
	back: once(
		"腰が鳴る",
		"Bones cracking loudly, one quick row of cracks",
		1.2,
		-18,
		{ above: 200, takes: 3 },
	),
	fall: once(
		"草の上に尻もち",
		"A heavy person falling on their backside on grass, one soft thud",
		1.2,
		-19,
	),
	quake: once(
		"大蛇が来る",
		"A deep earthquake rumble with huge slow heavy footsteps",
		3.4,
		-19,
		{ above: 30, alone: true },
	),
	hiss: once(
		"大蛇の息",
		"A giant snake hissing slowly, deep and very close",
		2.4,
		-20,
		{ above: 60, alone: true, takes: 3 },
	),
	gulp: once(
		"八つの頭が飲む",
		"A huge animal gulping down water loudly and greedily",
		2.5,
		-18,
		{ alone: true, takes: 3 },
	),
	snore: once(
		"八つの頭のいびき",
		"A very big man snoring loudly and deeply",
		3.6,
		-18,
		{ alone: true, takes: 3 },
	),
	chip: once(
		"剣の刃が欠ける",
		"Two swords clashing once, a loud ringing metal clang",
		1.8,
		-17,
		{ above: 200, alone: true, takes: 3 },
	),
	slash: once(
		"首を斬る",
		"A sword swishing fast through the air and cutting into a melon",
		1.2,
		-18,
		{ above: 100, takes: 3 },
	),
	rolls: once(
		"首が落ちる",
		"A heavy pumpkin falling on soft earth, one dull thud, then rolling",
		1.8,
		-18,
		{ alone: true, takes: 3 },
	),
	flops: once(
		"尾の先が落ちる",
		"A big wet fish flopping down on the ground, one slap",
		1.4,
		-20,
		{ takes: 3 },
	),
	pulled: once(
		"剣を引き抜く",
		"A sword slowly drawn out of its metal sheath, ringing",
		1.8,
		-21,
		{ above: 200, takes: 3 },
	),
	shine: once("草薙の剣", "Bright wind chimes ringing and shimmering", 3, -24, {
		above: 200,
		takes: 3,
	}),
	end: sting(
		"おしまい",
		"Two quick wooden clapper hits, then one last low shamisen note, comic",
		2.4,
		-20,
	),
	"music-exile": music(
		"BGM（追い出された神）",
		`${folk}, a big sulky man walking alone, plodding, medium tempo`,
		35,
		92,
	),
	"music-tears": music(
		"BGM（泣いている家族）",
		`${folk}, mock tragic bamboo flute, slow and sorry for itself`,
		60,
		72,
	),
	"music-brewing": music(
		"BGM（くしと酒の支度）",
		`${folk}, busy work song, bouncing, light and hurried`,
		60,
		116,
	),
	"music-serpent": music(
		"BGM（八つの門、八つの樽）",
		"instrumental, Japanese low taiko drums and a droning bamboo flute, suspense that sneaks on tiptoe, comic, no vocals",
		55,
		80,
	),
	"music-blade": music(
		"BGM（尾の中の剣）",
		"instrumental, Japanese court music, mouth organ, koto and soft low drum, wonder and mystery, slow, no vocals",
		45,
		66,
	),
	"music-house": music(
		"BGM（新しい家）",
		`${folk}, warm and tender morning, gentle koto, light and happy`,
		75,
		96,
	),
} satisfies Record<string, Sound>;

export const eightBarrels: Score = {
	title: tale.title,
	work: "scripts/play/tales/eight-barrels.json",
	out: "verification-reports/sound/eight-barrels",
	sounds,
	heard: {
		// (Nobody walks in it.)
		...writtenIn(form.parse(tale), {
			steps: { "river-bank": takesOf(pebbles.name, pebbles.sound) },
			wet: [],
		}),
		scenes: {
			exile: { around: ["river-2"], music: ["music-exile-1"] },
			tears: { around: ["river-2"], music: ["music-tears-1"] },
			hidden: { around: ["river-2"], music: ["music-brewing-1"] },
			worn: { around: ["river-2"], music: ["music-brewing-1"] },
			brewing: { around: ["river-2"], music: ["music-brewing-1"] },
			shaking: { around: ["basin-1"], music: ["music-serpent-1"] },
			drinks: { around: ["basin-1"], music: ["music-serpent-1"] },
			sleeps: { around: ["basin-1"], music: ["music-serpent-1"] },
			drunk: { around: ["basin-1"], music: ["music-serpent-1"] },
			slain: { around: ["basin-1"], music: ["music-serpent-1"] },
			blade: { around: ["basin-1"], music: ["music-blade-1"] },
			found: { around: ["basin-1"], music: ["music-blade-1"] },
			returned: { around: ["river-2"], music: ["music-house-1"] },
			house: { around: ["river-2"], music: ["music-house-1"] },
		},
		deeds: [
			{ event: "exile pickUp chopsticks", clip: "fish-1", after: 0.2 },
			{ event: "tears startle susanoo", clip: "gasp-1" },
			{ event: "tears startle father", clip: "propose-1" },
			{ event: "「あの、私の", clip: "gasp-2" },
			{ event: "hidden cast kushinada", clip: "gather-2", after: 0.4 },
			// (It is there after some 2.9 seconds, and she is a comb one later.)
			{ event: "hidden cast kushinada", clip: "changed-2", after: 2.6 },
			{ event: "「くしは、何か", clip: "rattle-1", after: 0.4 },
			{ event: "pickUp barrel", clip: "cork-1" },
			{ event: "putDown barrel", clip: "thud-1", after: 0.2 },
			{ event: "「こ、腰が", clip: "back-1" },
			{ event: "brewing startle down", clip: "fall-1", after: 0.35 },
			{ event: "shaking startle susanoo", clip: "quake-1" },
			{ event: "drinks wait usual", clip: "hiss-1" },
			{ event: "「八つの頭が、いっせいに", clip: "gulp-1" },
			{ event: "sleeps wait long", clip: "snore-2" },
			// (A blade comes down on what it strikes some 1.7 seconds after it is taken up.)
			{ event: "swing neck", clip: "slash-3", after: 1.55 },
			{ event: "comeOpen neck", clip: "rolls-2", after: 0.5 },
			{ event: "swing tail", clip: "chip-3", after: 1.68 },
			{ event: "comeOpen tail", clip: "flops-2", after: 0.5 },
			{ event: "pickUp kusanagi", clip: "pulled-2", after: 1 },
			{ event: "「これは、姉上に", clip: "shine-1" },
			{ event: "「髪のくしが", clip: "rattle-2", after: 0.8 },
			{ event: "house startle down", clip: "fall-1", after: 0.35 },
			{ event: "house wait long", clip: "end-2" },
		],
	},
};
