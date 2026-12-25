/** What a scene has made up (`seen: "by-rule"`): what is seen from near, whom those look at who listen, and when they nod. */
import { expect, test } from "bun:test";
import {
	check,
	sceneAt,
	timetables,
	type Judgement,
	type Registered,
	type Timetable,
} from "../src/play";
import tale from "../scripts/play/momotaro.json" with { type: "json" };
import bank from "../scripts/play/momotaro-river.json" with { type: "json" };
import { registered as everything } from "../scripts/play/registered";
import { bodies, houseWork, registered } from "./house.fixture";
import { beat, body, peachWork, type Loose } from "./play.fixture";

/** The same work with all that it leaves open made up, and no shot but what is made up. */
const ruled = (raw: unknown): Loose => {
	const work = structuredClone(raw) as Loose & {
		scenes: { beats: { events: Loose[] }[] }[];
	};
	return {
		...work,
		scenes: work.scenes.map(({ beats, ...scene }) => ({
			...scene,
			seen: "by-rule",
			beats: beats
				.map((it) => ({
					...it,
					events: it.events.filter((event) => event.do !== "shot"),
				}))
				.filter((it) => it.events.length),
		})),
	};
};
const played = (raw: unknown, names: Registered = registered) => {
	const judged = check(raw, names) as Judgement;
	if (judged.faults.length) throw new Error(judged.faults[0]!.why);
	const cast = judged.work.cast.map(({ id }) => [id, body]);
	return timetables(judged, names, {
		bodies: { ...bodies, ...Object.fromEntries(cast) },
	});
};
const she = "grandmother";
const he = "grandfather";
/** Two at a table who say so much to each other, each in a beat of its own. */
const talk = (...all: [string, string][]) => {
	const work = houseWork();
	work.scenes[0]!.beats = all.map(([who, text], i) =>
		beat(`b${i}`, { id: `e${i}`, do: "say", who, text }),
	);
	return ruled(work);
};
const works: [string, Timetable[]][] = [
	["the peach on the river", played(ruled(peachWork()))],
	["the baby in the house", played(ruled(houseWork()))],
	["the tale", played(ruled(tale), everything)],
	["the tale's river", played(ruled(bank), everything)],
	[
		"two who talk",
		played(
			talk(
				[she, "おじいさん、今日はいい天気ですね。"],
				[he, "そうだな。"],
				[she, "川へ洗濯に行ってきます。"],
				[he, "気をつけてな。わしは山へ芝刈りに行ってこよう。".repeat(4)],
				[she, "はい。"],
			),
		),
	],
];

test.each(works)(
	"no picture is seen for a moment only, nor for too long, and whoever speaks is in it: %s",
	(_, tables) => {
		for (const table of tables) {
			const { shots, words, people, from: begins, to: ends } = table;
			const cuts = shots.map(({ from }) => from);
			expect(cuts[0]).toBe(begins);
			for (const [i, from] of cuts.entries()) {
				const long = (cuts[i + 1] ?? ends) - from;
				if (i < cuts.length - 1) expect(long).toBeGreaterThan(i ? 1.59 : 2.99);
				if (shots[i]!.of) expect(long).toBeLessThan(15);
			}
			for (const { moves } of people.values())
				for (const move of moves)
					for (const has of "has" in move ? [move.has].flat() : [])
						for (const cut of cuts)
							expect(Math.abs(cut - has)).toBeGreaterThan(0.39);
			for (const { who, from, to } of words) {
				const { of } = sceneAt(table, Math.min(to, from + 3) - 0.01);
				if (who && of && to - from > 1)
					expect(of.heads.map((it) => it.who)).toContain(who);
			}
		}
	},
);

test("a shot that is written goes before what is made up, for as long as its beat", () => {
	const work = ruled(peachWork()) as ReturnType<typeof peachWork>;
	const [scene] = work.scenes;
	scene!.beats[1]!.events.push({ id: "e8", do: "shot", shot: "above" });
	const [table] = played(work);
	const walks = table!.events.find(({ id }) => id === "e8")!;
	const { to } = table!.events.find(({ id }) => id === "e4")!;
	for (let t = walks.from; t < to; t += 0.2)
		expect(sceneAt(table!, t)).toMatchObject({ shot: "above" });
	expect(sceneAt(table!, walks.from).of).toBeUndefined();
	expect(sceneAt(table!, table!.to).of).toBeDefined();
});

test("a shot that is written is over with its beat, though nothing is to be seen but the stage", () => {
	const work = talk([she, "庭がきれいですね。"]) as ReturnType<
		typeof houseWork
	>;
	const text = "そのころ、村では、だれもが同じ話をしていました。";
	work.scenes[0]!.beats.push(
		beat(
			"t1",
			{ id: "n1", do: "narrate", text },
			{ id: "s", do: "shot", shot: "above" },
		),
		beat("t2", { id: "n2", do: "narrate", text }),
	);
	const [table] = played(work);
	const { from, to } = table!.events.find(({ id }) => id === "n2")!;
	expect(sceneAt(table!, from - 0.01).shot).toBe("above");
	expect(sceneAt(table!, from + 0.01).shot).toBe("wide");
	expect(sceneAt(table!, to).shot).toBe("wide");
});

test("no picture changes while things change hands, one just after the other", () => {
	const work = houseWork();
	work.props = ["one", "two"].map((id) => ({
		id,
		name: id,
		prop: "giant-peach",
	}));
	const [scene] = work.scenes;
	scene!.begins = {
		at: { [she]: "table", [he]: "door", one: "table", two: "door" },
	};
	scene!.beats = [
		beat(
			"b",
			{ id: "e1", do: "pickUp", who: she, what: "one" },
			{ id: "e2", do: "pickUp", who: he, what: "two" },
		),
	];
	// (The picture would change after three seconds, and then again just before she has it, who is first in the table.)
	const has = (second: number) => ({ ...body, lifting: second / body.grasp });
	const [table] = timetables(
		check(ruled(work), registered) as Judgement,
		registered,
		{ bodies: { [she]: has(3.5), [he]: has(3.2) } },
	);
	const cuts = table!.shots.slice(1).map(({ from }) => from);
	expect(cuts.length).toBeGreaterThan(0);
	for (const cut of cuts)
		for (const has of [3.2, 3.5])
			expect(Math.abs(cut - has)).toBeGreaterThan(0.39);
});

test("two who are close and talk to each other are seen together, and whoever goes on for long alone", () => {
	const [table] = works.at(-1)![1];
	const heads = (beat: string) => {
		const { to } = table!.events.find((it) => it.beat === beat)!;
		return new Set(sceneAt(table!, to - 0.1).of?.heads.map(({ who }) => who));
	};
	expect(heads("b2")).toEqual(new Set([she, he]));
	expect(heads("b3")).toEqual(new Set([he]));
});

test("what somebody looks at is seen with them if it lies near, and nothing that lies far off", () => {
	const lowWith = (one: string) => {
		const work = houseWork();
		work.props = [{ id: "one", name: "one", prop: "giant-peach" }];
		work.scenes[0]!.begins = { at: { [she]: "table", [he]: "door", one } };
		work.scenes[0]!.beats = ["a", "b"].map((id) =>
			beat(
				id,
				{ id: `${id}-look`, do: "look", who: he, at: "one" },
				{ id: `${id}-say`, do: "say", who: he, text: "これは、大きいなあ。" },
			),
		);
		const [table] = played(ruled(work));
		const { to } = table!.events.find(({ id }) => id === "b-say")!;
		return sceneAt(table!, to - 0.1).of?.low;
	};
	const { spot: at, high } = registered.stages["house"]!.marks["table"]!;
	// Three metres from the door, and six.
	expect(lowWith("table")).toEqual([{ at, high: high! }]);
	expect(lowWith("tub")).toEqual([]);
});

test("whoever walks to a thing is seen with it", () => {
	const work = houseWork();
	work.props = [{ id: "one", name: "one", prop: "giant-peach" }];
	work.scenes[0]!.begins = {
		at: { [she]: "beside", [he]: "door", one: "table" },
	};
	work.scenes[0]!.beats = [
		beat("a", { id: "say", do: "say", who: he, text: "どれどれ。" }),
		beat("b", { id: "walk", do: "walk", who: he, to: "table" }),
	];
	const [table] = played(ruled(work));
	const { to } = table!.events.find(({ id }) => id === "walk")!;
	const { spot } = registered.stages["house"]!.marks["table"]!;
	const low = sceneAt(table!, to - 0.1).of?.low.map(({ at }) => at);
	expect(low).toContainEqual(spot);
});

test("whoever walks is seen down to their feet, and with what they leave behind where nothing is ahead", () => {
	const work = houseWork();
	work.props = [{ id: "one", name: "one", prop: "giant-peach" }];
	work.scenes[0]!.begins = {
		at: { [she]: "tub", [he]: "table", one: "table" },
	};
	work.scenes[0]!.beats = [
		beat("a", { id: "say", do: "say", who: he, text: "どれどれ。" }),
		beat("b", { id: "walk", do: "walk", who: he, to: "door" }),
	];
	const [table] = played(ruled(work));
	const { to } = table!.events.find(({ id }) => id === "walk")!;
	const { low, heads } = sceneAt(table!, to - 0.1).of!;
	const { table: from, door } = registered.stages["house"]!.marks;
	expect(low.map(({ at }) => at)).toContainEqual(from!.spot);
	for (const { at } of [from!, door!]) {
		expect(heads).toContainEqual({ who: he, at });
		expect(low).toContainEqual({ at, high: 0 });
	}
});

test("what is looked at stays in the picture when that is seen from further off after long", () => {
	const work = houseWork();
	work.props = [{ id: "one", name: "one", prop: "giant-peach" }];
	work.scenes[0]!.begins = { at: { [she]: "tub", [he]: "door", one: "table" } };
	const text = "これは、大きいなあ。こんなのは初めてだ。";
	work.scenes[0]!.beats = [0, 1, 2, 3, 4, 5, 6, 7].map((i) =>
		beat(
			`b${i}`,
			{ id: `look${i}`, do: "look", who: he, at: "one" },
			{ id: `say${i}`, do: "say", who: he, text },
		),
	);
	const [table] = played(ruled(work));
	const { spot } = registered.stages["house"]!.marks["table"]!;
	const says = table!.events.filter(({ id }) => id.startsWith("say"));
	const lows = says.slice(1).map(({ to }) => sceneAt(table!, to - 0.1).of!.low);
	for (const low of lows) expect(low.map(({ at }) => at)).toContainEqual(spot);
	// And it is seen from further off for a while: with where he stands.
	expect(lows.some((low) => low.length === 2)).toBe(true);
});

test("whoever comes back to where they took a thing is seen with what has been put there since", () => {
	const work = houseWork();
	work.props = [
		{ id: "one", name: "one", prop: "baby" },
		{ id: "two", name: "two", prop: "giant-peach" },
	];
	work.scenes[0]!.begins = {
		at: { [she]: "tub", [he]: "table", one: "table", two: "tub" },
	};
	work.scenes[0]!.beats = [
		beat("a", { id: "take", do: "pickUp", who: he, what: "one" }),
		beat("b", { id: "go", do: "walk", who: he, to: "door" }),
		beat("c", { id: "lift", do: "pickUp", who: she, what: "two" }),
		beat("d", { id: "bring", do: "walk", who: she, to: "table" }),
		beat("e", { id: "put", do: "putDown", who: she, what: "two" }),
		beat("f", { id: "leave", do: "walk", who: she, to: "tub" }),
		beat("g", { id: "back", do: "walk", who: he, to: "table" }),
	];
	const [table] = played(ruled(work));
	const { to } = table!.events.find(({ id }) => id === "back")!;
	const { spot } = registered.stages["house"]!.marks["table"]!;
	const low = sceneAt(table!, to - 0.1).of?.low.map(({ at }) => at);
	expect(low).toContainEqual(spot);
});

test("a face that changes is seen if nothing else is done, for as long as is told of it", () => {
	const work = talk(
		[she, "庭がきれいですね。"],
		[she, "むかし、叱られましたね。"],
	) as ReturnType<typeof houseWork>;
	work.scenes[0]!.beats.push(
		beat(
			"laughs",
			{ id: "f", do: "feel", who: he, mood: "laughing" },
			{
				id: "n",
				do: "narrate",
				text: "おじいさんは、こらえきれずに笑いました。",
			},
		),
	);
	const [table] = played(work);
	expect(sceneAt(table!, table!.to).of?.heads.map(({ who }) => who)).toEqual([
		he,
	]);
});

test("whoever listens turns to whoever speaks a little later, unless they are told to look elsewhere", () => {
	const [table] = works.at(-1)![1];
	const [first, second] = table!.words;
	const looks = (who: string, t: number) =>
		sceneAt(table!, t).people.get(who)!.looks?.at;
	expect(looks(he, first!.from + 0.29)).toBeUndefined();
	expect(looks(he, first!.from + 0.81)).toBe(she);
	expect(looks(she, second!.from + 0.81)).toBe(he);

	const work = talk(
		[she, "ほら、桃を見てくださいな。"],
		[she, "おいしそうですね。"],
	) as never;
	const { beats } = (work as ReturnType<typeof houseWork>).scenes[0]!;
	beats[0]!.events.push({ id: "l", do: "look", who: he, at: "peach" });
	const [told] = played(work);
	const seen = (beat: number) =>
		sceneAt(told!, told!.words[beat]!.to - 0.01).people.get(he)!.looks?.at;
	expect([seen(0), seen(1)]).toEqual(["peach", she]);
});

test("a picture says who else is there, and where, for their heads not to be cut off", () => {
	const said: [string, string][] = [
		[she, "きょうは、よい天気だねえ。むかしのことを思い出すよ。".repeat(3)],
	];
	const [table] = played(talk(...said));
	const { of } = table!.shots.find((it) => it.of)!;
	expect(of!.heads.map(({ who }) => who)).toEqual([she]);
	const { at } = sceneAt(table!, table!.from).people.get(he)!;
	expect(of!.by).toEqual([{ who: he, at }]);
});

test("only whoever listens nods, never while they are busy, and each work in its own way", () => {
	const text = "むかし、山へ行った。すると、鬼がいた。それで、逃げてきた。";
	const long = talk([she, text], [he, text], [she, text], [he, text]);
	const nods = (raw: Loose) =>
		played(raw).flatMap(({ people }) =>
			[...people].flatMap(([who, track]) =>
				(track.nods ?? []).map((it) => ({ who, ...it })),
			),
		);
	const all = nods(long);
	expect(all.length).toBeGreaterThan(3);
	expect(nods(long)).toEqual(all);
	expect(nods({ ...long, seed: 4 })).not.toEqual(all);
	const [table] = played(long);
	for (const { who, from, to } of all) {
		const said = table!.words.findLast((it) => it.from < from)!;
		expect(said.who).not.toBe(who);
		expect(table!.people.get(who)!.moves.some((it) => it.to > from)).toBe(
			false,
		);
		const { beat } = table!.events.findLast((it) => it.from <= from)!;
		const over = table!.events.filter((it) => it.beat === beat);
		expect(to).toBeLessThan(Math.max(...over.map((it) => it.to)) + 0.01);
		expect(sceneAt(table!, (from + to) / 2).people.get(who)!.nods).toBeCloseTo(
			0.5,
		);
	}
	for (const who of [she, he]) {
		const own = all.filter((it) => it.who === who).map(({ from }) => from);
		for (const [i, from] of own.entries())
			if (i) expect(from - own[i - 1]!).toBeGreaterThan(3.49);
	}
});

test("a scene that does not ask for it has nothing made up", () => {
	for (const table of [
		...played(houseWork()),
		...played(tale, everything),
		...played(bank, everything),
	]) {
		for (const { of } of table.shots) expect(of).toBeUndefined();
		for (const { nods } of table.people.values()) expect(nods).toBeUndefined();
	}
});
