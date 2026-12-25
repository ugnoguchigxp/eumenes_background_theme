/** Eating, wiping, stirring and washing: what of it can be played, where it is done, and what is changed by it. */
import { expect, test } from "bun:test";
import { registered as everything } from "../scripts/play/registered";
import {
	check,
	sceneAt,
	timetables,
	type Judgement,
	type Registered,
} from "../src/play";
import { kitchen } from "../src/stages/kitchen/plan";
import { riverBank } from "../src/stages/river-bank/plan";
import { beat, body, type Loose } from "./play.fixture";

const registered: Registered = {
	stages: { kitchen, "river-bank": riverBank },
	props: everything.props,
};
const props = {
	mug: "mug",
	spoon: "spoon",
	towel: "dish-towel",
	bread: "bread",
	plate: "plate",
	washing: "laundry",
	tub: "tub",
};
type Begins = { at?: Loose; are?: Loose; stage?: string };
/** Ann is behind the table with nothing in her hands, and Ben at the sink. */
const work = (events: Loose[], { at, are, stage = "kitchen" }: Begins = {}) => {
	const there = {
		ann: "dining",
		ben: "sink",
		mug: "table-middle",
		spoon: "dining",
		towel: "table-corner",
		...at,
	};
	return {
		format: 2,
		title: "Chores",
		seed: 1,
		cast: ["ann", "ben"].map((id) => ({ id, name: id, person: {} })),
		props: Object.entries(props)
			.filter(([id]) => id in there)
			.map(([id, prop]) => ({ id, name: id, prop })),
		scenes: [
			{
				id: "s1",
				title: "",
				stage,
				time: "day",
				begins: { at: there, are: { mug: "full", ...are } },
				beats: events.map((event, i) =>
					beat(`b${i}`, { id: `e${i}`, ...event }),
				),
			},
		],
	};
};
const use = (what: string, how: string, on?: string, who = "ann") => ({
	do: "use",
	who,
	what,
	how,
	...(on && { on }),
});
const takes = (what: string, who = "ann") => ({ do: "pickUp", who, what });
const played = (events: Loose[], begins?: Begins) => {
	const judged = check(work(events, begins), registered) as Judgement;
	expect(judged.faults).toEqual([]);
	const [table] = timetables(judged, registered, {
		bodies: { ann: body, ben: body },
	});
	/** What somebody does with a thing in one of these beats. */
	const using = (event: number, part = 0.5, who = "ann") => {
		const { from, to } = table!.events.find(({ id }) => id === `e${event}`)!;
		return sceneAt(table!, from + part * (to - from)).people.get(who)!.use!;
	};
	return { table: table!, using };
};

/** What is wrong with it, its events, how it begins, and why it cannot be played. */
const broken: [string, Loose[], Begins, string][] = [
	["a mug that is eaten", [takes("mug"), use("mug", "eat")], {}, "cannot"],
	[
		"a mug that is wiped",
		[takes("towel"), use("towel", "wipe", "mug")],
		{},
		"cannot",
	],
	[
		"a spoon that stirs nothing",
		[takes("spoon"), use("spoon", "stir")],
		{},
		"onWhat",
	],
	[
		"a spoon that stirs in an empty mug",
		[takes("spoon"), use("spoon", "stir", "mug")],
		{ are: { mug: "empty" } },
		"isNot",
	],
	[
		"hands under a tap that is off",
		[use("tap", "wash", undefined, "ben")],
		{},
		"isNot",
	],
	[
		"hands that are washed in something else",
		[use("tap", "wash", "mug", "ben")],
		{},
		"onWhat",
	],
	[
		"hands that have something in them",
		[
			use("tap", "turn-on", undefined, "ben"),
			takes("bread", "ben"),
			use("tap", "wash", undefined, "ben"),
		],
		{ at: { bread: "sink" } },
		"held",
	],
	[
		"wiping the water one stands in",
		[use("towel", "wipe")],
		{
			stage: "river-bank",
			at: {
				ann: "shallows",
				towel: "ann",
				ben: "bank",
				mug: "bank",
				spoon: "washing-place",
			},
		},
		"onWater",
	],
	[
		"a plate that is washed where no water is",
		[takes("plate"), use("plate", "wash")],
		{ at: { plate: "dining", spoon: "sink" } },
		"noWater",
	],
	[
		"a plate that is washed in a mug",
		[takes("plate"), use("plate", "wash", "mug")],
		{ at: { plate: "dining", spoon: "sink" } },
		"noWater",
	],
	[
		"a tub that is wiped",
		[takes("towel"), use("towel", "wipe", "tub")],
		{ at: { tub: "dining", spoon: "sink" } },
		"cannot",
	],
];
test.each(broken)("%s is no play", (_, events, begins, kind) => {
	const { faults } = check(work(events, begins), registered);
	expect(faults.map((it) => it.kind)).toContain(kind as never);
});

test("a bite takes an eighth of it, and after eight there is no more to be gone", () => {
	const eats = Array.from({ length: 9 }, () => use("bread", "eat"));
	const { table, using } = played([takes("bread"), ...eats], {
		at: { bread: "dining", spoon: "sink" },
	});
	const much = (part: number, event: number) => {
		const { from, to } = table.events[event]!;
		return (
			sceneAt(table, from + part * (to - from)).things.get("bread")!.much ?? 0
		);
	};
	for (const [i] of eats.entries()) {
		expect(much(0.2, i + 1)).toBeCloseTo(Math.min(1, i / 8));
		expect(much(0.6, i + 1)).toBeCloseTo(Math.min(1, (i + 1) / 8));
		// (Which bite it is does not change while it is bitten off.)
		for (const part of [0.05, 0.36, 0.9])
			expect(using(i + 1, part).much).toBeCloseTo(Math.min(1, (i + 1) / 8));
	}
});

test("who sits eats and stirs, and gets up to wipe", () => {
	const sits = { do: "sit", who: "ann", on: "table-stool" };
	played([sits, takes("spoon"), use("spoon", "stir", "mug")]);
	const { faults } = check(
		work([sits, takes("towel"), use("towel", "wipe")]),
		registered,
	);
	expect(faults.map(({ of, kind }) => [of, kind])).toEqual([["e2", "sits"]]);
	expect(faults[0]!.fix).toBeDefined();
});

test("a table is wiped before whoever does it, beside what stands there, and never in the sink", () => {
	const gap = ([a, b]: readonly number[], [x, z]: readonly number[]) =>
		Math.hypot(a! - x!, b! - z!);
	const at = (events: Loose[], begins?: Begins, who = "ann") => {
		const { using } = played(events, begins);
		return using(events.length - 1, 0.5, who).lies!;
	};
	const free = at([takes("towel"), use("towel", "wipe")], {
		at: { spoon: "sink" },
	});
	expect(gap(free.at, kitchen.marks.dining!.at)).toBeLessThan(0.5);
	expect(free.high).toBe(kitchen.marks.dining!.high!);
	// (A plate lies there.)
	const beside = at([takes("towel"), use("towel", "wipe")], {
		at: { plate: "dining", spoon: "sink" },
	});
	expect(gap(beside.at, kitchen.marks.dining!.spot)).toBeGreaterThan(0.2);
	expect(beside.high).toBe(free.high!);
	const sink = at(
		[takes("towel", "ben"), use("towel", "wipe", undefined, "ben")],
		{ at: { towel: "sink" } },
		"ben",
	);
	expect(gap(sink.at, kitchen.marks.sink!.spot)).toBeGreaterThan(0.25);
	// What is wiped is wiped where it stands.
	const plate = at([takes("towel"), use("towel", "wipe", "plate")], {
		at: { plate: "dining", spoon: "sink" },
	});
	expect(plate.at).toEqual(kitchen.marks.dining!.spot);
});

test("things are washed under a tap, in a tub, and in a river where it is within reach; and it takes longer down on the ground", () => {
	const long = (events: Loose[], begins: Begins, who = "ann") => {
		const { using } = played(events, begins);
		return using(events.length - 1, 0.5, who);
	};
	const tap = long(
		[
			use("tap", "turn-on", undefined, "ben"),
			takes("plate", "ben"),
			use("plate", "wash", "tap", "ben"),
		],
		{ at: { plate: "sink" } },
		"ben",
	);
	expect(tap.on).toBe("tap");
	const at = {
		ann: "washing-place",
		ben: "bank",
		mug: "bank-beside",
		spoon: "shallows",
	};
	const river = long([takes("washing"), use("washing", "wash")], {
		stage: "river-bank",
		at: { ...at, washing: "washing-place", towel: "bank" },
	});
	expect(river.lies!.at).toEqual(riverBank.marks["washing-place"]!.water!.at);
	expect(river.lies!.afloat).toBe(false);
	expect(river.long).toBeGreaterThan(tap.long + 1);
	const { faults } = check(
		work([use("tub", "wash", undefined, "ben")], {
			stage: "river-bank",
			at: { ...at, tub: "bank", towel: "washing-place" },
			are: { tub: "full" },
		}),
		registered,
	);
	expect(faults).toEqual([]);
});
