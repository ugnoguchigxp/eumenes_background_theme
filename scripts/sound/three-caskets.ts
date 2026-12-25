/** How the three caskets (../play/tales/three-caskets.json) are heard. */
import {
	close,
	type Heard,
	place,
	type Score,
	type Sound,
	step,
	takesOf,
} from "./score";

/** Something that is over at once. */
const once = (
	means: string,
	prompt: string,
	seconds: number,
	loud: number,
	more: Partial<Sound> = {},
): Sound => ({
	means,
	task: "sound-effect",
	prompt: `${prompt}, ${close}`,
	seconds: Math.ceil(seconds + 0.6),
	takes: 2,
	loud,
	goes: { once: seconds },
	above: 70,
	...more,
});
/** A few notes that say what to think of it. */
const sting = (
	means: string,
	prompt: string,
	seconds: number,
	loud: number,
): Sound => ({
	means,
	task: "music",
	prompt: `${prompt}, very short musical sting, Renaissance instruments, dry, no drums, no vocals`,
	seconds: Math.ceil(seconds + 1),
	takes: 2,
	loud,
	goes: { once: seconds },
	above: 60,
	alone: true,
});
const lute =
	"instrumental, Italian Renaissance, solo lute and soft recorder, light and witty, clear melody, acoustic, no vocals";
const music = (
	means: string,
	prompt: string,
	seconds: number,
	bpm: number,
): Sound => ({
	means,
	task: "music",
	prompt,
	seconds,
	bpm,
	takes: 1,
	loud: -29,
});

const sounds = {
	canal: {
		means: "運河のそばの石の広場（昼）",
		task: "sound-effect",
		prompt: `Gentle water lapping against a stone quay, steady small waves, a pigeon cooing now and then, calm morning, ${place}`,
		seconds: 30,
		takes: 3,
		loud: -36,
		goes: "steady",
	},
	dusk: {
		means: "運河のそばの石の広場（夕方）",
		task: "sound-effect",
		prompt: `A quiet stone square beside a canal in the evening, small waves lapping slowly against stone, a few crickets, very calm, ${place}`,
		seconds: 30,
		takes: 2,
		loud: -37,
		goes: "steady",
	},
	bells: once(
		"遠くの教会の鐘",
		"A distant church bell tolling slowly three times over a city, soft and far away",
		7,
		-27,
	),
	"step-stone": step(
		"足音（石畳）",
		"of a leather sole on hard stone paving",
		-26,
	),
	coin: once(
		"小銭が1枚だけ落ちて回る",
		"One small coin dropped on a stone floor, bouncing, spinning and settling",
		2.2,
		-20,
	),
	blade: once(
		"刃物",
		"A long steel knife drawn slowly out of its sheath, one bright metallic ring",
		1.8,
		-20,
		{ above: 200 },
	),
	latch: once(
		"金の箱が開く",
		"An ornate metal latch clicking open, then the hinges of a small treasure chest creaking slowly",
		2.4,
		-20,
	),
	chime: once(
		"銀の箱が開く",
		"A small crystal bell struck once, one bright clear high ringing tone that slowly fades",
		2.4,
		-21,
	),
	slab: once(
		"鉛の箱が開く",
		"A very heavy metal lid dragged open slowly, deep scraping, then one dull heavy clank",
		2.6,
		-19,
	),
	drone: sting(
		"箱を開ける間の緊張",
		"Suspense, quiet low viola da gamba tremolo growing slowly louder and stopping unresolved",
		2.6,
		-23,
	),
	bones: once(
		"どくろの歯が鳴る",
		"Dry bones and teeth rattling and clacking quickly, hollow wooden clatter",
		1.8,
		-19,
		{ above: 150 },
	),
	gasp: sting(
		"ぎょっとする",
		"One sudden loud dissonant stab of plucked strings, startled, comic shock",
		1.4,
		-20,
	),
	fall: once(
		"尻もち",
		"A person falling down on their backside on stone paving, one soft heavy thud with rustling cloth",
		1.2,
		-18,
	),
	lose: sting(
		"外れ",
		"Three slow descending comic notes on a bassoon, sad failure, clumsy",
		3,
		-20,
	),
	jester: once(
		"あほうの鈴",
		"A tambourine shaken quickly twice, bright metal jingles",
		1.8,
		-21,
		{ above: 300 },
	),
	win: sting(
		"当たり",
		"Short bright triumphant fanfare of two trumpets and a lute, joyful, ending on a major chord",
		4,
		-21,
	),
	paper: once(
		"手紙を開く",
		"A folded sheet of stiff old paper unfolded quickly, crisp rustling",
		1.4,
		-22,
		{ above: 200 },
	),
	storm: once(
		"嵐で船が壊れる",
		"Violent storm on the ocean, howling wind, huge waves crashing over a ship, distant thunder",
		4.6,
		-22,
	),
	staff: once(
		"開廷",
		"A heavy wooden staff struck three times slowly on a stone floor in a large echoing hall",
		3,
		-19,
	),
	ting: once(
		"種明かし",
		"One single cheerful ding of a small bright desk bell, clear and short",
		1.4,
		-20,
		{ above: 200, alone: true },
	),
	song: {
		means: "ポーシャが歌わせる歌",
		task: "music",
		prompt:
			"Renaissance English madrigal, one clear sweet soprano voice singing slowly with solo lute accompaniment, tender, gently playful, clear diction, sparse",
		lyrics:
			"[verse]\nTell me where is fancy bred,\nOr in the heart or in the head?\nHow begot, how nourished?",
		language: "en",
		seconds: 16,
		takes: 4,
		loud: -19,
		alone: true,
	},
	"music-debt": music(
		"BGM（借金）",
		`${lute}, playful, sneaky, a young man with a silly excuse, plucked and bouncing`,
		56,
		104,
	),
	"music-princes": music(
		"BGM（王子たち）",
		"instrumental, Renaissance royal procession, stately brass, shawms and a marching snare drum, pompous and a little ridiculous, no vocals",
		80,
		88,
	),
	"music-choice": music(
		"BGM（鉛の箱）",
		`${lute}, tender and anxious, slow, viola da gamba under the lute, holding its breath`,
		65,
		68,
	),
	"music-after": music(
		"BGM（手紙）",
		"instrumental, tense urgent staccato cellos and violins, restless ostinato, sudden bad news, suspense, Baroque strings, steady without breaks, no vocals",
		19,
		120,
	),
	"music-court": music(
		"BGM（法廷）",
		`${lute}, a merry triumphant little dance of relief, recorder and tambourine, ending clearly`,
		24,
		112,
	),
} satisfies Record<string, Sound>;

const day = ["canal-3"];
const dusk = ["dusk-1"];
const heard: Heard = {
	voices: {
		"": { voice: "maid", pace: 1 },
		portia: { voice: "lady", pace: 0.9 },
		doctor: { voice: "lady", pace: 0.84 },
		bassanio: {
			model: "audio8-tts-realistic-0.6b",
			voice: "audio8-ja-02",
			high: 1.06,
			pace: 1.2,
		},
		antonio: { voice: "dandy", pace: 0.9 },
		// (Bassanio's voice, of a much larger man. They are never on together.)
		morocco: {
			model: "audio8-tts-realistic-0.6b",
			voice: "audio8-ja-02",
			high: 0.84,
			pace: 1.12,
		},
		arragon: {
			model: "audio8-tts-realistic-0.6b",
			voice: "audio8-ja-butler-v1",
			pace: 1,
		},
	},
	readings: {
		"金だ。ポーシャほどの宝石が、鉛に入っているはずがない！":
			"金だ。ポーシャほどの宝石が、ナマリに入っているはずがない！",
		"中に入っていたのは、どくろでした。": "中に入っていたのは、ドクロでした。",
		"しかも、外した人は、一生だれにも結婚を申し込めない約束です。景品のわりに、罰の重いくじでした。":
			"しかも、外した人は、一生だれにも結婚を申し込めない約束です。景品のわりに、罰の重い、クジでした。",
	},
	sung: {
		"♪ 教えて、恋心は、どこで生まれるの？": {
			clip: "song-1",
			from: 0,
			to: 5.3,
		},
		"♪ 胸の中？　それとも、頭の中？": { clip: "song-1", from: 5.3, to: 11.3 },
	},
	scenes: {
		debt: { around: day, music: ["music-debt-1"] },
		princes: { around: day, music: ["music-princes-1"] },
		second: { around: day, music: ["music-princes-1"] },
		choice: { around: dusk, music: ["music-choice-1"] },
		after: { around: dusk, music: ["music-after-1"] },
		court: { around: day, music: ["music-court-1"] },
	},
	deeds: [
		{ event: "「使った。", clip: "coin-1", after: 0.6 },
		{ event: "antonio startle debt", clip: "gasp-1" },
		{ event: "bassanio startle debt", clip: "blade-1" },
		{ event: "princes shot wide", clip: "bells-1" },
		{ event: "open gold", clip: "drone-1" },
		{ event: "open gold", clip: "latch-1" },
		{ event: "pickUp skull", clip: "bones-1", after: 0.5 },
		{ event: "princes startle back", clip: "gasp-2" },
		{ event: "princes startle down", clip: "fall-1", after: 0.35 },
		{ event: "princes startle down", clip: "lose-1", after: 1.2 },
		{ event: "open silver", clip: "drone-2" },
		{ event: "open silver", clip: "chime-1" },
		{ event: "pickUp fool", clip: "jester-1", after: 0.5 },
		{ event: "second startle", clip: "gasp-1" },
		{ event: "second walk slow", clip: "lose-2" },
		{ event: "open lead", clip: "drone-1" },
		{ event: "open lead", clip: "slab-1" },
		{ event: "pickUp lady", clip: "win-1", after: 0.4 },
		{ event: "pickUp letter", clip: "paper-1" },
		{ event: "「アントーニオの船が", clip: "storm-1" },
		{ event: "after startle", clip: "gasp-2" },
		{ event: "court look antonio scales", clip: "staff-1" },
		{ event: "court startle", clip: "blade-2" },
		{ event: "「あなたの、妻です", clip: "ting-2", after: 1.15 },
	],
	steps: { "stone-square": takesOf("step-stone", sounds["step-stone"]) },
	wet: [],
};
export const threeCaskets: Score = {
	title: "三つの箱と、肉一ポンド",
	work: "scripts/play/tales/three-caskets.json",
	out: "verification-reports/sound/three-caskets",
	sounds,
	heard,
};
