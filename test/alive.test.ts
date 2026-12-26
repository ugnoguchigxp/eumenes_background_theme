import { expect, test } from "bun:test";
import { registered } from "../scripts/play/registered";
import { check, knocksIn, lulls, timetables, treadsOf } from "../src/play";
import { createHorse } from "../src/algorithms/horse";
import { horseAt } from "../src/algorithms/horse/motion";
import {
	alongIt,
	asksAt,
	goneAt,
	type Life,
	lifeAt,
} from "../src/play/creatures";
import { sceneAt } from "../src/play/scene";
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
		workOf(
			beat({ do: "act", what: "hans", how: "walk", to: "into-the-stable" }),
		),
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
		"noFood",
	]);
	// (Of the carrot nothing is left but what is in the hand.)
	const [before, after] = [table.from + 0.1, table.to].map(
		(t) => sceneAt(table, t).things.get("carrot")!.much ?? 0,
	);
	expect([before, after]).toEqual([0, 1]);
});

test("nobody feeds it what is no food, stands where it goes, or asks it as they lie on the ground", () => {
	const cup = workOf(beat({ do: "act", what: "hans", how: "eat", at: "ben" }));
	cup.props[1] = { id: "carrot", name: "カップ", prop: "mug" };
	expect(check(cup, registered).faults.map(({ kind }) => kind)).toEqual([
		"noFood",
	]);
	const there = workOf(
		beat({ do: "act", what: "hans", how: "walk", to: "ring" }),
	);
	Object.assign(there.scenes[0]!.begins.at, {
		hans: "stable",
		ann: "stable-door",
	});
	expect(check(there, registered).faults.map(({ kind }) => kind)).toEqual([
		"inItsWay",
	]);
	const lies = workOf(
		beat({ do: "startle", who: "ann", how: "flat" }),
		beat({ do: "act", what: "hans", how: "tap", asks: "ann" }),
	);
	expect(check(lies, registered).faults.map(({ kind }) => kind)).toEqual([
		"lies",
	]);
});

test("it goes through no wall: the way is another, or there is none", () => {
	const [court, tent] = ["apartment-court", "canvas-tent"].map(
		(it) => registered.stages[it]!,
	);
	for (const [stage, from, to] of [
		[court!, "stable", "ring"],
		[court!, "ring", "into-the-stable"],
		[court!, "ring", "gate"],
		[tent!, "far-side", "ring"],
	] as const) {
		const work = workOf(beat({ do: "act", what: "hans", how: "walk", to }));
		const [scene] = work.scenes;
		Object.assign(scene!, {
			stage: stage === court ? "apartment-court" : "canvas-tent",
		});
		Object.assign(scene!.begins.at, {
			hans: from,
			ann: "left",
			ben: "facing-the-horse",
		});
		const { path } = played(work).lives.get("hans")!.goes[0]!;
		const walls = stage.within!.walls;
		const [xs, zs] = [0, 1].map((k) => walls.map((it) => it[k]!));
		if (from !== "far-side")
			for (const { x, z } of alongIt(path)) {
				expect(x).toBeWithin(Math.min(...xs!), Math.max(...xs!));
				expect(z).toBeWithin(-10.5, Math.max(...zs!));
				// (Of the stable it goes through the door alone.)
				if (z < -7.4 && x < -2.9) expect(x).toBeWithin(-5.7, -3.7);
			}
	}
	expect(
		kindsOf({ do: "act", what: "hans", how: "walk", to: "stable" }),
	).toEqual(["noWay"]);
});

test("as it sets off and comes to stand nothing of it jumps, whichever hind leg it had at rest", () => {
	const horse = createHorse({ breed: "trotter" }, 1);
	const { goes } = played(
		workOf(
			beat({ do: "act", what: "hans", how: "walk", to: "into-the-stable" }),
		),
	).lives.get("hans")!;
	const long = goes[0]!.to - goes[0]!.from;
	for (let seed = 0; seed < 40; seed++) {
		// (It shifts its weight every seventeen seconds: at any of them it may be told to go.)
		const from = 40 + seed * 1.7;
		const life = {
			seed,
			acts: [],
			goes: [{ ...goes[0]!, from, to: from + long }],
		} as unknown as Life;
		for (const at of [from, from + long]) {
			const [a, b] = [at - 1e-4, at + 1e-4].map((t) =>
				horseAt(horse, lifeAt(life, t)),
			);
			for (const [name, turn] of Object.entries(a!.turns)) {
				const other = (b!.turns as Record<string, readonly number[]>)[name]!;
				(turn as readonly number[]).forEach((it, i) =>
					expect(Math.abs(it - other[i]!)).toBeLessThan(0.02),
				);
			}
		}
	}
});

test("what it is at goes on into the next scene that begins so, until it does something else", () => {
	const work = workOf(beat({ do: "act", what: "hans", how: "droop" }));
	const second = {
		id: "s2",
		title: "つづき",
		stage: "apartment-court",
		time: "day",
		begins: "as-left",
		beats: [
			beat({ do: "wait", long: "long" }),
			beat({ do: "act", what: "hans", how: "nod", times: 6 }),
		],
	};
	(work.scenes as unknown[]).push(second);
	const judged = check(work, registered);
	expect(judged.faults).toEqual([]);
	const tables = timetables(judged as never, registered, {
		bodies: { ann: body, ben: body },
	});
	const [last, next] = tables.map(({ lives }) => lives.get("hans")!.acts);
	expect(last).toHaveLength(1);
	expect(next!.map(({ how }) => how)).toEqual(["droop", "nod"]);
	const [droops, nods] = next!;
	expect(droops!.from).toBe(last![0]!.from);
	expect(droops!.from + droops!.lasts).toBeCloseTo(nods!.from + 0.8, 5);
	// (However often it nods, one sees each time.)
	expect(nods!.lasts / 6).toBeGreaterThan(0.5);
});

test("whoever is made into a horse is one from then on, and does what it is told", () => {
	const work = workOf(
		beat({ do: "cast", how: "change", on: "ben", into: "kuro" }),
		beat({ do: "act", what: "kuro", how: "nod" }),
	);
	(work.props as unknown[]).push({ id: "kuro", name: "クロ", prop: "horse" });
	work.scenes[0]!.begins.at.carrot = "left";
	const table = played(work);
	expect(table.lives.get("kuro")!.acts.map(({ how }) => how)).toEqual(["nod"]);
	expect(sceneAt(table, table.to).things.get("kuro")!.lives).toBeDefined();
});

test("nobody waits while it goes", () => {
	const table = played(
		workOf(
			beat({ do: "act", what: "hans", how: "walk", to: "into-the-stable" }),
		),
	);
	expect(table.to - table.from).toBeGreaterThan(6);
	expect(lulls([table], 5)).toEqual([]);
});

test("knuckles knock as often as it takes, and no more", () => {
	for (const times of [1, 6, 12])
		expect(knocksIn(0.95 + (times - 1) * 0.52 + 0.95)).toHaveLength(times);
	expect(knocksIn(1)).toEqual([]);
});
