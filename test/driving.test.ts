/** Whoever drives: who can, how long they do, and what the wheel and the road do meanwhile. */
import { expect, test } from "bun:test";
import { roadAt } from "../src/play/driving";
import { type Given, played, wrong } from "./acted.fixture";
import type { Loose } from "./play.fixture";

const seat = (wheel: string): Given => ({
	props: { seat: { prop: "drivingseat", values: { wheel } }, stool: "stool" },
	at: { seat: "meeting", ben: "square", stool: "square" },
});
const sits = { do: "sit", who: "ann", on: "seat" };
const drives: Loose = { do: "use", who: "ann", what: "seat", how: "drive" };
const wait = { do: "wait", long: "long" };

test("only whoever sits at a wheel drives", () => {
	expect(wrong([[sits], [drives]], seat("car"))).toEqual([]);
	expect(wrong([[drives]], seat("car"))).toEqual([
		["e0-0", "notAtWheel", "ann", "seat"],
	]);
	expect(
		wrong([[sits], [drives]], seat("none")).map(([, kind]) => kind),
	).toEqual(["notAtWheel"]);
	expect(
		wrong([[sits], [{ ...drives, on: "ben" }]], seat("bus")).map(
			([, kind]) => kind,
		),
	).toEqual(["onWhat"]);
});

test("they drive until they get up, whatever they say or do there", () => {
	const { person, when, table, at } = played(
		[
			[sits],
			[drives],
			[{ do: "gesture", who: "ann", how: "wave" }],
			[{ do: "say", who: "ann", text: "もうすぐ着きますよ。" }],
			[wait],
			[{ do: "stand", who: "ann" }],
		],
		seat("car"),
	);
	const [drove, stood] = [when("e1-0"), when("e5-0")];
	const road = (t: number) => person("ann", t).sits?.wheel?.road;
	expect(road(drove.from - 0.1)).toBeUndefined();
	for (let t = drove.from + 2; t < stood.from - 2; t += 0.25)
		expect(road(t)!.goes).toBe(1);
	expect(road(stood.from)?.goes ?? 0).toBeLessThan(0.05);
	expect(person("ann", table.to).sits).toBeUndefined();
	// (The seat stays where it is.)
	const lies = (t: number) => at(t).things.get("seat");
	expect(lies(drove.from + 3)).toMatchObject({
		at: (lies(table.from) as { at: unknown }).at as never,
	});
	// Whoever has a wheel before them sits as one does there.
	expect(table.people.get("ann")!.manners?.rests ?? []).toEqual([]);
});

test("a road has bends to both sides, starts and ends at rest, and never jerks the wheel", () => {
	const at = (t: number) => roadAt(t, 60 - t);
	expect(at(0)).toMatchObject({ goes: 0 });
	expect(at(60).goes).toBe(0);
	const turned = Array.from({ length: 60 * 24 }, (_, i) => at(i / 24).wheel);
	expect(Math.max(...turned)).toBeGreaterThan(0.25);
	expect(Math.min(...turned)).toBeLessThan(-0.25);
	expect(Math.max(...turned.map(Math.abs))).toBeLessThan(0.9);
	for (const [i, it] of turned.entries())
		expect(Math.abs(it - (turned[i - 1] ?? it))).toBeLessThan(0.08);
	expect(roadAt(12.3)).toEqual(roadAt(12.3));
});

test("nobody slides off through a wheel", () => {
	const slides = { do: "startle", who: "ann", how: "down" };
	expect(wrong([[sits], [slides]], seat("car"))).toEqual([
		["e1-0", "sits", "ann", "seat"],
	]);
	expect(wrong([[sits], [slides]], seat("none"))).toEqual([]);
	expect(wrong([[sits], [{ ...slides, how: "back" }]], seat("car"))).toEqual(
		[],
	);
});
