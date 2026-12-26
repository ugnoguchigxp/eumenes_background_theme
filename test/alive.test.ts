import { expect, test } from "bun:test";
import { registered } from "../scripts/play/registered";
import { check, knocksIn, lulls, timetables, treadsOf } from "../src/play";
import { asksAt, goneAt } from "../src/play/creatures";
import { body } from "./play.fixture";

type Raw = Readonly<Record<string, unknown>>;
let count = 0;
const beat = (...events: Raw[]) => ({
	id: `b${++count}`,
	events: events.map((it) => ({ id: `e${++count}`, ...it })),
});
/** Ann at the shoulder of a horse in a court, and Ben, who has a carrot, before it. */
const workOf = (...beats: ReturnType<typeof beat>[]) => ({
	format: 2,
	title: "馬",
	seed: 3,
	cast: [
		{ id: "ann", name: "アン", person: { seed: 1, sex: 1, age: 30 } },
		{ id: "ben", name: "ベン", person: { seed: 2, sex: -1, age: 30 } },
	],
	props: [
		{ id: "hans", name: "ハンス", prop: "horse", values: { breed: "trotter" } },
		{ id: "carrot", name: "にんじん", prop: "carrot" },
	],
	scenes: [
		{
			id: "s1",
			title: "中庭",
			stage: "apartment-court",
			time: "day",
			begins: {
				at: {
					ann: "by-the-horse",
					ben: "facing-the-horse",
					hans: "ring",
					carrot: "ben",
				},
			},
			beats,
		},
	],
});
const played = (work: ReturnType<typeof workOf>) => {
	const judged = check(work, registered);
	expect(judged.faults).toEqual([]);
	return timetables(judged as never, registered, {
		bodies: { ann: body, ben: body },
	})[0]!;
};
const kindsOf = (...events: Raw[]) =>
	check(workOf(beat(...events)), registered).faults.map(({ kind }) => kind);

test("it strikes as often as it is asked, once whoever asks has bent, and their head goes up at the last stroke", () => {
	const table = played(
		workOf(
			beat({
				do: "act",
				what: "hans",
				how: "tap",
				times: 7,
				asks: "ann",
				sign: "plain",
			}),
		),
	);
	const { acts } = table.lives.get("hans")!;
	const strikes = acts.flatMap(({ strikes = [] }) => strikes);
	expect(strikes).toHaveLength(7);
	const { asks = [] } = table.people.get("ann")!;
	expect(asks).toHaveLength(1);
	const [first, last] = [strikes[0]!, strikes.at(-1)!];
	expect(asksAt(asks, first)!.bent).toBeGreaterThan(0.95);
	expect(asksAt(asks, last - 0.1)!.up).toBe(0);
	expect(asksAt(asks, last + 0.2)!.up).toBeGreaterThan(0.95);
	expect(asksAt(asks, asks[0]!.to + 0.1)).toBeUndefined();
	// (Its strokes are heard as they fall, and are an answer: nobody waits meanwhile.)
	expect(treadsOf(table.lives.get("hans")!)).toEqual(strikes);
	expect(lulls([table], 5)).toEqual([]);
});

test("whoever stays bent has it strike on, and gives it nothing", () => {
	const { people, lives } = played(
		workOf(
			beat({
				do: "act",
				what: "hans",
				how: "tap",
				times: 9,
				asks: "ann",
				sign: "stoop",
			}),
		),
	);
	const last = lives.get("hans")!.acts[0]!.strikes!.at(-1)!;
	const now = asksAt(people.get("ann")!.asks!, last)!;
	expect(now.up).toBe(0);
	expect(now.bent).toBeGreaterThan(0.95);
});

test("it goes where it is told, comes to stand as one stands there, and treads all the way", () => {
	const table = played(
		workOf(beat({ do: "act", what: "hans", how: "walk", to: "stable" })),
	);
	const life = table.lives.get("hans")!;
	const [gone] = life.goes;
	const [begin, end] = [goneAt(gone!, gone!.from), goneAt(gone!, gone!.to)];
	expect(
		Math.hypot(end.at[0] - begin.at[0], end.at[1] - begin.at[1]),
	).toBeGreaterThan(3);
	const treads = treadsOf(life);
	expect(treads.length).toBeGreaterThan(8);
	expect(treads.every((at) => at >= gone!.from && at <= gone!.to + 0.01)).toBe(
		true,
	);
	expect(treads.toSorted((a, b) => a - b)).toEqual(treads);
});

test("what is given to it is eaten, and what it cannot do is said", () => {
	const table = played(
		workOf(beat({ do: "act", what: "hans", how: "eat", at: "ben" })),
	);
	expect(table.lives.get("hans")!.acts[0]!.of).toBe("carrot");
	expect(kindsOf({ do: "act", what: "carrot", how: "nod" })).toEqual([
		"notAlive",
	]);
	expect(kindsOf({ do: "act", what: "hans", how: "walk" })).toEqual([
		"actSays",
	]);
	expect(kindsOf({ do: "act", what: "hans", how: "nip" })).toEqual(["actSays"]);
	expect(kindsOf({ do: "act", what: "hans", how: "nod", asks: "ann" })).toEqual(
		["actSays"],
	);
	expect(kindsOf({ do: "act", what: "hans", how: "eat", at: "ann" })).toEqual([
		"notHeld",
	]);
});

test("knuckles knock as often as it takes, and no more", () => {
	for (const times of [1, 6, 12])
		expect(knocksIn(0.95 + (times - 1) * 0.52 + 0.95)).toHaveLength(times);
	expect(knocksIn(1)).toEqual([]);
});
