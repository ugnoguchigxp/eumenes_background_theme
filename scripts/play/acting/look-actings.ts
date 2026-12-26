/** More pictures for ./look.ts: moods that stay, whoever sits or walks meanwhile, whoever writes or mends, sleep, and fights. */
import { STROKE, STROKES } from "../../../src/algorithms/strokes";
import { RAISED } from "../../../src/play/digging";
import { USES } from "../../../src/play/uses";
import type { Moment, Sheet } from "./look-page";

const who = "one";
const young = { seed: 9 };
const old = { seed: 12, sex: -1, age: 72, wear: { top: "apronKimono" } };
const stout = { seed: 23, sex: 1, age: 50, body: { weight: 3 } };
const tall = { seed: 22, sex: 1, age: 30, body: { height: 2.4 } };
const child = { seed: 5, age: 6 };

const evenly = (event: number, count: number, from = 0, to = 1): Moment[] =>
	Array.from({ length: count }, (_, i) => [
		event,
		from + ((to - from) * i) / Math.max(1, count - 1),
	]);
/** One alone on level ground. */
const alone = (
	events: Sheet["events"],
	moments: Moment[],
	angles: number[],
	more: Partial<Sheet> = {},
): Sheet => ({
	level: true,
	people: [young, old],
	events,
	moments,
	angles,
	width: 200,
	height: 240,
	columns: Math.min(12, moments.length * angles.length),
	size: 2,
	middle: 0.86,
	...more,
});
const shown = (how: string, count = 6, angles = [15, 80], more = {}) =>
	alone(
		[{ do: "gesture", who, how }],
		evenly(0, count, 0.08, 0.92),
		angles,
		more,
	);
/** The face and the hands of the same: each finger is seen. */
const closer = (how: string, count = 4): Sheet =>
	alone(
		[{ do: "gesture", who, how }],
		evenly(0, count, 0.46, 0.6),
		[-25, 25, 75],
		{ size: 0.85, middle: 1.26, columns: 12, people: [young, old, stout] },
	);
/** How somebody stands after their face has changed: so many seconds of it. */
const stays = (mood: string, count = 12): Sheet =>
	alone(
		[
			{ do: "feel", who, mood },
			{ do: "wait", long: "long" },
		],
		evenly(1, count),
		[40],
	);
const startles = (how: string, count = 8, to = 1, angles = [20, 85]) =>
	alone([{ do: "startle", who, how }], evenly(0, count, 0.02, to), angles);
const faced = { one: "square", two: "square-beside" };
/** Two at once, one after the other in the same row. */
const against = (
	events: Record<string, unknown>[],
	count = 12,
	more: Partial<Sheet> = {},
): Sheet => ({
	...alone([events], evenly(0, count, 0.02, 0.98), [90]),
	people: [young, tall],
	other: { seed: 16 },
	begins: faced,
	framing: "both",
	width: 300,
	height: 260,
	size: 2.2,
	middle: 0.9,
	columns: 6,
	...more,
});
/** The moments before a blow lands, and after. */
const near = (how: string, answer: Record<string, unknown>) =>
	against([{ do: "gesture", who, how, to: "two" }, answer], 12, {
		moments: evenly(0, 12, 0.5, 0.72),
		size: 1.5,
		middle: 1.05,
	});
/** Something is done with what lies there, to something else that does, on a table or on the ground. */
const chore = (
	what: string,
	how: string,
	{ on, table, values }: { on?: string; table?: true; values?: object },
): Sheet => ({
	...alone(
		[{ do: "use", who, what, how, ...(on && { on }) }],
		evenly(0, 8, 0.05, 0.95),
		[30, 90],
	),
	people: [young, tall],
	begins: { one: "square" },
	things: {
		...(table && { table: { prop: "table", at: "square" } }),
		[what]: { prop: what, at: who, ...(values && { values }) },
		...(on && { [on]: { prop: on, at: "square" } }),
	},
	columns: 8,
	width: 230,
});
/** Each way to sit of oneself, from the one before it. */
const sat = (on: string, more: Partial<Sheet> = {}): Sheet => ({
	...alone(
		[
			{ do: "sit", who, on },
			{ do: "wait", long: "long" },
			{ do: "wait", long: "long" },
			{ do: "wait", long: "long" },
			{ do: "wait", long: "long" },
		],
		[1, 2, 3, 4].flatMap((i): Moment[] => [
			[i, 0.35],
			[i, 0.99],
		]),
		[20, 80],
		{
			begins: { one: "square" },
			things: { [on]: { prop: on, at: "square" } },
			size: 1.75,
			middle: 0.68,
			columns: 8,
		},
	),
	people: [young, old, stout, tall],
	rests: {
		one: (["forward", "back", "folded", "crossed"] as const).map((how, i) => {
			const from = 2.6 + 2.4 * i;
			return { how, from, to: from + 1.9 };
		}),
	},
	...more,
});
/** They sit down at a wheel, draw it near, drive, wave from there, and get up again. */
const driving = (wheel: string): Sheet => ({
	...alone(
		[
			{ do: "sit", who, on: "seat" },
			{ do: "use", who, what: "seat", how: "drive" },
			{ do: "gesture", who, how: "wave" },
			{ do: "wait", long: "long" },
			{ do: "stand", who },
		],
		[
			[0, 0.6],
			[0, 0.75],
			[0, 0.88],
			[0, 1],
			[1, 0.8],
			[2, 0.5],
			[3, 0.3],
			[3, 0.7],
			[4, 0.2],
			[4, 0.75],
		],
		[20, 80],
		{
			begins: { one: "square" },
			things: {
				seat: { prop: "drivingseat", at: "square", values: { wheel } },
			},
			size: 1.8,
			middle: 0.7,
			columns: 10,
		},
	),
	people: [young, old, stout, tall],
});
/** One bite, from near. */
const eating = (what: string): Sheet => ({
	...chore(what, "eat", {}),
	people: [young, old, tall],
	angles: [15, -60, 70],
	moments: evenly(0, 4, 0.3, 0.75),
	size: 0.9,
	middle: 1.42,
	width: 200,
	columns: 12,
});
/** They do something with their hands on the way somewhere. */
const onTheirWay = (how: string): Sheet =>
	alone(
		[
			[
				{ do: "walk", who, to: "glasshouse" },
				{ do: "gesture", who, how },
			],
		],
		evenly(0, 8, 0.04, 0.6),
		[60],
		{ begins: { one: "square" }, columns: 8 },
	);
/** What they have in hand they put into a pocket, and get out again. */
const pocketed = (prop: string, people: Sheet["people"], seat?: string) => {
	const sits = seat ? [{ do: "sit", who, on: seat }] : [];
	const n = sits.length;
	return {
		...alone(
			[
				...sits,
				{ do: "use", who, what: "it", how: "put-away" },
				{ do: "use", who, what: "it", how: "take-out" },
			],
			[
				[n, 0.3],
				[n, 0.5],
				[n, 0.75],
				[n + 1, 0.2],
				[n + 1, 0.42],
				[n + 1, 0.56],
				[n + 1, 0.68],
				[n + 1, 0.8],
				[n + 1, 1],
			],
			[15, -60],
			{
				begins: { one: "square" },
				things: {
					it: { prop, at: who },
					...(seat && { [seat]: { prop: seat, at: "square" } }),
				},
				size: seat ? 1.5 : 1.3,
				middle: seat ? 0.7 : 1.1,
				columns: 6,
			},
		),
		people,
	} satisfies Sheet;
};
/** They pick something small up from the ground, and put it down again. */
const picking = (prop: string): Sheet => ({
	...alone(
		[
			{ do: "pickUp", who, what: "it" },
			{ do: "putDown", who, what: "it" },
		],
		[
			[0, 0.15],
			[0, 0.3],
			[0, 0.45],
			[0, 0.6],
			[0, 0.8],
			[0, 1],
			[1, 0.4],
			[1, 0.7],
		],
		[20, 80],
		{
			begins: { one: "square" },
			things: { it: { prop, at: "square" } },
			size: 1.9,
			middle: 0.8,
			columns: 8,
		},
	),
	people: [young, old, stout, tall],
});
/** One stroke of a shovel, the last of two, and what it is before and after that: by the seconds of the stroke. */
const digs = (
	seconds: readonly number[],
	angles: number[],
	more: Partial<Sheet> = {},
): Sheet => ({
	...alone(
		[{ do: "use", who, what: "shovel", how: "dig", on: "hole" }],
		seconds.map((s): Moment => [0, (RAISED + STROKE + s) / USES.dig]),
		angles,
	),
	begins: { one: "square" },
	things: {
		shovel: { prop: "shovel", at: who },
		hole: { prop: "dughole", at: "square" },
		hammer: { prop: "hammer", at: "hole", values: { long: 0.5, head: 0.24 } },
	},
	size: 2.1,
	middle: 0.8,
	ahead: 0.25,
	width: 230,
	height: 260,
	columns: seconds.length,
	...more,
});
const { strikes, treads, sunk, bears, heaved, up, flings, lands } = STROKES;
const stroke = [
	0,
	0.25,
	strikes,
	treads,
	sunk,
	bears + 0.2,
	heaved,
	up,
	2,
	flings,
	2.35,
	lands,
];
const king = {
	seed: 3015,
	sex: 1,
	age: 52,
	costume: "medieval.king",
	blend: "northEuropean",
	body: { height: 2, weight: 2.8, muscle: 1 },
};
const sword = {
	things: { blade: { prop: "blade", at: "one" } },
};
export const actings: Record<string, Sheet> = {
	laugh: shown("laugh"),
	weep: shown("weep"),
	relief: shown("relief"),
	myself: shown("myself"),
	"face-palm": shown("face-palm"),
	listen: shown("listen"),
	shrug: shown("shrug"),
	count: shown("count", 8),
	"so-big": shown("so-big"),
	peer: shown("peer"),
	hush: shown("hush"),
	kneel: shown("kneel", 8, [30, 90]),
	"face-palm-close": closer("face-palm", 2),
	"listen-close": closer("listen", 2),
	"count-close": closer("count"),
	"peer-close": closer("peer", 2),
	"hush-close": closer("hush", 2),
	"myself-close": closer("myself", 2),
	"pose-close": closer("pose", 2),
	search: shown("search", 8, [15, 75, -75]),
	stretch: shown("stretch"),
	doze: shown("doze", 10),
	"one-foot": shown("one-foot"),
	"square-up": shown("square-up"),
	punch: shown("punch", 10),
	kick: shown("kick", 10),
	block: shown("block"),
	dodge: shown("dodge"),
	"outbursts-near": {
		...alone(
			["laugh", "weep", "relief", "stretch", "block", "square-up"].map(
				(how) => ({ do: "gesture", who, how }),
			),
			[0, 1, 2, 3, 4, 5].map((i): Moment => [i, 0.5]),
			[10, -55],
		),
		people: [young, old, stout, child],
		framing: "face",
		size: 0.95,
		width: 230,
		height: 230,
	},
	"stays-laughing": stays("laughing"),
	"stays-sad": stays("sad", 6),
	"stays-troubled": stays("troubled", 6),
	"stays-near": {
		...alone(
			["laughing", "glad", "sad", "relieved", "troubled", "angry"].flatMap(
				(mood) => [
					{ do: "feel", who, mood },
					{ do: "wait", long: "short" },
				],
			),
			[1, 3, 5, 7, 9, 11].map((i): Moment => [i, 0.5]),
			[15],
		),
		people: [young, old, stout, child],
		framing: "face",
		size: 0.6,
		width: 240,
		height: 240,
	},
	"sat-chair": sat("chair"),
	"sat-sofa": sat("sofa"),
	"sat-stool": sat("stool"),
	"sat-crossed": {
		...sat("chair"),
		people: [young, tall, { seed: 11 }, { seed: 31 }, { seed: 40 }, stout],
		moments: [
			[4, 0.2],
			[4, 0.5],
			[4, 0.99],
		],
		angles: [10, 50, -50],
		size: 1.3,
		middle: 0.5,
		columns: 9,
	},
	drive: driving("car"),
	"pick-letter": picking("letter"),
	"pick-phone": picking("phone"),
	"eat-apple": eating("apple"),
	"eat-bread": eating("bread"),
	"way-wave": onTheirWay("wave"),
	"way-clap": onTheirWay("clap"),
	"way-weep": onTheirWay("weep"),
	"way-beside": against(
		[
			{ do: "walk", who, to: "meeting" },
			{ do: "walk", who: "two", to: "meeting-beside", beside: who },
		],
		12,
		{ moments: evenly(0, 12, 0, 1), angles: [20], size: 2.6 },
	),
	"pocket-letter": pocketed("letter", [young, old, tall]),
	"pocket-phone": pocketed("phone", [young, old, tall, stout]),
	"pocket-sat": pocketed("phone", [young, tall, stout], "chair"),
	"drive-bus": {
		...driving("bus"),
		people: [young, { seed: 12, age: 9 }, stout],
		moments: [
			[0, 1],
			[1, 0.55],
			[1, 0.7],
			[1, 0.82],
			[1, 0.95],
			[2, 0.5],
		],
		angles: [25, -60],
		size: 1.3,
		middle: 0.85,
		columns: 6,
	},
	flinch: startles("flinch"),
	reel: startles("reel"),
	asleep: alone(
		[
			{ do: "startle", who, how: "asleep" },
			{ do: "stand", who },
		],
		[...evenly(0, 12), ...evenly(1, 12)],
		[90],
		{ width: 260, height: 170, columns: 6, size: 1.95, middle: 0.75 },
	),
	hit: against([
		{ do: "gesture", who, how: "punch", to: "two" },
		{ do: "startle", who: "two", how: "reel" },
	]),
	kicked: against([
		{ do: "gesture", who, how: "kick", to: "two" },
		{ do: "startle", who: "two", how: "stagger" },
	]),
	blocked: against([
		{ do: "gesture", who, how: "punch", to: "two" },
		{ do: "gesture", who: "two", how: "block", to: who },
	]),
	dodged: against([
		{ do: "gesture", who, how: "punch", to: "two" },
		{ do: "gesture", who: "two", how: "dodge" },
	]),
	"hit-near": near("punch", { do: "startle", who: "two", how: "reel" }),
	"kick-near": near("kick", { do: "startle", who: "two", how: "stagger" }),
	"block-near": near("punch", {
		do: "gesture",
		who: "two",
		how: "block",
		to: who,
	}),
	"write-letter": chore("pen", "write", { on: "letter", table: true }),
	"write-sand": chore("pen", "write", {
		values: { like: "stick", long: 0.45 },
	}),
	"mend-chest": chore("wrench", "mend", { on: "chest" }),
	"mend-kettle": chore("wrench", "mend", { on: "kettle", table: true }),
	dig: digs(stroke, [90]),
	"dig-front": digs(stroke, [15]),
	"dig-back": digs(stroke, [-60]),
	"dig-all": digs([strikes, treads, sunk, heaved, up, flings], [80, 10], {
		people: [king, child, tall, stout, old],
		columns: 12,
	}),
	"dig-near": digs([0.2, treads, heaved, 2, 2.2, 2.4], [30, -50], {
		people: [tall, king, stout],
		size: 1.2,
		middle: 0.95,
		ahead: 0.2,
		width: 260,
		height: 260,
		columns: 12,
	}),
	"dig-hole": digs(
		[-3.8, heaved - STROKE, up - STROKE, 0, heaved, 1.7, up, 2.3, 3.79],
		[-140],
		{
			people: [young],
			size: 1.3,
			middle: 0.12,
			ahead: 0.75,
			over: 0.42,
			width: 420,
			height: 330,
			columns: 3,
		},
	),
	"dig-snow": digs([-3.8, up - STROKE, 1.7, 3.79], [-140, 20], {
		people: [young],
		things: {
			shovel: { prop: "shovel", at: who },
			hole: { prop: "dughole", at: "square", values: { ground: "snow" } },
			hammer: { prop: "hammer", at: "hole", values: { long: 0.5, head: 0.24 } },
		},
		size: 1.5,
		middle: 0.15,
		ahead: 0.75,
		over: 0.42,
		width: 420,
		height: 330,
		columns: 4,
	}),
	"dig-ends": digs([-3.6, -3.3, -3, -2.8, 2.9, 3.2, 3.5, 3.79], [80, 10], {
		people: [young, king],
		columns: 16,
	}),
	"shake-hands": against([
		{ do: "together", who, with: "two", how: "shake-hands" },
	]),
	"hand-spelling": against([
		{ do: "together", who, with: "two", how: "hand-spelling" },
	]),
	grapple: against([{ do: "together", who, with: "two", how: "grapple" }]),
	ready: alone(
		[{ do: "use", who, what: "blade", how: "ready" }],
		evenly(0, 6),
		[15, 80, -80],
		{ ...sword, begins: { one: "square", blade: "one" }, columns: 6 },
	),
	slash: alone(
		[{ do: "use", who, what: "blade", how: "slash" }],
		evenly(0, 12),
		[20, 85],
		{ ...sword, columns: 12 },
	),
	parry: alone(
		[{ do: "use", who, what: "blade", how: "parry" }],
		evenly(0, 6),
		[15, 80],
		{ ...sword, columns: 12 },
	),
	duel: against(
		[
			{ do: "use", who, what: "blade", how: "slash", on: "two" },
			{ do: "use", who: "two", what: "other", how: "parry", on: who },
		],
		12,
		{
			things: {
				blade: { prop: "blade", at: "one" },
				other: { prop: "blade", at: "two" },
			},
		},
	),
	"cut-down": against(
		[
			{ do: "use", who, what: "blade", how: "slash", on: "two" },
			{ do: "startle", who: "two", how: "reel" },
		],
		12,
		sword,
	),
	folded: {
		level: true,
		people: [
			{
				seed: 4,
				sex: -0.9,
				age: 38,
				wear: {
					top: "turtleneck",
					over: "blazer",
					bottom: "straight",
					slung: "none",
				},
			},
			{
				seed: 4,
				sex: -0.8,
				age: 28,
				wear: {
					top: "shirt",
					over: "cardigan",
					bottom: "longSkirt",
					slung: "none",
				},
			},
			{
				seed: 3,
				sex: 1,
				age: 40,
				wear: {
					top: "shirt",
					over: "blazer",
					bottom: "straight",
					slung: "none",
				},
			},
			{
				seed: 9,
				sex: 1,
				age: 46,
				body: { weight: 1.8 },
				wear: {
					top: "shirt",
					over: "blazer",
					bottom: "straight",
					slung: "none",
				},
			},
			old,
		],
		begins: { one: "square" },
		things: { mark: { prop: "mug", at: "square-beside" } },
		events: [
			{ do: "wait", long: "long" },
			{ do: "look", who, at: "mark" },
			{ do: "wait", long: "long" },
			{ do: "wait", long: "long" },
		],
		bears: {
			one: [
				{ arms: "folded", weight: 0, from: 0, to: 1.5 },
				{ arms: "clasped", weight: 0, from: 5.5, to: 7.0 },
			],
		},
		moments: [
			[0, 0.3],
			[0, 0.95],
			[2, 0.5],
			[3, 0.95],
		],
		angles: [0, -40, 40],
		width: 220,
		height: 250,
		columns: 12,
		size: 1.05,
		middle: 1.08,
	},
};
