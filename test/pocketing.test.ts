/** What people have in a pocket: what goes in, that nobody sees it there, and that it goes where they go. */
import { expect, test } from "bun:test";
import { GETS, pocketable, POCKETS } from "../src/play/pocketing";
import type { PersonDrawn } from "../src/player";
import { placing } from "../src/player/places";
import { type Given, played, real, wrong } from "./acted.fixture";
import type { Loose } from "./play.fixture";

const letter: Given = { props: { letter: "letter" }, at: { letter: "ann" } };
const kept: Given = { ...letter, are: { letter: "kept" } };
const uses = (how: string, what = "letter", who = "ann"): Loose => ({
	do: "use",
	who,
	what,
	how,
});
const wait = { do: "wait", long: "short" };

test("what is small goes into a pocket, and nothing that is large, eaten or built in", () => {
	const all = Object.entries(real.props).filter(([, { uses = [] }]) =>
		uses.includes("take-out"),
	);
	const names = all.map(([name]) => name);
	for (const name of [
		"dish-towel",
		"letter",
		"pen",
		"phone",
		"pistol",
		"spoon",
		"wrench",
	])
		expect(names).toContain(name);
	for (const [, it] of all) {
		expect(pocketable(it)).toBe(true);
		expect(it.uses).toContain("put-away");
	}
	for (const name of ["apple", "bread", "sword", "chest", "mug", "table"])
		expect(pocketable(real.props[name]!)).toBe(false);
});

test("nobody sees it until they take it out; from then on it is in their hand, until it is put away", () => {
	const { table, at, move, when } = played(
		[[wait], [uses("take-out")], [wait], [uses("put-away")], [wait]],
		kept,
	);
	const seen = (t: number) => {
		const it = at(t).things.get("letter");
		return !it || "shut" in it ? "hidden" : "by" in it ? it.by : "lies";
	};
	const [out, away] = [when("e1-0"), when("e3-0")];
	expect(move("ann", "use")).toMatchObject({ how: "take-out" });
	const gets = out.from + GETS["take-out"] * POCKETS["take-out"];
	const goes = away.from + GETS["put-away"] * POCKETS["put-away"];
	expect(seen(table.from)).toBe("hidden");
	expect(seen(gets - 0.02)).toBe("hidden");
	expect(seen(gets + 0.02)).toBe("ann");
	expect(seen(out.to + 0.1)).toBe("ann");
	expect(seen(goes - 0.02)).toBe("ann");
	expect(seen(goes + 0.02)).toBe("hidden");
	expect(seen(table.to)).toBe("hidden");
});

test("it is had out only by whoever has it there, and with nothing in their hands", () => {
	// (A letter that is with her and is not said to be there is in her hands.)
	expect(wrong([[uses("take-out")]], letter)).toEqual([
		["e0-0", "held", "ann", "letter"],
	]);
	expect(wrong([[uses("take-out", "letter", "ben")]], kept)).toEqual([
		["e0-0", "notKept", "ben", "letter"],
	]);
	const cup: Given = {
		...kept,
		props: { ...kept.props, cup: "mug" },
		at: { ...kept.at, cup: "meeting" },
	};
	const takes = { do: "pickUp", who: "ann", what: "cup" };
	expect(wrong([[takes], [uses("take-out")]], cup)).toEqual([
		["e1-0", "held", "ann", "cup"],
	]);
	// Nor does anybody pick it up, hand it on or see to it there.
	expect(wrong([[{ do: "pickUp", who: "ben", what: "letter" }]], kept)).toEqual(
		[["e0-0", "kept", "ann", "letter"]],
	);
	expect(wrong([[uses("put-away")]], kept)).toEqual([
		["e0-0", "kept", "ann", "letter"],
	]);
});

test("only what goes into a pocket, and is with somebody, begins there", () => {
	const chest: Given = {
		props: { chest: "chest" },
		at: { chest: "ann" },
		are: { chest: "kept" },
	};
	expect(wrong([[wait]], chest).map(([, kind]) => kind)).toEqual(["noPocket"]);
	const lies: Given = { ...kept, at: { letter: "meeting" } };
	expect(wrong([[wait]], lies)).not.toEqual([]);
});

test("one as large as it is asked for has to go into a pocket", () => {
	const long = (much: number): Given => ({
		props: { pen: { prop: "pen", values: { long: much } } },
		at: { pen: "ann" },
	});
	const away = [uses("put-away", "pen")];
	expect(wrong([away], long(0.2))).toEqual([]);
	expect(wrong([away], long(0.6))).toEqual([["e0-0", "noPocket", "pen"]]);
	expect(
		wrong([[wait]], { ...long(0.6), are: { pen: "kept" } }).map(
			([, kind]) => kind,
		),
	).toEqual(["noPocket"]);
});

test("whoever looks at it as it is put away looks at the breast of whoever has it, and in the next scene as well", () => {
	const look = { do: "look", who: "ben", at: "letter" };
	const { tables, at } = played([[look], [uses("put-away")], [wait]], {
		...letter,
		next: { begins: "as-left", beats: [[wait]] },
	});
	const drawn = { eyes: 1.5 } as PersonDrawn;
	const places = placing(
		real.stages["stone-square"]!,
		{ groundAt: () => 0, waterAt: () => 0 },
		new Map([
			["ann", drawn],
			["ben", drawn],
		]),
		new Map(),
	);
	for (const table of tables) {
		const scene = at(table.to, table);
		expect(scene.people.get("ben")!.looks!.at).toBe("letter");
		expect(scene.things.get("letter")).toEqual({ shut: true, kept: "ann" });
		const { x, y, z } = places(scene, table.to).around.seen("letter");
		const [a, b] = scene.people.get("ann")!.at;
		expect(Math.hypot(x - a, z - b)).toBeLessThan(0.5);
		expect(y).toBeGreaterThan(0.6);
	}
});

test("it goes with them into the next scene, whether that goes on or begins elsewhere", () => {
	for (const begins of [
		"as-left" as const,
		{ at: { ann: "square", ben: "meeting" } },
	]) {
		const { judged } = played([[uses("take-out")], [uses("put-away")]], {
			...kept,
			next: { begins, beats: [[wait], [uses("take-out")]] },
		});
		expect(judged.scenes[1]!.opening!.keeps.get("letter")).toBe("ann");
		expect(judged.scenes[1]!.end!.holds.get("ann")).toBe("letter");
	}
	// Said to lie somewhere, it lies there.
	expect(
		wrong([[wait]], {
			...kept,
			next: {
				begins: {
					at: { ann: "meeting", ben: "meeting-beside", letter: "square" },
				},
				beats: [[uses("take-out")]],
			},
		}),
	).toEqual([["f0-0", "notKept", "ann", "letter"]]);
});
