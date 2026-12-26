/** A table that a work brings: what lies on it, how high that is, and what is too much for it; and a board, that stands behind all that. */
import { expect, test } from "bun:test";
import { made, plans } from "../scripts/play/made";
import { registered } from "../scripts/play/registered";
import { bearingOf } from "../src/props/bearing";
import {
	check,
	digest,
	sceneAt,
	timetables,
	type Judgement,
	type Work,
} from "../src/play";
import { table } from "../src/things/table";
import { body } from "./play.fixture";

type Event = Record<string, unknown>;
type Asked = [prop: string, values?: Record<string, unknown>];
const work = (
	stage: string,
	at: Record<string, string>,
	props: Record<string, Asked>,
	events: readonly Event[] = [],
) => ({
	format: 2,
	title: "",
	seed: 1,
	cast: ["ann", "bob"].map((id) => ({ id, name: "", person: {} })),
	props: Object.entries(props).map(([id, [prop, values]]) => ({
		id,
		name: "",
		prop,
		...(values && { values }),
	})),
	scenes: [
		{
			id: "one",
			title: "",
			stage,
			time: "day",
			begins: { at },
			beats: events.map((it, i) => ({
				id: `a${i}`,
				events: [{ id: `a${i}e`, ...it }],
			})),
		},
	],
});
const faults = (raw: unknown) =>
	check(raw, registered).faults.map(({ kind, of, names }) => [
		kind,
		of,
		...names,
	]);
const played = (raw: unknown) => {
	const judged = check(raw, registered);
	expect(judged.faults).toEqual([]);
	return timetables(
		judged as Judgement as typeof judged & { work: Work },
		registered,
		{ bodies: { ann: body, bob: body } },
	);
};
const highOf = (it: unknown) => (it as { high?: number }).high ?? 0;
const takes = { do: "pickUp", who: "ann", what: "mug" };
const puts = { do: "putDown", who: "ann", what: "mug" };
const square = { ann: "square", table: "square", mug: "square" };
const mug: Asked = ["mug"];

test("what is at the mark of a table lies on it, is taken from there, and is put back there", () => {
	for (const high of [0.33, 0.72, 1.05]) {
		const things = { table: ["table", { high }] as Asked, mug };
		const [one] = played(work("stone-square", square, things, [takes, puts]));
		const up = (t: number) => highOf(sceneAt(one!, t).things.get("mug"));
		expect(up(one!.from)).toBeCloseTo(high, 6);
		expect(up(one!.to)).toBeCloseTo(high, 6);
		expect(highOf(sceneAt(one!, one!.to).things.get("table"))).toBe(0);
	}
	// (Without a table it lies on the ground.)
	const { table: _, ...bare } = square;
	const [one] = played(work("stone-square", bare, { mug }, [takes, puts]));
	expect(highOf(sceneAt(one!, one!.to).things.get("mug"))).toBe(0);
});

test("what is laid on a flat rug lies on top of it, and what has legs stands on the floor", () => {
	const rug: Asked = ["rug", { kind: "shag" }];
	const at = { rug: "square", mug: "square" };
	const highAt = (props: Record<string, Asked>, what: string) => {
		const own = Object.fromEntries(
			["ann", ...Object.keys(props)].map((id) => [id, "square"]),
		);
		const [one] = played(work("stone-square", own, props, []));
		return highOf(sceneAt(one!, one!.from).things.get(what));
	};
	expect(highAt({ rug, mug }, "mug")).toBeWithin(0.03, 0.07);
	expect(highAt({ rug, stool: ["stool"] }, "stool")).toBe(0);
	expect(highAt({ rug, table: ["table"] }, "rug")).toBe(0);
	expect(highAt({ rug, table: ["table"], mug }, "mug")).toBeCloseTo(0.72, 6);
	// (Taken from there, and put back.)
	const [one] = played(
		work("stone-square", { ann: "square", ...at }, { rug, mug }, [takes, puts]),
	);
	expect(highOf(sceneAt(one!, one!.to).things.get("mug"))).toBeWithin(
		0.03,
		0.07,
	);
});

test("a flat rug is in the way of nothing at its mark but another rug: rolled up it is", () => {
	const of = (...all: Asked[]) => {
		const props = Object.fromEntries(all.map((one, i) => [`p${i}`, one]));
		const at = Object.fromEntries(
			["ann", ...Object.keys(props)].map((id) => [id, "square"]),
		);
		return faults(work("stone-square", at, props)).map(([kind]) => kind);
	};
	const rug: Asked = ["rug", { kind: "persian" }];
	expect(of(rug, ["table"], mug)).toEqual([]);
	expect(of(["stool"], rug)).toEqual([]);
	expect(of(rug, rug)).toEqual(["crowded"]);
	// (However deep its pile is, or its folds.)
	for (const own of [{ pile: 4 }, { lies: "ruffled", much: 1 }])
		expect(of(["rug", { kind: "shag", ...own }], ["stool"])).toEqual([]);
	for (const kind of ["yoga-mat", "persian"])
		expect(of(["rug", { kind, lies: "rolled" }], ["stool"])).toEqual([
			"crowded",
		]);
});

test("one brings something to a table and lays it on that", () => {
	const at = { ...square, bob: "glasshouse", mug: "glasshouse" };
	const [one] = played(
		work("stone-square", at, { table: ["table"], mug }, [
			{ ...takes, who: "bob" },
			{ do: "walk", who: "ann", to: "tower" },
			{ do: "walk", who: "bob", to: "square" },
			{ ...puts, who: "bob" },
		]),
	);
	const now = sceneAt(one!, one!.to);
	expect(highOf(now.things.get("mug"))).toBeCloseTo(0.72, 6);
});

test("a table bears one thing that is not too large for it, and nothing that stands on the floor", () => {
	const of = (props: Record<string, Asked>) =>
		faults(
			work(
				"stone-square",
				Object.fromEntries(Object.keys(props).map((id) => [id, "square"])),
				props,
			),
		);
	const top: Asked = ["table"];
	expect(of({ table: top, mug })).toEqual([]);
	expect(of({ mug, table: top })).toEqual([]);
	expect(of({ table: top, mug, phone: ["phone"] })).toEqual([
		["crowded", "one", "mug", "phone", "square"],
	]);
	for (const prop of ["table", "chair", "stool", "sofa"])
		expect(of({ table: top, other: [prop] })).toEqual([
			["crowded", "one", "table", "other", "square"],
		]);
	const small: Asked = ["table", { wide: 0.3, deep: 0.3 }];
	expect(of({ table: small, chest: ["chest"] })).toEqual([
		["overhangs", "one", "chest", "table", ...sizes("chest", small[1]!)],
	]);
	expect(of({ table: small, mug })).toEqual([]);
	// (On a high one lies nothing that is carried in both arms.)
	const bar: Asked = ["table", { high: 1.05 }];
	expect(of({ table: bar, chest: ["chest"] })).toEqual([
		["overhangs", "one", "chest", "table", ...sizes("chest", bar[1]!)],
	]);
	expect(of({ table: bar, plate: ["plate"] })).toEqual([]);
	// (The folds of a cloth do not take its room.)
	const laid: Asked = ["table", { cloth: "full" }];
	expect(of({ table: laid, basket: ["basket"] })).toEqual([]);
});
const sizes = (what: string, values: Record<string, unknown>) => {
	const [wide, , deep] = plans[what]!.room!({}).size;
	const top = plans.table!.bears!(values);
	return [
		[wide, deep],
		[top.wide, top.deep],
	].map((all) => all.map((much) => much!.toFixed(2)).join(" × "));
};

test("what somebody turns into a table over is not on it", () => {
	const cast = {
		do: "cast",
		who: "ann",
		how: "change",
		on: "bob",
		into: "desk",
	};
	const at = { ann: "square", bob: "tower", mug: "tower" };
	const of = (all: Record<string, string>) =>
		faults(work("stone-square", all, { desk: ["table"], mug }, [cast]));
	expect(of({ ann: "square", bob: "tower", mug: "meeting" })).toEqual([]);
	expect(of(at)).toEqual([["crowded", "a0e", "desk", "mug", "tower"]]);
});

test("a hammer comes down on a table as high as that is", () => {
	const [one] = played(
		work(
			"stone-square",
			{ ann: "square", table: "square", bob: "tower", maul: "tower" },
			{ table: ["table"], maul: ["hammer"] },
			[
				{ do: "pickUp", who: "bob", what: "maul" },
				{ do: "walk", who: "ann", to: "meeting" },
				{ do: "walk", who: "bob", to: "square" },
				{ do: "use", who: "bob", what: "maul", how: "swing", on: "table" },
			],
		),
	);
	const move = one!.people.get("bob")!.moves.find(({ act }) => act === "use");
	expect(move).toMatchObject({ lies: { top: 0.72 } });
	expect(move).not.toHaveProperty("lies.high");
});

test("furniture stands on the floor, and neither on a table nor in water", () => {
	const at = (name: string) =>
		faults(work("kitchen", { it: name }, { it: ["table"] }));
	expect(at("door")).toEqual([]);
	expect(at("table-middle")).toEqual([
		["standsOn", "one", "it", "table-middle"],
	]);
	// (What one puts down before one at the counter is on that too.)
	expect(at("sink")).toEqual([["standsOn", "one", "it", "sink"]]);
	expect(
		faults(work("kitchen", { it: "table-middle" }, { it: ["sofa"] })),
	).toEqual([["standsOn", "one", "it", "table-middle"]]);
});

test("a table is wiped as high as it is, and beside what lies there", () => {
	const towel = { do: "use", who: "ann", what: "towel", how: "wipe" };
	const things = { table: ["table"] as Asked, towel: ["dish-towel"] as Asked };
	const at = { ann: "meeting", table: "square", towel: "meeting" };
	const took = { do: "pickUp", who: "ann", what: "towel" };
	/** How long it takes, and how high and where they do it. */
	const wiping = (event: Event, more: Record<string, Asked> = {}) => {
		const [one] = played(
			work(
				"stone-square",
				{
					...at,
					...Object.fromEntries(Object.keys(more).map((id) => [id, "square"])),
				},
				{ ...things, ...more },
				[took, { do: "walk", who: "ann", to: "square" }, event],
			),
		);
		const move = one!.people.get("ann")!.moves.find(({ act }) => act === "use");
		if (move?.act !== "use") throw new Error("nothing is wiped");
		return { long: move.to - move.from, lies: move.lies! };
	};
	const whole = wiping({ ...towel, on: "table" });
	expect(whole.lies.high).toBeCloseTo(0.72, 6);
	// (It is the same whether the table is named or not, and one stays on it beside what lies there.)
	expect(wiping(towel)).toEqual(whole);
	const [x] = whole.lies.at;
	const beside = (wide: number) =>
		Math.abs(wiping(towel, { table: ["table", { wide }], mug }).lies.at[0] - x);
	expect(beside(1.2)).toBeCloseTo(0.3, 2);
	expect(beside(0.5)).toBeWithin(0.05, 0.16);
});

test("how much room a top has is told by its shape, whatever that is", () => {
	const { of } = table.values.top;
	for (const top of of) {
		const all = bearingOf(table({ top, wide: 1.2, deep: 0.8 }))!;
		expect(all.high).toBeCloseTo(0.72, 3);
		expect(all.wide).toBeWithin(0.5, 2.01);
		expect(all.deep).toBeWithin(0.4, 1.35);
	}
	const square = bearingOf(table({ wide: 1.2, deep: 0.8 }))!;
	// (A fifth of what lies there may stand out on either side.)
	expect(square.wide).toBeCloseTo(1.2 / 0.6, 1);
	expect(square.deep).toBeCloseTo(0.8 / 0.6, 1);
	const planks = bearingOf(
		table({ wide: 1.2, deep: 0.8, stuff: "planks", wood: "cedar" }),
	)!;
	expect(planks.deep).toBeCloseTo(square.deep, 1);
	expect(bearingOf(made.stool!.make())).toBeUndefined();
	// (No foot gets under what goes down to the ground before whoever stands there.)
	const closed = (asked: Record<string, unknown>) =>
		plans.table!.bears!(asked).closed;
	expect(closed({})).toBeUndefined();
	expect(closed({ stands: "runners" })).toBeUndefined();
	expect(closed({ stands: "box" })).toBe(true);
	expect(closed({ cloth: "full" })).toBe(true);
	expect(closed({ cloth: "short" })).toBeUndefined();
});

test("whoever writes is told that something may lie on it", () => {
	expect(digest(registered)).toContain("- table (to lay one thing on): ");
});

test("a board stands behind whoever is at its mark, in the way of nothing before them", () => {
	const things = { board: ["board"] as Asked, table: ["table"] as Asked, mug };
	const all = { ...square, board: "square" };
	const [one] = played(work("stone-square", all, things, [takes, puts]));
	const { at, spot } = registered.stages["stone-square"]!.marks.square!;
	const now = sceneAt(one!, one!.to);
	const stands = now.things.get("board") as { at: readonly number[] };
	expect(stands.at[0]).toBeCloseTo(at[0], 6);
	// (Whoever is there is between it and what is before them.)
	expect((stands.at[1]! - at[1]) * (spot[1] - at[1])).toBeLessThan(0);
	expect(highOf(stands)).toBe(0);
	expect(highOf(now.things.get("mug"))).toBeCloseTo(0.72, 6);

	// It is on the floor behind the counter too, but there is no such place without a mark, nor in water, nor for two.
	const alone = (stage: string, at: Record<string, string>) =>
		faults(work(stage, at, { a: ["board"], b: ["board"] }));
	expect(alone("kitchen", { a: "sink" })).toEqual([]);
	expect(alone("kitchen", { a: "table-middle" })).toEqual([
		["standsOn", "one", "a", "table-middle"],
	]);
	expect(alone("river-bank", { a: "shallows" })).toEqual([
		["standsOn", "one", "a", "shallows"],
	]);
	expect(alone("stone-square", { a: "square", b: "square" })).toEqual([
		["crowded", "one", "a", "b", "square"],
	]);
});

test("whoever falls or staggers back does so where there is no board", () => {
	const after = (how: string, board: string) =>
		faults(
			work("stone-square", { ann: "square", board }, { board: ["board"] }, [
				{ do: "startle", who: "ann", how },
			]),
		);
	for (const how of ["flat", "asleep"])
		expect(after(how, "square")).toEqual([["fallsOn", "a0e", "ann", "board"]]);
	expect(after("stagger", "square")).toEqual([
		["staggersInto", "a0e", "ann", "board"],
	]);
	expect(after("prone", "square")).toEqual([]);
	for (const how of ["flat", "asleep", "stagger"])
		expect(after(how, "tower")).toEqual([]);
});

test("words that are too long are told of, and cut", () => {
	const raw = work(
		"stone-square",
		{ board: "square" },
		{ board: ["board", { words: "あ".repeat(300) }] },
	);
	const { faults: all } = check(raw, registered);
	expect(all.map(({ kind, names }) => [kind, ...names])).toEqual([
		["tooLong", "board", "words", "240"],
	]);
	expect(all[0]!.fix).toEqual([
		{
			op: "change",
			id: "board",
			set: { values: { words: "あ".repeat(240) } },
		},
	]);
});
