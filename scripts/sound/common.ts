/**
 * What is heard in more than one tale. (Asked for in the same words, LARM makes the same again: ../sound.ts takes it
 * from the tale that has it already.)
 */
import { around, once, stings } from "./kinds";
import { type Sound, step } from "./score";

/** Feet, by the stage that they are on. */
const onStone = {
	name: "step-stone",
	sound: step("足音（石畳）", "of a leather sole on hard stone paving", -26),
};
const onEarth = {
	name: "step-earth",
	sound: step("足音（土間）", "on a floor of packed earth", -29),
};
const onGravel = {
	name: "step-gravel",
	sound: step("足音（庭の道）", "on a fine gravel path", -26),
};
const onConcrete = {
	name: "step-platform",
	sound: step("足音（ホーム）", "of a leather sole on smooth concrete", -26),
};
const onBoards = {
	name: "step-wood",
	sound: step("足音（板の間）", "on an old wooden floor", -27),
};
const onCarpet = {
	name: "step-carpet",
	sound: step("足音（じゅうたん）", "of a shoe on a thick soft carpet", -30),
};
/** What feet are heard on: by the stage, or by what is laid there if a work asks for that itself. */
export const feet = {
	"stone-square": onStone,
	"station-platform": onConcrete,
	"station-hall": onConcrete,
	"station-front": onConcrete,
	"temple-veranda": onBoards,
	"old-house": onEarth,
	"river-bank": {
		name: "step-stones",
		sound: step("足音（川原）", "on small river pebbles", -25),
	},
	"garden-pond": onGravel,
	"mountain-trail": onEarth,
	"bamboo-path": onEarth,
	"steam-street": onStone,
	"city-park": onGravel,
	farmland: onEarth,
	"front-steps": onStone,
	"log-yard": onEarth,
	"mud-village": onEarth,
	"stone-quay": onStone,
	"stone-town": onStone,
	"seaside-town": onStone,
	"shopping-street": onStone,
	"festival-square": onGravel,
	"stone-bridge": onStone,
	"edo-canal": onGravel,
	"water-town": onStone,
	"bascule-bridge": onStone,
	"dutch-canal": onStone,
	"apartment-court": onStone,
	"canvas-tent": onStone,
	"lily-pond": onGravel,
	"forest-pond": onEarth,
	cobbles: onStone,
	slabs: onStone,
	tiles: onStone,
	asphalt: onStone,
	earth: onEarth,
	grass: onEarth,
	sand: onEarth,
	gravel: onGravel,
	"oak-floor": onBoards,
	"dark-floor": onBoards,
	"herring-floor": onBoards,
	"slab-floor": onStone,
	"checked-floor": onStone,
	"grey-pavers": onStone,
	"clay-pavers": onStone,
	"star-tiles": onStone,
	"carpet-floor": onCarpet,
	"tatami-floor": onCarpet,
	"painted-floor": onConcrete,
	// (A room that does not say what is laid there.)
	room: onBoards,
	cockpit: onCarpet,
} as const;
export const inWater = step("足音（浅瀬）", "into very shallow water", -22);

/** Somebody sits down hard. */
const falls = (on: string, where: string): Sound =>
	once(
		`尻もち（${on}）`,
		`A person falling down on their backside on ${where}, one soft heavy thud with rustling cloth`,
		1.2,
		-18,
	);
export const fallOn = {
	stone: falls("石", "stone paving"),
	wood: falls("床", "a wooden floor"),
	carpet: falls("じゅうたん", "a thick soft carpet"),
	grass: once(
		"草の上に尻もち",
		"A heavy person falling on their backside on grass, one soft thud",
		1.2,
		-19,
	),
};

/** A few notes that say what to think of it: shock, failure, success, and that it is over. */
const says = (by: string, lead: string, low: string) => {
	const sting = stings(by);
	return {
		gasp: sting(
			"ぎょっとする",
			`One sudden loud startled stab of ${lead}, comic shock`,
			1.4,
			-20,
		),
		lose: sting(
			"がっかり",
			`Three slow descending comic notes on ${low}, sad failure, clumsy`,
			2.8,
			-21,
		),
		glad: sting(
			"うまくいった",
			`Short bright happy flourish of ${lead} going up, success`,
			2.4,
			-22,
		),
		end: sting(
			"おしまい",
			`Two short final chords of ${lead}, comic ending`,
			2.2,
			-21,
		),
	};
};
/** Of our days, of a hundred years ago, of the Talmud, of Verona, and of the Odyssey. */
export const modern = says(
	"light jazz, dry",
	"vibraphone and plucked upright bass",
	"a muted trombone",
);
export const oldtime = says(
	"1920s light theatre orchestra, dry",
	"clarinet and plucked strings",
	"a bassoon",
);
export const klezmer = says(
	"klezmer, dry",
	"clarinet and plucked oud",
	"a clarinet",
);
export const lutes = says(
	"Renaissance instruments, dry, no drums",
	"plucked lutes",
	"a bassoon",
);
export const lyres = says(
	"ancient Greek music, dry",
	"plucked lyre and frame drum",
	"a low reed pipe",
);
export const harp = stings("solo concert harp, no percussion")(
	"ひと目ぼれ",
	"A dreamy love-struck harp glissando with a sweet flute, comic",
	2,
	-22,
);

export const river = around(
	"昼の川",
	"A gentle stream of water flowing, birds chirping far away",
);
export const courtyard = around(
	"石の広場（昼）",
	"Sparrows chirping in a quiet town courtyard on a sunny day",
);
export const dusk = around(
	"石の広場（夕方）",
	"A quiet stone courtyard in the evening, a few crickets, faint wind, very calm",
	-37,
);
export const garden = around(
	"庭（昼）",
	"A quiet garden with small birds chirping and a light breeze",
	-37,
);
export const evening = around(
	"庭（夕方）",
	"A quiet garden in the evening with a few crickets",
	-37,
);
export const office = around(
	"会議室",
	"A quiet office room with a soft air conditioner hum",
	-38,
);
export const hall = around(
	"広い部屋",
	"A large quiet indoor hall with a soft echoing room tone",
	-38,
);

export const home = around(
	"静かな部屋",
	"A quiet living room in the evening with a clock ticking softly",
	-39,
);
export const cafe = around(
	"食事やお茶の店",
	"A small diner with cups and plates clinking softly and a coffee machine",
	-37,
);

export const typing = once(
	"鍵盤を打つ",
	"Someone typing quickly on a loud mechanical keyboard",
	1.9,
	-24,
	{ above: 150, takes: 3 },
);
export const right = once(
	"当たりの音",
	"Two quick rising bright chimes of a quiz show, correct answer, ding dong",
	1.6,
	-22,
	{ above: 200 },
);
export const wrong = once(
	"外れの音",
	"One loud harsh low quiz show buzzer, wrong answer, two short blasts",
	1.4,
	-23,
);
export const pen = once(
	"ペンで書く",
	"A fountain pen scribbling quickly on paper",
	1.8,
	-22,
	{ above: 200 },
);
export const cash = once(
	"レジが鳴る",
	"An old cash register ringing once as its drawer opens",
	1.6,
	-21,
	{ above: 150 },
);
export const tick = once(
	"時計が鳴る",
	"A clock ticking loudly in a silent room",
	2.6,
	-22,
	{ above: 150, alone: true },
);
export const rimshot = once("オチの太鼓", "A comedy drum rimshot", 1.6, -21, {
	alone: true,
});
export const gavel = once(
	"木槌",
	"A wooden gavel struck once on a wooden block",
	0.9,
	-18,
	{ above: 100 },
);
export const doorbell = once(
	"呼び鈴",
	"A house doorbell ringing ding dong",
	1.6,
	-22,
	{ above: 150 },
);
export const door = once("扉が閉まる", "A wooden door slammed shut", 1.1, -20);
export const audience = once(
	"客席の笑い",
	"A theatre audience bursting into laughter",
	2.8,
	-26,
	{ takes: 3 },
);
export const applause = once(
	"客席の拍手",
	"A theatre audience clapping and cheering",
	3.6,
	-27,
);
export const rocket = once(
	"発射",
	"A rocket launching with a huge roaring engine",
	6,
	-27,
	{ above: 30 },
);
export const cheer = once(
	"歓声",
	"A room full of people cheering and clapping happily",
	4,
	-26,
);
export const ring = once("電話が鳴る", "An old telephone ringing", 2.2, -23, {
	above: 150,
});
export const hangUp = once(
	"電話を切る",
	"A telephone handset slammed down",
	0.9,
	-19,
);
