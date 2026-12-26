/** Things at places, what is built into a stage, and how things are: what of it can be played, and when each changes. */
import { expect, test } from "bun:test";
import { registered as everything } from "../scripts/play/registered";
import {
	check,
	digest,
	edited,
	recorded,
	sceneAt,
	timetables,
	type Judgement,
	type Registered,
	type Work,
} from "../src/play";
import { kitchen } from "../src/stages/kitchen/plan";
import { beat, body, type Loose } from "./play.fixture";

const registered: Registered = {
	stages: { kitchen },
	props: everything.props,
};
const bodies = { ann: body, ben: body };
type Begins = { at?: Loose; are?: Loose; time?: string };
/** Ann is at the sink, and Ben behind the table; on the counter are a kettle and a cup. */
const work = (events: Loose[], { at, are, time = "day" }: Begins = {}) => ({
	format: 2,
	title: "Tea",
	seed: 1,
	cast: ["ann", "ben"].map((id) => ({ id, name: id, person: {} })),
	props: ["kettle", "mug", "tub", "letter"].map((prop) => ({
		id: prop,
		name: prop,
		prop,
	})),
	scenes: [
		{
			id: "s1",
			title: "Tea",
			stage: "kitchen",
			time,
			begins: {
				at: {
					ann: "sink",
					ben: "dining",
					kettle: "sink",
					mug: "counter-left",
					tub: "dining",
					...at,
				},
				...(are && { are }),
			},
			beats: events.map((event, i) => beat(`b${i}`, { id: `e${i}`, ...event })),
		},
	],
});
const judged = (raw: unknown) => {
	const all = check(raw, registered);
	expect(all.work).toBeDefined();
	return all as Judgement;
};
const ann = (what: string, how: string, on?: string) => ({
	do: "use",
	who: "ann",
	what,
	how,
	...(on && { on }),
});
const takes = (what: string, who = "ann") => ({ do: "pickUp", who, what });
const puts = (what: string, at?: string) => ({
	do: "putDown",
	who: "ann",
	what,
	...(at && { at }),
});

test("tea is made, and all of it can be told at any time", () => {
	const { faults, scenes, ...rest } = judged(
		work(
			[
				ann("tap", "turn-on"),
				ann("tap", "turn-off"),
				takes("kettle"),
				ann("kettle", "pour", "mug"),
				puts("kettle"),
				takes("mug"),
				ann("mug", "drink"),
				{ do: "walk", who: "ann", to: "table-middle" },
				puts("mug", "table-middle"),
				{ do: "walk", who: "ann", to: "icebox" },
				ann("icebox", "open"),
			],
			{ time: "night" },
		),
	);
	expect(faults).toEqual([]);
	const end = scenes[0]!.end!;
	// (Ben is behind the middle of the table: she goes where nobody is.)
	expect(end.at.get("ann")).toBe("by-the-fridge");
	expect(end.at.get("mug")).toBe("table-middle");
	expect(end.much.get("mug")).toBeCloseTo(0.6);
	expect(end.much.get("icebox")).toBe(1);
	const [table] = timetables(
		{ faults, scenes, ...rest } as Judgement,
		registered,
		{ bodies },
	);
	const much = (what: string, second: number) =>
		sceneAt(table!, second).things.get(what)!.much ?? 0;
	const last = table!.to;
	const seen = Array.from({ length: 400 }, (_, i) => (i / 399) * last);
	/** From what to what it goes, without what lies between. */
	const steps = (what: string) =>
		seen
			.map((second) => much(what, second))
			.filter((it, i, all) => it !== all[i - 1] && it === all[i + 1]);
	expect(steps("tap").at(-1)).toBe(0);
	expect(Math.max(...seen.map((second) => much("tap", second)))).toBe(1);
	expect(steps("mug").map((it) => it.toFixed(2))).toEqual([
		"0.00",
		"1.00",
		"0.60",
	]);
	// (It is night: the light is on from the first.)
	expect(steps("light")).toEqual([1]);
	expect(much("icebox", 0)).toBe(0);
	expect(much("icebox", last)).toBe(1);
});

/** What is broken in it, its events, how it begins, in which step it stops and why. */
const broken: [string, Loose[], Begins, number, string][] = [
	["a place that there is not", [], { at: { mug: "shelf" } }, 2, "missing"],
	[
		"somebody at a place for things",
		[],
		{ at: { ben: "table-middle" } },
		2,
		"missing",
	],
	[
		"two things at one place",
		[],
		{ at: { letter: "counter-left" } },
		4,
		"crowded",
	],
	[
		"a state that it cannot have",
		[],
		{ at: { letter: "dining-beside" }, are: { letter: "full" } },
		3,
		"state",
	],
	[
		"put down where somebody else is",
		[takes("mug"), puts("mug", "table-corner")],
		{},
		4,
		"farFrom",
	],
	[
		"put down on something",
		[takes("mug"), puts("mug", "sink")],
		{},
		4,
		"crowded",
	],
	["the tap picked up", [takes("tap")], {}, 2, "missing"],
	[
		"poured into what is full",
		[takes("kettle"), ann("kettle", "pour", "mug")],
		{ are: { mug: "full" } },
		3,
		"already",
	],
	[
		"poured into a tub",
		[takes("kettle"), ann("kettle", "pour", "tub")],
		{ at: { mug: "dining-end", tub: "counter-left" } },
		3,
		"state",
	],
	[
		"poured into nothing",
		[takes("kettle"), ann("kettle", "pour")],
		{},
		3,
		"onWhat",
	],
	[
		"the light turned on at night",
		[ann("light", "turn-on")],
		{ at: { ann: "door" }, time: "night" },
		3,
		"already",
	],
	["the fridge opened from the sink", [ann("icebox", "open")], {}, 4, "apart"],
	[
		"the tap turned on with both hands full",
		[takes("tub"), ann("tap", "turn-on")],
		{ at: { mug: "dining-end", kettle: "dining-end", tub: "sink" } },
		3,
		"handsFull",
	],
	["the tap opened", [ann("tap", "open")], {}, 3, "cannot"],
];
test.each(broken)("%s is no play", (_, events, begins, step, kind) => {
	const { faults } = judged(work(events, begins));
	const found: unknown[] = faults.map((it) => [it.step, it.kind]);
	expect(found).toContainEqual([step, kind]);
	expect(faults.length).toBeLessThan(3);
});
test("nobody brings a tap of their own", () => {
	const own = work([]);
	own.props.push({ id: "mine", name: "mine", prop: "tap" });
	expect(judged(own).faults).toMatchObject([
		{ step: 2, of: "mine", kind: "builtIn" },
	]);
});

test("a thing that is called as what is built in is told of, and is not taken for it", () => {
	for (const prop of ["letter", "nonsense"]) {
		const raw = work([ann("tap", "turn-on")], { are: { tap: "on" } });
		raw.props.push({ id: "tap", name: "x", prop });
		const kinds = check(raw, registered).faults.map(({ kind }) => kind);
		expect(kinds).toContain("likeAMark");
		expect(kinds.includes("missing")).toBe(prop === "nonsense");
		expect(kinds).not.toContain("state");
	}
});

test("a work is recorded with the version of what is built into its stages, and told of another", () => {
	const made = recorded(judged(work([])).work, registered);
	expect(Object.keys(made.madeWith!.props)).toEqual(
		expect.arrayContaining(["kettle", "tap", "hob", "fridge", "toggle"]),
	);
	const { tap, ...props } = registered.props;
	const newer = { ...props, tap: { ...tap!, version: tap!.version + 1 } };
	const { faults } = check(made, { ...registered, props: newer });
	expect(faults.map(({ kind, of }) => [kind, of])).toEqual([["version", "s1"]]);
});

test("whoever puts out their hands to what comes open is turned to it first, and all else waits for that", () => {
	const at = { ann: "dining", ben: "sink", chest: "table-middle" };
	const turnedTo = (event: Loose) => {
		const raw = work([event], { at: { ...at, tub: "counter-right" } });
		raw.props.push({ id: "chest", name: "chest", prop: "giant-peach" });
		const all = judged(raw);
		expect(all.faults).toEqual([]);
		const [table] = timetables(all, registered, { bodies });
		const { moves } = table!.people.get("ann")!;
		const has = moves.find((it) => "has" in it) as { has: number };
		expect(table!.opens.get("chest")!.from).toBeCloseTo(has.has);
		return sceneAt(table!, has.has).people.get("ann")!.yaw;
	};
	const yaw = turnedTo({ do: "comeOpen", what: "chest", who: "ann" });
	expect(Math.abs(yaw)).toBeGreaterThan(0.3);
	expect(yaw).toBeCloseTo(turnedTo({ do: "open", what: "chest", who: "ann" }));
});

test("where somebody has to go first, the fix has them go", () => {
	for (const [events, to] of [
		[[ann("icebox", "open")], "by-the-fridge"],
		[[takes("mug"), puts("mug", "table-corner")], "dining-end"],
	] as const) {
		const raw = work([...events]);
		const [fault] = judged(raw).faults;
		const { work: now } = edited(
			raw as unknown as Work,
			fault!.fix,
			registered,
		);
		const mended = judged(now);
		expect(mended.faults).toEqual([]);
		expect(mended.scenes[0]!.end!.at.get("ann")).toBe(to);
	}
});

test("whoever writes is told of places, and of what is built in with its uses and states", () => {
	const text = digest(registered);
	expect(text).toContain("- table-middle (dining, dining-beside): ");
	expect(text).toContain(
		"- icebox (by-the-fridge; use to open, use to close; closed or open): ",
	);
	expect(text).toContain("off or on, on in the evening and night): ");
	expect(text).toMatch(
		/- mug \(pickUp, putDown, use to drink, use to toast; empty or full\): /,
	);
});
