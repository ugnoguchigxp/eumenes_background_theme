/**
 * Props that a function makes (../../src/things): one entry is one prop. How it is held, how it opens and how it is painted
 * follow from what the function gives; `most` is how large people can still hold it, in metres.
 */
import type { PropPlan } from "../../src/play/registered";
import type { V } from "../../src/algorithms/vector";
import { pocketable, uses, type State, type Use } from "../../src/play";
import { bearingOf } from "../../src/props/bearing";
import { household } from "../../src/props/household";
import {
	heldOf,
	onStage,
	roomOf,
	risesOf,
	statesOf,
	type Staged,
} from "../../src/props/made";
import { barrel } from "../../src/things/barrel";
import { basket } from "../../src/things/basket";
import { bed } from "../../src/things/bed";
import { blade } from "../../src/things/blade";
import { board } from "../../src/things/board";
import { boat } from "../../src/things/boat";
import { bow } from "../../src/things/bow";
import { bracelet } from "../../src/things/bracelet";
import { carrot } from "../../src/things/carrot";
import { chair } from "../../src/things/chair";
import { chest } from "../../src/things/chest";
import { drivingseat } from "../../src/things/drivingseat";
import { eyewear } from "../../src/things/eyewear";
import { floor } from "../../src/things/floor";
import { fridge } from "../../src/things/fridge";
import { hammer } from "../../src/things/hammer";
import { hob } from "../../src/things/hob";
import { kettle } from "../../src/things/kettle";
import { knife } from "../../src/things/knife";
import { laundry } from "../../src/things/laundry";
import { letter } from "../../src/things/letter";
import { lever } from "../../src/things/lever";
import { logo } from "../../src/things/logo";
import { mug } from "../../src/things/mug";
import { necklace } from "../../src/things/necklace";
import { pen } from "../../src/things/pen";
import { phone } from "../../src/things/phone";
import { photo } from "../../src/things/photo";
import { pistol } from "../../src/things/pistol";
import { plate } from "../../src/things/plate";
import { ring } from "../../src/things/ring";
import { scabbard } from "../../src/things/scabbard";
import { shield } from "../../src/things/shield";
import { shovel } from "../../src/things/shovel";
import { skittles } from "../../src/things/skittles";
import { sofa } from "../../src/things/sofa";
import { staff } from "../../src/things/staff";
import { stool } from "../../src/things/stool";
import { sword } from "../../src/things/sword";
import { table } from "../../src/things/table";
import { tap } from "../../src/things/tap";
import { toggle } from "../../src/things/toggle";
import { toilet } from "../../src/things/toilet";
import { tub } from "../../src/things/tub";
import { wordmark } from "../../src/things/wordmark";
import { wrench } from "../../src/things/wrench";

type Made = Pick<
	PropPlan,
	"version" | "can" | "alike" | "seenInto" | "backs" | "wiped" | "slows"
> & {
	/** What people read. */
	label: string;
	make: Staged;
};
const both = ["pickUp", "putDown"] as const;
/** Metres that furniture goes before its place, at the most: whoever stands at its mark has their heels as near as that. */
const FRONT = 0.43;
/** The same of a table: whoever stands at it has their feet under its edge, and what lies there is near that. */
const EDGE = 0.17;
/** Where one bites off a slice of bread and an apple, from the left as far as to the hand that has it. */
const SLICE: readonly V[] = [
	[-0.06, 0.0085, 0],
	[-0.056, 0.0085, 0.029],
	[-0.056, 0.0085, -0.029],
	[-0.042, 0.0085, 0.012],
	[-0.038, 0.0085, -0.017],
	[-0.036, 0.0085, 0.043],
	[-0.036, 0.0085, -0.046],
	[-0.022, 0.0085, 0.004],
];
const APPLE: readonly V[] = [
	[-0.037, 0.042, 0],
	[-0.032, 0.046, 0.021],
	[-0.032, 0.046, -0.021],
	[-0.03, 0.022, 0.006],
	[-0.026, 0.063, 0.004],
	[-0.022, 0.026, 0.03],
	[-0.022, 0.026, -0.027],
	[-0.016, 0.042, 0],
];

export const made: Readonly<Record<string, Made>> = {
	chest: {
		version: 2,
		label: "箱",
		can: [...both, "open"],
		alike: true,
		seenInto: true,
		make: onStage(chest, { most: { wide: 0.65, deep: 0.36, high: 0.45 } }),
	},
	stool: {
		version: 1,
		label: "腰掛け",
		can: both,
		make: onStage(stool, {
			means: "A wooden stool, without a back, to sit on where it stands",
			most: { wide: 0.4, high: 0.6 },
		}),
	},
	chair: {
		version: 2,
		label: "椅子",
		can: both,
		make: onStage(chair, {
			means:
				"A chair with a frame of wood, for one, to sit on where it stands: for a dining table, with arms, with a pad",
			most: { wide: 0.42, deep: 0.44, seat: 0.52, rise: 0.55 },
			grained: true,
		}),
	},
	settle: {
		version: 1,
		label: "長椅子",
		can: [],
		make: onStage(chair, {
			means:
				"A bench of wood, with a back or without: it takes up the ground to both sides of its mark, nobody can move it, and one alone sits on it",
			least: { wide: 0.8 },
			most: { wide: 1.8, seat: 0.52 },
			usual: { wide: 1.3, back: "none", stands: "panels" },
			grained: true,
		}),
	},
	sofa: {
		version: 1,
		label: "ソファ",
		can: [],
		make: onStage(sofa, {
			means:
				"A soft armchair, or a sofa if it is wide, for indoors: it takes up the floor to both sides of its mark, nobody can move it, and one alone sits on it",
			most: { wide: 2.2, deep: 0.95 },
			front: FRONT,
			grained: true,
		}),
	},
	drivingseat: {
		version: 1,
		label: "運転席",
		can: [],
		make: onStage(drivingseat, {
			means:
				"A seat out of a car, a lorry or a bus with a wheel, to drive on: it stands where it is, and only the wheel and whoever drives move. While nobody sits there the wheel stands on its arm to the left of whoever comes to it. Without a wheel it is the seat beside",
			grained: true,
		}),
	},
	bed: {
		version: 1,
		label: "ベッド",
		can: [],
		make: onStage(bed, {
			means:
				"A bed for one, for indoors: one sits on its edge, and nobody lies in it or can move it; it takes up a metre of the floor to both sides of its mark",
			most: { wide: 1, seat: 0.52 },
			front: FRONT,
			grained: true,
		}),
	},
	table: {
		version: 1,
		label: "机",
		can: [],
		make: onStage(table, {
			means:
				"A table of any shape and stuff, high or low; what is at the same mark lies on it. It takes up the ground to both sides of that, and nobody can move it",
			most: { wide: 1.8, deep: 1, high: 1.1 },
			usual: { wide: 1.2, deep: 0.7 },
			front: EDGE,
			grained: true,
		}),
		wiped: true,
	},
	rug: {
		version: 1,
		label: "敷物",
		can: [],
		make: onStage(floor, {
			means:
				"A carpet, a mat or a rug on the floor or the ground, its middle at its mark: people walk, stand and sit on it, and it takes up no room; rolled up it does. Nobody can move it",
			only: {
				kind: [
					"persian",
					"kilim",
					"red-carpet",
					"shag",
					"sheepskin",
					"carpet-tiles",
					"turf",
					"yoga-mat",
					"rush-mat",
					"doormat",
					"foam-mat",
					"tatami",
				],
				lies: ["flat", "end", "rolled", "ruffled"],
				laid: ["natural"],
			},
			least: { unit: 1, joint: 1 },
			most: {
				unit: 1,
				joint: 1,
				turn: 0,
				uneven: 0,
				puddles: 0,
				snow: 0,
				trodden: 0,
			},
		}),
	},
	board: {
		version: 1,
		label: "黒板・ホワイトボード",
		can: [],
		backs: true,
		make: onStage(board, {
			means:
				"A blackboard or a whiteboard, with words written on it by hand that those who watch can read: on wheels for a class or a meeting, or small on an easel before a café. It stands behind whoever is at its mark, faces where they do and takes up the ground to both sides, so its mark is best left empty; nobody here writes on it or moves it",
			only: { stands: ["wheels", "easel"] },
			most: { wide: 2.4, face: 1.2, up: 1 },
			grained: true,
		}),
	},
	photo: {
		version: 1,
		label: "写真の画面",
		can: [],
		backs: true,
		make: onStage(photo, {
			means:
				"A large screen on two feet with a photograph on it, of a horse in a meadow or of a car on a road, and under it a strip with what is said that it shows. It stands behind whoever is at its mark, faces where they do and takes up the ground to both sides, so its mark is best left empty; nobody moves it",
			most: { wide: 1.8 },
		}),
	},
	carrot: {
		version: 1,
		label: "にんじん",
		can: both,
		make: onStage(carrot, {
			hand: "one",
			means: "A carrot with its green on it, held in one hand by its thick end",
		}),
	},
	skittles: {
		version: 1,
		label: "木のピン",
		can: [],
		make: onStage(skittles, {
			means:
				"Pins of turned wood that stand in a row on the ground, to count by; nobody picks them up",
			most: { many: 5 },
		}),
	},
	toilet: {
		version: 1,
		label: "便器",
		can: [],
		make: onStage(toilet, {
			means:
				"A toilet, to sit on where it stands, with clothes on; nobody can move it",
		}),
	},
	kettle: {
		version: 2,
		label: "やかん",
		can: both,
		make: onStage(kettle, {
			hand: "one",
			means:
				"A kettle, held in one hand by the handle over it: what is hot in it can be poured from it, and it is never empty",
		}),
	},
	tub: {
		version: 1,
		label: "たらい",
		can: both,
		make: onStage(tub, {
			means:
				"A low round tub of wooden boards; full, there is water in it, to wash hands or things in",
			most: { wide: 0.4 },
		}),
	},
	laundry: {
		version: 1,
		label: "洗濯物",
		can: both,
		alike: true,
		make: onStage(laundry),
	},
	letter: {
		version: 1,
		label: "紙",
		can: both,
		make: onStage(letter, { most: { wide: 0.4, deep: 0.34 } }),
	},
	logo: {
		version: 1,
		label: "ロゴ",
		can: both,
		make: onStage(logo, {
			means:
				"The mark of an AI, of who makes it or of a service on the web, as a solid thing on a foot, for a story that speaks of one: to stand there, to carry and to give; its front looks at those who watch",
			least: { wide: 0.1 },
			most: { wide: 0.44, thickness: 1.5 },
			usual: { foot: "block" },
			away: true,
		}),
	},
	wordmark: {
		version: 1,
		label: "立体の文字",
		can: both,
		make: onStage(wordmark, {
			means:
				"A word or a number as solid letters on a block or a board, for those who watch to read, such as a name, a title or a price: to stand there, to carry and to give; its front looks at those who watch",
			only: {
				on: ["block", "board", "pill"],
				stuff: [
					"white-plastic",
					"gold",
					"silver",
					"copper",
					"black-steel",
					"walnut",
					"oak",
					"marble",
					"concrete",
					"glass",
					"sign-red",
					"sign-yellow",
					"sign-green",
					"sign-blue",
					"plush",
					"lit-white",
					"lit-blue",
				],
				sides: ["same", "black-steel", "white-plastic", "gold", "walnut"],
				outlineStuff: [
					"black-steel",
					"white-plastic",
					"gold",
					"brass",
					"sign-red",
					"sign-blue",
					"lit-white",
					"glow",
				],
				support: ["natural", "oak", "marble", "black-steel", "white-plastic"],
			},
			least: { letters: 0.05 },
			most: { letters: 0.16, wide: 0.44, depth: 1, curve: 120 },
			usual: { letters: 0.12, wide: 0.44, outline: "band" },
			grained: true,
			away: true,
		}),
	},
	sword: {
		version: 2,
		label: "刀",
		can: both,
		make: onStage(sword, {
			means:
				"A sword that lies on both hands, in its sheath or bare: curved like a samurai's, or straight like those of old tales; nobody here can draw it or strike with it",
			most: { long: 1 },
		}),
	},
	blade: {
		version: 1,
		label: "抜いた剣",
		can: both,
		make: onStage(blade, {
			hand: "one",
			means:
				"A sword that is drawn, held in one hand, to strike with and to fight: of iron, it cuts nobody here",
			most: { long: 1 },
		}),
	},
	pistol: {
		version: 1,
		label: "拳銃",
		can: both,
		make: onStage(pistol, {
			hand: "one",
			means: "A pistol, held in one hand, to aim with; nobody here can fire it",
		}),
	},
	shield: {
		version: 1,
		label: "盾",
		can: both,
		make: onStage(shield, {
			hand: "one",
			means: "A shield, held in one hand, to stand behind",
			most: { wide: 0.62 },
		}),
	},
	scabbard: {
		version: 1,
		label: "腰の剣",
		can: [],
		make: onStage(scabbard, {
			wears: "waist",
			means:
				"A sword in its sheath, or the sheath alone, that somebody has on from the beginning of a scene; nobody can draw it",
			most: { long: 1 },
		}),
	},
	glasses: {
		version: 1,
		label: "めがね",
		can: both,
		make: onStage(eyewear, {
			hand: "one",
			wears: "eyes",
			means:
				"A pair of glasses with clear lenses; one can put them on over the eyes",
		}),
	},
	sunglasses: {
		version: 1,
		label: "サングラス",
		can: both,
		make: onStage(eyewear, {
			hand: "one",
			wears: "eyes",
			usual: { lens: "smoke", shape: "wayfarer", frame: "black-steel" },
			means: "A pair of dark sunglasses; one can put them on over the eyes",
		}),
	},
	ring: {
		version: 1,
		label: "指輪",
		can: both,
		make: onStage(ring, {
			hand: "one",
			wears: "finger",
			means:
				"A finger ring, plain or set with a stone; one can put it on a finger",
		}),
	},
	bracelet: {
		version: 1,
		label: "腕輪",
		can: both,
		make: onStage(bracelet, {
			hand: "one",
			wears: "wrist",
			means:
				"A bracelet, bangle, cuff or beaded band; one can put it on round a wrist",
		}),
	},
	pendant: {
		version: 1,
		label: "ペンダント",
		can: both,
		make: onStage(necklace, {
			wears: "neck",
			means:
				"A necklace, chain with pendant, pearl strand or choker; one can put it on round the neck",
		}),
	},
	staff: {
		version: 1,
		label: "棒",
		can: both,
		make: onStage(staff, { most: { long: 1.2 } }),
	},
	bow: {
		version: 1,
		label: "弓",
		can: both,
		make: onStage(bow, {
			hand: "one",
			means:
				'A bow to shoot with, held in one hand; its arrow is there only as it is shot, and goes off to the side of whoever shoots. It is strung, or begins "unstrung": then one can strain to bend it for nothing, or string it, and only then shoot',
			least: { long: 0.9 },
			most: { long: 1.5 },
		}),
	},
	barrel: {
		version: 2,
		label: "樽",
		can: both,
		slows: 0.7,
		make: onStage(barrel, { most: { wide: 0.4, high: 0.6 } }),
	},
	basket: {
		version: 1,
		label: "かご",
		can: both,
		make: onStage(basket, {
			means:
				"A round basket of wicker, to carry food or a harvest in, and to give; what lies in it stays there",
			most: { wide: 0.44 },
		}),
	},
	hammer: {
		version: 2,
		label: "槌",
		can: both,
		make: onStage(hammer, {
			hand: "one",
			means:
				"A hammer, held in one hand: of iron for a smith or a god of thunder, a wooden mallet, or a golden one that grants wishes",
			most: { long: 0.7 },
		}),
	},
	mug: {
		version: 2,
		label: "カップ",
		can: both,
		make: onStage(mug, {
			hand: "one",
			means: "A mug, or without its ear a tea cup, held in one hand",
		}),
	},
	knife: {
		version: 1,
		label: "包丁",
		can: both,
		make: onStage(knife, { hand: "one" }),
	},
	pen: {
		version: 1,
		label: "書く物",
		can: both,
		make: onStage(pen, {
			hand: "one",
			means:
				"Something to write with: a pen, a pencil, a brush for ink, a quill, or a stick to draw in the sand with; nothing stays to be read",
		}),
	},
	shovel: {
		version: 1,
		label: "シャベル",
		can: both,
		make: onStage(shovel, {
			means:
				"A shovel, held in both hands, to dig out the dughole that is at the same mark: a blade of old iron on a shaft of wood",
			most: { long: 1.2 },
		}),
	},
	wrench: {
		version: 1,
		label: "工具",
		can: both,
		make: onStage(wrench, { hand: "one" }),
	},
	phone: {
		version: 1,
		label: "電話",
		can: both,
		make: onStage(phone, { hand: "one" }),
	},
	plate: {
		version: 1,
		label: "皿",
		can: both,
		make: onStage(plate, {
			means:
				"A plate, or higher a bowl, empty; nobody here can put food on it or eat from it",
		}),
		wiped: true,
	},
	// Of the household's files.
	bread: {
		version: 1,
		label: "パン",
		can: both,
		make: household("K74_bread_slice", {
			means: "A thick slice of white bread, to eat bite by bite",
			size: [0.116, 0.017, 0.118],
			held: { flat: [0.02, 0.017] },
			uses: { eat: { at: SLICE[0]!, round: 0.021, bites: SLICE } },
			within: "bread",
		}),
	},
	apple: {
		version: 1,
		label: "りんご",
		can: both,
		make: household("K73_apple", {
			means: "An apple, to eat bite by bite",
			size: [0.0788, 0.0796, 0.0774],
			held: "round",
			uses: { eat: { at: APPLE[0]!, round: 0.019, bites: APPLE } },
			// (As pale as that is what is under its skin.)
			within: "bread",
		}),
	},
	milk: {
		version: 1,
		label: "牛乳",
		can: both,
		make: household("K75_milk_carton", {
			means:
				"A carton of milk, open: milk can be poured from it, and it is never empty",
			size: [0.07, 0.241, 0.07],
			held: "round",
			pours: { at: [-0.03, 0.236, 0], stuff: "milk" },
		}),
	},
	"coffee-tin": {
		version: 1,
		label: "コーヒーの缶",
		can: both,
		make: household("K60_coffee_tin", {
			means: "A tin of ground coffee, shut",
			size: [0.1028, 0.1364, 0.1028],
			held: "round",
		}),
	},
	spoon: {
		version: 2,
		label: "スプーン",
		can: both,
		make: household("D19_spoon", {
			means:
				"A teaspoon, to stir what is in a cup; nobody here can eat with it",
			size: [0.145, 0.018, 0.031],
			// (Its bowl is on its left: there the fingers point.)
			held: { flat: [0.05, 0.011], along: [-1, 0, 0], about: 0.02 },
			uses: { stir: { at: [-0.068, 0.006, 0] } },
		}),
	},
	"cutting-board": {
		version: 1,
		label: "まな板",
		can: both,
		make: household("K28_cutting_board", {
			means: "A wooden board to cut on",
			size: [0.32, 0.024, 0.2],
			held: "both",
		}),
		wiped: true,
	},
	"dish-towel": {
		version: 1,
		label: "ふきん",
		can: both,
		make: household("K07_dish_towel_folded", {
			means: "A dish towel, folded, to wipe a table with, or what stands there",
			size: [0.115, 0.0139, 0.1779],
			held: { flat: [0.01, 0.0139] },
			uses: { wipe: { at: [0, 0, 0] } },
		}),
	},
	// Built into stages, and worked where they stand.
	tap: { version: 1, label: "蛇口", can: [], make: onStage(tap) },
	hob: { version: 1, label: "こんろ", can: [], make: onStage(hob) },
	fridge: { version: 1, label: "冷蔵庫", can: [], make: onStage(fridge) },
	toggle: { version: 1, label: "灯り", can: [], make: onStage(toggle) },
	lever: { version: 1, label: "レバー", can: [], make: onStage(lever) },
	boat: {
		version: 1,
		label: "舟",
		can: ["drift"],
		make: onStage(boat, {
			means:
				"A boat that floats, with nobody in it: it begins on the water where a stream begins, and drifts along that, under a bridge too if there is room for it",
		}),
	},
};

/** What is done to a thing that has these two states, where it stands. */
const WORKED: Partial<Record<State, Use[]>> = {
	on: ["turn-on", "turn-off"],
	open: ["open", "close"],
};
/** Metres up to a seat on which one sits down without climbing onto it. */
const HIGHEST = 0.56;
/** What it is good for on a stage, and how it may be: of what the thing says of itself, all that a script can say. */
function known({ make, can }: Made): Partial<PropPlan> {
	const held = heldOf(make);
	const seat = held.thing.spots?.seat && {
		sits(asked: Readonly<Record<string, unknown>>) {
			const { spots, seats, steers } = make(asked);
			const [, high] = spots!.seat!.at;
			const ahead = seats?.[0]?.[2] ?? 0;
			return high > HIGHEST
				? undefined
				: { high, ahead, ...(steers && { steers: true as const }) };
		},
	};
	const states = statesOf(held);
	const top =
		!can.includes("pickUp") && !held.thing.underfoot && bearingOf(held.thing);
	const own = [
		...((held.works && WORKED[states![1]]) || []),
		...(held.steers ? (["drive"] as const) : []),
		...uses.filter((how) => Object.hasOwn(held.uses ?? {}, how)),
	];
	if (own.includes("drink") && make.hand) own.push("toast");
	const room = () => roomOf(held);
	if (pocketable({ can, uses: own, room })) own.push("take-out", "put-away");
	if (make.wears && can.includes("pickUp")) own.push("put-on", "take-off");
	return {
		...seat,
		...(top && { bears: (asked) => bearingOf(make(asked)) ?? top }),
		...(own.length && { uses: own }),
		...(states && { states }),
		...(held.works && { built: true }),
		...(make.hand && { hand: make.hand }),
		...(make.wears && { wears: make.wears }),
	};
}

function planOf(one: Made): PropPlan {
	const { version, can, alike, seenInto, backs, wiped, slows, make } = one;
	return {
		version,
		can,
		...(alike && { alike }),
		...(seenInto && { seenInto }),
		...(backs && { backs }),
		...(wiped && { wiped }),
		...(slows && { slows }),
		...known(one),
		means: make.means,
		values: make.values,
		room: (asked) => roomOf(heldOf(make, asked)),
		...(can.includes("drift") && {
			rises: (asked: Readonly<Record<string, unknown>>) =>
				risesOf(heldOf(make, asked)),
		}),
	};
}

/** Listing the props should not build every mesh. Keep only the resulting plan. */
export const plans: Readonly<Record<string, PropPlan>> = {};
for (const [name, one] of Object.entries(made)) {
	let plan: PropPlan | undefined;
	Object.defineProperty(plans, name, {
		enumerable: true,
		get: () => (plan ??= planOf(one)),
	});
}
