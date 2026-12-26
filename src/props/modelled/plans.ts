/**
 * Props that were modelled in Blender (scripts/stage-props), as people on a stage have to do with them: how large they
 * are, where hands go, how they open. Numbers and names alone; ./index.ts draws them.
 *
 * Metres, the foot at y = 0. +z looks at those who watch, and whoever holds the thing stands on the side of -z, their
 * left hand on the side of +x. The size of the files and that hands are on what they show, test/modelled.test.ts looks at.
 */
import { type Choice, mended, type Values } from "../../algorithms/values";
import type { V } from "../../algorithms/vector";
import type { PropPlan, Worn } from "../../play/registered";
import type { Bulk } from "../../player/drawn";
import type { Rolls } from "./rolling";
import {
	circles,
	falls,
	goesDark,
	pad,
	parts,
	popsOut,
	pressedIn,
	steady,
	strikes,
	swells,
	swings,
} from "./launches";
import type { Plays } from "./playing";
import type { Runs } from "./running";
import { livery } from "./livery";

export type Model = Pick<PropPlan, "version" | "means" | "can"> & {
	/** What people read. */
	label: string;
	/** A file for each word that may stand there, called by the model's own name and that word; without it there is one. */
	of?: Choice & { name: string };
	/** The file for each word, if some of them share one and differ in how its parts go. */
	files?: Readonly<Record<string, string>>;
	/** Its file is plain, and it is painted as is asked for by these: ./livery.ts. */
	paints?: Values;
	/** Of the largest of them, shut. */
	size: V;
	/** Where the left palm lies, and which way the thing is from there; the right one is across from it. */
	grip?: { palm: V; into: V };
	/** A display that folds over the keys. The fingertip stays on its free edge. */
	fold?: { at: V; most: number; edge: V };
	/** A lid that turns about the line along x through `at`, up to `most` radians; the left hand takes it at `edge`. */
	opens?: { at: V; most: number; edge: V; inside: V; room: V };
	/**
	 * What comes off by itself once it has been struck, all that is not the rest of it: to where it falls from where it was
	 * (`by`), turned so far about a line through `at`, and with a hop so high on the way. A thing may be in it (`inside`,
	 * `room`), which is seen then. It has been cut through over its middle.
	 */
	falls?: {
		at: V;
		about: V;
		most: number;
		by: V;
		hops: number;
		inside?: V;
		room?: V;
	};
	/** One goes along in it, so many metres a second and so far behind its middle, and parts of it move as it goes. */
	carries?: PropPlan["carries"];
	rolls?: Rolls;
	/** How it runs once it has come open by itself, by the word of `of`, or by none if there is but one file. */
	runs?: Readonly<Record<string, Runs>>;
	/** How its parts go once it has come open by itself, by the same. */
	plays?: Readonly<Record<string, Plays>>;
	/** All of it is among those parts, and it looks at whoever stands at its mark: one that is put before a wall looks into the room. */
	looksBack?: true;
	/** What of it keeps the light from the ground, as it lies in its file, if that is not one roll. */
	bulks?: readonly Bulk[];
	/** It has its own foot under it, and stands as high as on a table. */
	raised?: true;
	/** One can have it on. */
	wears?: Worn;
};

export const models = {
	casket: {
		version: 1,
		label: "飾り箱",
		means:
			"A casket on a stand of its own, with a cloth and a plate that says something of it: whoever opens it stands upright; nobody can carry it",
		can: ["open"],
		of: {
			name: "stuff",
			means: "what metal it is of, each made in a way of its own",
			usual: "gold",
			of: ["gold", "silver", "lead"],
		},
		size: [0.553, 0.833, 0.369],
		opens: {
			at: [0, 0.63, 0.147],
			most: 1.95,
			edge: [0.16, 0.638, -0.15],
			inside: [0, 0.446, 0],
			room: [0.42, 0.3, 0.24],
		},
		raised: true,
	},
	skull: {
		version: 1,
		label: "どくろ",
		means:
			"A skull with a letter rolled up in one eye; it looks at those who watch, whoever holds it",
		can: ["pickUp", "putDown"],
		size: [0.145, 0.209, 0.236],
		grip: { palm: [0.066, 0.115, -0.03], into: [-1, 0, 0] },
	},
	portrait: {
		version: 1,
		label: "絵姿",
		means:
			"A small painting in a frame, large enough for a face; whoever holds it shows it to those who watch",
		can: ["pickUp", "putDown"],
		of: {
			name: "shows",
			means: "whom it shows, and in what frame",
			usual: "lady",
			of: ["lady", "fool"],
		},
		size: [0.23, 0.29, 0.036],
		grip: { palm: [0.115, 0.12, 0], into: [-1, 0, 0] },
	},
	scales: {
		version: 1,
		label: "天秤の台",
		means:
			"Scales with a weight of one pound, and a knife, on a small table with a dark cloth, as in a court; nobody can take any of it",
		can: [],
		size: [0.606, 1.147, 0.487],
		raised: true,
	},
	bicycle: {
		version: 1,
		label: "自転車",
		means:
			"A bicycle on its stand, its chain come off, with a gas mask hung on its bar; nobody can ride it or take any of it",
		can: [],
		size: [1.54, 0.902, 0.622],
	},
	radiator: {
		version: 1,
		label: "暖房器とカップ",
		means:
			"A radiator with a mug on it that is chained and locked to its pipe; nobody can take any of it",
		can: [],
		size: [0.756, 0.866, 0.252],
	},
	teleprinter: {
		version: 1,
		label: "文字を送る機械",
		means:
			"A machine on a desk of its own that writes to somebody elsewhere, with a long paper out of it; whoever writes stands behind it",
		can: [],
		size: [0.6, 1.034, 0.516],
		raised: true,
	},
	smartphone: {
		version: 1,
		label: "スマートフォン",
		means:
			"A slim smartphone with a lit lock screen facing the audience and three cameras on the back",
		can: ["pickUp", "putDown"],
		size: [0.076, 0.154, 0.012],
		grip: { palm: [0.037, 0.067, 0], into: [-1, 0, 0] },
	},
	"flip-phone": {
		version: 1,
		label: "折りたたみ式ガラケー",
		means:
			"A berry-red flip phone with a small clock on the cover and a colour screen that folds over a silver keypad",
		can: ["pickUp", "putDown"],
		size: [0.049, 0.101, 0.021],
		grip: { palm: [0.0245, 0.044, -0.005], into: [-1, 0, 0] },
		fold: {
			at: [0, 0.095, 0],
			most: (-160 * Math.PI) / 180,
			edge: [-0.021, 0.008, 0.005],
		},
	},
	"first-iphone": {
		version: 1,
		label: "初代iPhone（2007年）",
		means:
			"The first iPhone with a round Home button, a silver back and the home screen shown at its unveiling",
		can: ["pickUp", "putDown"],
		size: [0.061, 0.115, 0.012],
		grip: { palm: [0.03, 0.05, 0], into: [-1, 0, 0] },
	},
	"brick-phone": {
		version: 1,
		label: "初期の大型携帯電話",
		means:
			"An early cellular phone with a long antenna, a small red display and a large battery on the back",
		can: ["pickUp", "putDown"],
		size: [0.058, 0.355, 0.074],
		grip: { palm: [0.028, 0.104, 0], into: [-1, 0, 0] },
	},
	"rotary-phone": {
		version: 1,
		label: "黒電話",
		means:
			"A black desk telephone with a sloping rotary dial, a handset on its cradle and a cord looping down to the left",
		can: [],
		size: [0.257, 0.152, 0.19],
	},
	"red-payphone": {
		version: 1,
		label: "赤い公衆電話",
		means:
			"A red counter-top payphone with a rotary dial, a ten-yen coin slot and a coin return",
		can: [],
		size: [0.264, 0.296, 0.183],
	},
	payphone: {
		version: 1,
		label: "緑の公衆電話",
		means:
			"A green payphone with its handset hanging on the left, two coin slots, a telephone card slot and a keypad",
		can: [],
		size: [0.258, 0.316, 0.224],
	},
	podium: {
		version: 1,
		label: "解答台",
		means:
			"A stand to answer questions behind, as in a game before people, with a lamp on its lid and a hollow under it in which something may lie: whoever opens it stands upright; nobody can carry it",
		can: ["open"],
		of: {
			name: "sign",
			means: "which sign is on its front, each with a colour of its own",
			usual: "ring",
			of: ["ring", "wedge"],
		},
		size: [0.5, 0.796, 0.322],
		opens: {
			at: [0, 0.63, 0.152],
			most: 1.95,
			edge: [0.16, 0.638, -0.155],
			inside: [0, 0.446, 0],
			room: [0.42, 0.3, 0.24],
		},
		raised: true,
	},
	"winding-key": {
		version: 1,
		label: "ぜんまいの鍵",
		means:
			"A key to wind up clockwork with, as large as a face; whoever holds it shows it to those who watch",
		can: ["pickUp", "putDown"],
		size: [0.272, 0.272, 0.056],
		grip: { palm: [0.137, 0.196, 0], into: [-1, 0, 0] },
	},
	bay: {
		version: 1,
		label: "湾の模型",
		means:
			"A bay as a model on a stand, tilted towards those who watch: a tower, a hill and a lighthouse on its shore, a grey ship, and three rods from the shore that say where the ship is; nobody can carry it, nor stand where it is",
		can: [],
		of: {
			name: "lines",
			means:
				"whether the three rods meet at the ship, or each says something else",
			usual: "meets",
			of: ["meets", "apart"],
		},
		size: [1.56, 1.3, 1],
	},
	jetliner: {
		version: 2,
		label: "旅客機",
		means:
			"A large airliner with four engines and an upper deck that comes towards those who watch, over a piece of its runway, larger than a car: for a stage out of doors; nobody can carry it, nor stand where it is",
		can: [],
		of: {
			name: "does",
			means:
				"whether it is still in the air with its wheels out, or has touched the ground",
			usual: "flies",
			of: ["flies", "lands"],
		},
		paints: livery,
		size: [5.21, 2.4, 5.605],
	},
	sheepdog: {
		version: 1,
		label: "毛だらけの患者",
		means:
			"A large shaggy dog that has been to the vet: it sits on a low steel table, with a bandage on one leg and a collar like a funnel; it stands on the floor; nobody can carry it, nor stand where it is",
		can: [],
		size: [0.84, 1.315, 0.755],
	},
	stovecat: {
		version: 1,
		label: "ストーブと猫",
		means:
			"An iron stove with its pipe, and a cat that sits on it, leaps from it because it is hot, stays on a stool and turns its back on it when it has long been cold, or sleeps on it then; nobody can carry it, nor stand where it is",
		can: [],
		of: {
			name: "does",
			means:
				"whether the cat sits on the hot stove, leaps from it, shuns it when it is cold, or sleeps on it when it is cold",
			usual: "sits",
			of: ["sits", "leaps", "shuns", "rests"],
		},
		size: [1.335, 1.665, 0.95],
	},
	fluffbot: {
		version: 1,
		label: "ふわふわを貼るロボット",
		means:
			"A robot with one arm that is there to lay a mat of fluff on a battery, and that battery on its frame: it has hung the mat over its own arm, has laid it where it belongs, or hangs its head and has nothing to do; nobody can carry it, nor stand where it is",
		can: [],
		of: {
			name: "does",
			means:
				"whether it misses, lays the mat where it belongs, or rests for good",
			usual: "misses",
			of: ["misses", "places", "rests"],
		},
		size: [1.29, 1.27, 0.526],
	},
	fluff: {
		version: 1,
		label: "ふわふわのマット",
		means:
			"A mat of white fluff, as wide as a cushion: whoever holds it shows it to those who watch",
		can: ["pickUp", "putDown"],
		size: [0.55, 0.386, 0.15],
		grip: { palm: [0.265, 0.192, 0], into: [-1, 0, 0] },
	},
	calculator: {
		version: 1,
		label: "電卓",
		means:
			"A pocket calculator with large keys and a pale window for its figures; whoever holds it shows it to those who watch",
		can: ["pickUp", "putDown"],
		size: [0.168, 0.252, 0.044],
		grip: { palm: [0.081, 0.126, 0], into: [-1, 0, 0] },
	},
	"hand-horn": {
		version: 1,
		label: "手押しの警笛",
		means:
			"A fog horn to be pumped by hand, no larger than a jug, for a ship that has lost its own; whoever holds it shows it to those who watch",
		can: ["pickUp", "putDown"],
		size: [0.29, 0.279, 0.164],
		grip: { palm: [0.036, 0.09, 0], into: [-1, 0, 0] },
	},
	airspeed: {
		version: 1,
		label: "速度計",
		means:
			"The dial that shows how fast an aeroplane flies, taken out of its panel and as large as a face, with four black marks that slide on its rim; whoever holds it shows it to those who watch",
		can: ["pickUp", "putDown"],
		of: {
			name: "marks",
			means:
				"whether its marks are pushed away, or set at the speeds for a landing",
			usual: "set",
			of: ["set", "away"],
		},
		size: [0.264, 0.297, 0.047],
		grip: { palm: [0.128, 0.152, 0], into: [-1, 0, 0] },
	},
	goatcart: {
		version: 3,
		label: "ヤギの車",
		means:
			"The open wagon of the god of thunder, drawn by two goats towards those who watch: whoever is at its mark and whoever is beside them stand in it, side by side; for a stage out of doors; nobody can carry it. Whoever walks from its mark goes along in it at a gallop, and with them whoever walks `beside` them: for a stage with a long way",
		can: [],
		size: [2.642, 1.466, 3.034],
		carries: { speed: 3.4, ahead: 0.65 },
		bulks: [
			{ from: [-0.22, 0.36, -0.7], to: [1.18, 0.36, -0.7], round: 0.36 },
			{ from: [0.02, 0.62, 0.5], to: [0.02, 0.62, 1.3], round: 0.22 },
			{ from: [0.94, 0.62, 0.5], to: [0.94, 0.62, 1.3], round: 0.22 },
		],
		rolls: {
			wheels: { axle: [0.48, 0.512, -0.74], round: 0.512 },
			team: {
				at: [
					[0.02, 0, 0.55],
					[0.94, 0, 0.55],
				],
				yoke: [0.48, 1.055, 1.165],
				pole: [0.48, 0.3, -0.1],
			},
		},
	},
	launchscreen: {
		version: 2,
		label: "打ち上げを映す大画面",
		means:
			"The large screen of a control room, on which those who built a small rocket see it fly; what it shows happens once it has come open, and till then the rocket climbs; it stands on the floor before a wall, by-the-window, and looks into the room; nobody can carry it, nor stand where it is",
		can: ["comeOpen"],
		of: {
			name: "does",
			means:
				"what is seen on it once it comes open: its engine stops and it falls beside its island (falls), its upper stage swings about more and more (swings), the picture goes black (goes-dark), its engine stops and the lower stage runs into the upper one (strikes), its engine stops and after five seconds the stages part as they should (parts), its upper stage goes round the Earth (circles)",
			usual: "falls",
			of: ["falls", "swings", "goes-dark", "strikes", "parts", "circles"],
		},
		files: {
			falls: "launchscreen-day",
			swings: "launchscreen-space",
			"goes-dark": "launchscreen-space",
			strikes: "launchscreen-space",
			parts: "launchscreen-space",
			circles: "launchscreen-space",
		},
		size: [3.27, 2.34, 0.74],
		looksBack: true,
		plays: {
			falls,
			swings,
			"goes-dark": goesDark,
			strikes,
			parts,
			circles,
		},
	},
	rocketpad: {
		version: 1,
		label: "発射台のロケット",
		means:
			"A small white rocket on its stand on an island, as high as a house, with the tower that held it: once it has come open its engine burns, smoke rolls out, and it goes up out of the picture; for a stage out of doors, further back; nobody can carry it, nor stand where it is",
		can: ["comeOpen"],
		size: [5, 9.65, 4.4],
		plays: { "": pad },
	},
	rocketbody: {
		version: 2,
		label: "ロケットの胴体",
		means:
			"The lower stage of a small rocket, longer than a car, that lies on its cradle, for the hold of an aeroplane: it lies a step behind its mark, so that at by-the-window it stands clear of the wall; nobody can carry it",
		can: ["comeOpen"],
		of: {
			name: "does",
			means:
				"what becomes of it once it comes open: it is pressed in by the air in three blows like an empty can (pressed); or it is so already, and pops out again in three (pops), with somebody's legs out of its open end until five seconds before that",
			usual: "pressed",
			of: ["pressed", "pops"],
		},
		files: { pressed: "rocketbody", pops: "rocketbody" },
		size: [6.2, 1.98, 1.76],
		plays: { pressed: pressedIn, pops: popsOut },
	},
	tankcap: {
		version: 1,
		label: "空気の管のふた",
		means:
			"What is on the end of a rocket's tank, inside it: the pipe by which air gets in, shut by a cap with nuts round it, as low as the knees of whoever stands there; with a wrench one can mend it, that is turn its nuts; nobody can carry it",
		can: [],
		size: [1.05, 0.54, 0.46],
	},
	fuelpipe: {
		version: 1,
		label: "燃料の管",
		means:
			"Two ends of a thin pipe that a nut holds together, for a table and to be seen from near",
		can: ["pickUp", "putDown"],
		of: {
			name: "nut",
			means:
				"whether its nut is of aluminium that the sea has eaten and has cracked, or a new one of steel",
			usual: "cracked",
			of: ["cracked", "sound"],
		},
		size: [0.36, 0.106, 0.1],
		grip: { palm: [0.18, 0.055, 0], into: [-1, 0, 0] },
	},
	slosh: {
		version: 1,
		label: "中の見えるタンク",
		means:
			"A tank cut open, that hangs on a stand as high as a table: once it has come open what is in it swings from side to side; nobody can carry it",
		can: ["comeOpen"],
		of: {
			name: "does",
			means:
				"whether what is in it swings more and more and has all of it swing (swells), or plates in it keep it steady (steady)",
			usual: "swells",
			of: ["swells", "steady"],
		},
		files: { swells: "slosh", steady: "slosh" },
		size: [1.05, 2.08, 0.56],
		raised: true,
		plays: { swells, steady },
	},
	wreck: {
		version: 1,
		label: "ロケットの残骸",
		means:
			"What was left of a small rocket that came down: its engine, torn pieces of its skin and half of a ring, on the ground; nobody can carry it, nor stand where it is",
		can: [],
		size: [5.5, 1.66, 2.94],
	},
	dynamo: {
		version: 2,
		label: "火花の出るモーター",
		means:
			"An early electric motor on a bench, with brushes that grind on its ring; once it has come open it runs and throws sparks",
		can: ["comeOpen"],
		size: [1.06, 1.45, 0.56],
		raised: true,
		runs: {
			"": {
				at: [0, 0.97, 0],
				turns: 0.9,
				grinds: {
					brushes: [
						[-0.052, 0.982, 0.138],
						[0.052, 0.982, 0.138],
					],
					down: 0.765,
				},
			},
		},
	},
	fieldmotor: {
		version: 2,
		label: "磁石の力が回るモーター",
		means:
			"A motor whose four coils pull in turn, so that the iron in their middle runs after them and nothing touches it; it runs once it has come open",
		can: ["comeOpen"],
		of: {
			name: "looks",
			means:
				"whether it is only thought of (dream), so and runs the other way round (back), built of iron and copper as large as that (steel), or small and on a bench (small)",
			usual: "steel",
			of: ["dream", "back", "steel", "small"],
		},
		size: [1.2, 1.38, 0.42],
		runs: {
			dream: {
				at: [0, 0.78, 0],
				turns: 0.4,
				after: { lit: 4, by: 0.09 },
			},
			back: {
				at: [0, 0.78, 0],
				turns: -0.4,
				after: { lit: 4, by: 0.09 },
			},
			steel: { at: [0, 0.78, 0], turns: 0.9 },
			small: { at: [0, 1.09, 0], turns: 1.1 },
		},
	},
	motorsketch: {
		version: 1,
		label: "モーターの図",
		means:
			"The lines of a fieldmotor on a large sheet, on an easel; nobody can carry it",
		can: [],
		size: [1.22, 1.82, 0.63],
	},
	sandsketch: {
		version: 2,
		label: "砂に描いた図",
		means:
			"The same lines, drawn on the ground with a stick, as large as a table",
		can: [],
		size: [1.48, 0.031, 1.48],
	},
	rocketapart: {
		version: 1,
		label: "ばらしたロケット",
		means:
			"The lower stage of a small rocket, taken apart on the sand under two palms: its skin on a cradle, its black ring, its engine on a stand and its small parts in a row; for a stage out of doors, further back; nobody can carry it, nor stand where it is",
		can: [],
		size: [8, 3.64, 3.66],
	},
	feast: {
		version: 1,
		label: "ごちそうの食卓",
		means:
			"A table with an ox roasted whole, eight salmon and three casks of mead, or with what is left when all of it has been eaten; whoever eats stands behind it, nobody can take any of it",
		can: [],
		of: {
			name: "left",
			means: "whether all of it is still there, or only bones and empty casks",
			usual: "all",
			of: ["all", "bones"],
		},
		size: [1.3, 0.952, 0.506],
		raised: true,
	},
	necklace: {
		version: 2,
		label: "首飾り",
		means:
			"A broad collar of gold with stones and drops of amber, fit for a goddess; whoever holds it shows it to those who watch, and one can have it on round the neck",
		can: ["pickUp", "putDown"],
		size: [0.284, 0.316, 0.038],
		grip: { palm: [0.082, 0.284, 0], into: [-1, 0, 0] },
		wears: "neck",
	},
	serpent: {
		version: 1,
		label: "大蛇の首",
		means:
			"One of the eight heads of a huge serpent, come through a gate in a fence to a cask of its own; it drinks, has drunk and sleeps, or has been cut off, without blood. As high as a grown person, and nobody can stand right behind it",
		can: [],
		of: {
			name: "does",
			means:
				"whether it drinks, its eyes open, sleeps beside the empty cask, or has been slain there",
			usual: "drinks",
			of: ["drinks", "sleeps", "slain"],
		},
		size: [1.56, 1.392, 1.66],
	},
	neck: {
		version: 1,
		label: "寝ている首",
		means:
			"One of the heads of a huge serpent, asleep across the way beside its empty cask. Struck by a blade, it takes a moment: in a later beat it is had to comeOpen, and the head comes off, without blood",
		can: ["comeOpen"],
		size: [1.86, 0.54, 1.06],
		falls: {
			at: [-0.32, 0.14, 0.06],
			about: [1, 0, 0],
			most: 1.25,
			by: [-0.14, 0.105, 0.26],
			hops: 0.16,
		},
	},
	tail: {
		version: 2,
		label: "大蛇の尾",
		means:
			"The end of a huge serpent's tail across the way, with small cedars on it. Struck by a blade, it takes a moment: in a later beat it is had to comeOpen, and its tip comes off; a sword that lies in it sticks out then",
		can: ["comeOpen"],
		size: [1.9, 0.64, 0.51],
		falls: {
			at: [-0.42, 0.15, 0.01],
			about: [0, 1, 0],
			most: -1.15,
			by: [-0.46, 0, 0.16],
			hops: 0.26,
			inside: [0.05, 0.165, 0],
			room: [0.92, 0.15, 0.18],
		},
	},
	housefly: {
		version: 1,
		label: "ハエ",
		means: "A housefly that sits on a table; nobody can take it",
		can: [],
		size: [0.012, 0.007, 0.015],
	},
	comb: {
		version: 1,
		label: "くし",
		means:
			"A small comb with an arched back and a blossom on it, of the colours of a girl's kimono; whoever holds it shows it to those who watch, and one can have it in their hair",
		can: ["pickUp", "putDown"],
		size: [0.172, 0.112, 0.022],
		grip: { palm: [0.085, 0.066, 0], into: [-1, 0, 0] },
		wears: "hair",
	},
	chopsticks: {
		version: 1,
		label: "箸",
		means:
			"A pair of lacquered chopsticks; they float, and may come down a river",
		can: ["pickUp", "putDown", "drift"],
		size: [0.262, 0.02, 0.056],
		grip: { palm: [0.118, 0.009, 0], into: [-1, 0, 0] },
	},
} as const satisfies Record<string, Model>;
export type ModelName = keyof typeof models;

/** What the file is called that one of them is drawn from. */
export function fileOf(
	name: ModelName,
	asked: Readonly<Record<string, unknown>> = {},
) {
	const { of, files }: Model = models[name];
	if (!of) return name;
	const word = mended({ [of.name]: of }, asked)[of.name] ?? of.usual;
	return files?.[String(word)] ?? `${name}-${word}`;
}

/** The same as whoever writes a script and whoever checks it have to know them. */
export const modelPlans: Readonly<Record<string, PropPlan>> =
	Object.fromEntries(
		Object.entries<Model>(models).map(
			([
				name,
				{
					version,
					means,
					can,
					of,
					paints,
					size,
					opens,
					falls,
					wears,
					fold,
					carries,
				},
			]) => [
				name,
				{
					version,
					means,
					can,
					...((of || paints) && {
						values: {
							...(of && {
								[of.name]: { means: of.means, usual: of.usual, of: of.of },
							}),
							...paints,
						},
					}),
					...(fold && {
						uses: ["open", "close"] as const,
						states: ["closed", "open"] as const,
					}),
					...(carries && { carries }),
					...(wears && { wears, uses: ["put-on", "take-off"] as const }),
					room: () => ({
						size,
						// (Where nothing may be there is no room.)
						...((opens || falls) && {
							in: opens?.room ?? falls?.room ?? [0, 0, 0],
						}),
					}),
				},
			],
		),
	);
