/** What two people do together, what is in another thing, and faces: in numbers alone. */
import { expect, test } from "bun:test";
import {
	check,
	edited,
	partsOf,
	playedAt,
	recorded,
	sceneAt,
	timetables,
	type Judgement,
	type Work,
} from "../src/play";
import tale from "../scripts/play/momotaro.json" with { type: "json" };
import { registered as everything } from "../scripts/play/registered";
import { bodies, houseWork, registered } from "./house.fixture";
import { beat, type Loose } from "./play.fixture";

const judged = (raw: unknown): Judgement => {
	const all = check(raw, registered);
	if (!all.work) throw new Error(all.faults[0]!.why);
	return all;
};
const tablesOf = (raw: unknown) =>
	timetables(judged(raw), registered, { bodies });
/** The work with a scene that goes on from its first. */
const goesOn = (...beats: ReturnType<typeof beat>[]) => {
	const work = houseWork();
	work.scenes.push({
		id: "after",
		title: "",
		stage: "house",
		time: "night",
		begins: "as-left",
		beats,
	});
	return work;
};
const [table] = tablesOf(houseWork());
const when = (id: string) => table!.events.find((event) => event.id === id)!;

test("what is in a thing is not to be seen before that is opened, and lies in it then", () => {
	expect(judged(houseWork()).faults).toEqual([]);
	const { from, to } = when("e2");
	expect(to - from).toBeCloseTo(bodies.grandmother.lifting, 9);
	const seen = (t: number) => {
		const { things } = sceneAt(table!, t);
		return [things.get("peach")!, things.get("baby")!] as const;
	};
	const [shut, nobody] = seen(from);
	expect([shut.open, nobody]).toEqual([undefined, { shut: true }]);
	const has = from + bodies.grandmother.grasp * (to - from);
	expect(seen(has - 0.01)[1].shut).toBe(true);
	const [begun, baby] = seen(has + 0.01);
	expect(begun.open).toBeGreaterThan(0);
	expect(baby).toEqual({
		at: [0, -0.6],
		yaw: Math.PI,
		afloat: false,
		high: 0.7,
		in: "peach",
	});
	// It opens without a jump, and stays open.
	let last = 0;
	for (let t = from; t < table!.to; t += 0.02) {
		const [{ open = 0 }] = seen(t);
		expect(open).toBeGreaterThanOrEqual(last);
		expect(open - last).toBeLessThan(0.05);
		last = open;
	}
	expect(last).toBe(1);
	// Whoever opens it knows how far it has.
	const { lift } = sceneAt(table!, has + 0.3).people.get("grandmother")!;
	expect([lift!.act, lift!.open]).toEqual(["open", seen(has + 0.3)[0].open]);
});

test("two turn to each other to hand a thing over, and back; somebody has it all the while", () => {
	const { from, to } = when("e7");
	const at = (t: number) => {
		const { people, things } = sceneAt(table!, t);
		return {
			she: people.get("grandmother")!,
			he: people.get("grandfather")!,
			baby: things.get("baby")!,
		};
	};
	const slow = bodies.grandfather;
	// A quarter of a turn there and back, as fast as the slower of them can, and the longer time to hand it over.
	expect(to - from).toBeCloseTo(slow.handing + Math.PI / slow.turning, 9);
	const has = (from + to) / 2;
	const before = at(has - 0.01);
	const after = at(has + 0.01);
	expect([before.baby.by, after.baby.by]).toEqual([
		"grandmother",
		"grandfather",
	]);
	expect([before.she.holds, before.he.holds]).toEqual(["baby", undefined]);
	expect([after.she.holds, after.he.holds]).toEqual([undefined, "baby"]);
	expect(before.she.hands).toMatchObject({
		act: "give",
		what: "baby",
		with: "grandfather",
		grasp: expect.closeTo(0.5, 9),
	});
	expect(before.he.hands!.act).toBe("take");
	expect(before.he.hands!.how).toBe(before.she.hands!.how);
	// They face each other: what is round the right way for her is not for him.
	expect(Math.sin(before.she.yaw)).toBeCloseTo(-1, 9);
	expect(Math.sin(before.he.yaw)).toBeCloseTo(1, 9);
	expect([before.she.turned, after.he.turned]).toEqual([undefined, true]);
	expect([before.she.hands!.turned, before.he.hands!.turned]).toEqual([
		undefined,
		true,
	]);
	for (const [one, yaw] of [
		["grandmother", at(from).she.yaw],
		["grandfather", at(from).he.yaw],
	] as const) {
		const { at: place, yaw: now } = sceneAt(table!, to).people.get(one)!;
		expect(Math.cos(now - yaw)).toBeCloseTo(1, 9);
		expect(place).toEqual(at(from)[one === "grandmother" ? "she" : "he"].at);
	}
});

test("what was handed over is laid down as it is held, and is right again when it is handed back", () => {
	const work = goesOn(
		beat("b7", {
			id: "e9",
			do: "putDown",
			who: "grandfather",
			what: "baby",
		}),
		beat("b8", { id: "e10", do: "pickUp", who: "grandfather", what: "baby" }),
		beat("b9", {
			id: "e11",
			do: "give",
			who: "grandfather",
			what: "baby",
			to: "grandmother",
		}),
	);
	expect(judged(work).faults).toEqual([]);
	const tables = tablesOf(work);
	const second = tables[1]!;
	// The scene begins as the one before ends, faces and all.
	const [a, b] = [
		sceneAt(tables[0]!, tables[0]!.to),
		sceneAt(second, second.from),
	];
	expect(b.things).toEqual(a.things);
	for (const [id, { at, holds, turned, feels }] of a.people) {
		const now = b.people.get(id)!;
		expect([now.at, now.holds, now.turned]).toEqual([at, holds, turned]);
		expect(now.feels?.mood).toBe(feels?.mood as never);
	}
	const down = second.events[0]!;
	expect(sceneAt(second, down.to).things.get("baby")).toEqual({
		at: [-0.9, -0.6],
		yaw: 2 * Math.PI,
		afloat: false,
		turned: true,
	});
	const end = sceneAt(second, second.to);
	expect(end.people.get("grandmother")).toMatchObject({ holds: "baby" });
	expect(end.people.get("grandmother")!.turned).toBeUndefined();
	// What lies the wrong way round still does in a scene after that, and not where a scene puts it anew.
	const later = goesOn(work.scenes[1]!.beats[0]!);
	const next = { title: "", stage: "house", time: "day", beats: [] };
	const lies = (begins: unknown) => {
		const [, , last] = tablesOf({
			...later,
			scenes: [...later.scenes, { ...next, id: "last", begins }],
		});
		return sceneAt(last!, last!.from).things.get("baby");
	};
	expect(lies("as-left")).toMatchObject({ turned: true });
	expect(lies({ at: { baby: "beside" } })).toEqual({
		at: [-0.9, -0.6],
		yaw: Math.PI,
		afloat: false,
	});
});

test("what was taken out may be laid back, and stays there while the scene goes on", () => {
	const work = houseWork();
	const [scene] = work.scenes;
	scene!.beats.splice(
		4,
		2,
		beat("b5", { id: "e7", do: "putDown", who: "grandmother", what: "baby" }),
	);
	expect(judged(work).faults).toEqual([]);
	const [table] = tablesOf(work);
	expect(sceneAt(table!, table!.to).things.get("baby")).toMatchObject({
		in: "peach",
	});
});

test("whoever carries a thing to another place has what is in it with them", () => {
	const work = houseWork();
	const [scene] = work.scenes;
	scene!.beats = [
		beat("b1", { id: "e1", do: "pickUp", who: "grandmother", what: "peach" }),
		beat("b2", {
			id: "e2",
			do: "give",
			who: "grandmother",
			what: "peach",
			to: "grandfather",
		}),
	];
	const next = (begins: unknown, ...beats: ReturnType<typeof beat>[]) => ({
		...work,
		scenes: [
			scene!,
			{ id: "s2", title: "", stage: "house", time: "day", begins, beats },
		],
	});
	const he = "grandfather";
	const opens = [
		beat("b3", { id: "e3", do: "putDown", who: he, what: "peach" }),
		beat("b4", { id: "e4", do: "open", who: he, what: "peach" }),
		beat("b5", { id: "e5", do: "pickUp", who: he, what: "baby" }),
	];
	// It comes along if nothing is said of it, or if it is said to be in there still; both are the wrong way round.
	for (const at of [
		{ grandfather: "table" },
		{ grandfather: "table", baby: "peach" },
	]) {
		const all = judged(next({ at }, ...opens));
		expect(all.faults).toEqual([]);
		const [, table] = tablesOf(next({ at }, ...opens));
		expect(sceneAt(table!, table!.to).people.get(he)).toMatchObject({
			holds: "baby",
			turned: true,
		});
	}
	// Said to be elsewhere, it is.
	const apart = judged(next({ at: { grandfather: "table", baby: "beside" } }));
	expect(apart.faults).toEqual([]);
	expect(apart.scenes[1]!.opening!.within.size).toBe(0);
});

test("a face changes and stays so, until it is said to be calm again", () => {
	const { from, to } = when("e4");
	expect(to - from).toBeCloseTo(0.6, 9);
	const feels = (t: number) =>
		sceneAt(table!, t).people.get("grandfather")!.feels;
	expect(feels(from - 0.01)).toBeUndefined();
	expect(feels(from + 0.3)).toEqual({
		mood: "surprised",
		how: expect.closeTo(0.5, 9),
		before: "calm",
		since: expect.closeTo(0.3, 9),
		was: 0,
	});
	expect(feels(table!.to)).toMatchObject({
		mood: "surprised",
		how: 1,
		before: "calm",
		since: expect.closeTo(table!.to - from, 9),
	});
	const work = goesOn(
		beat("b7", {
			id: "e9",
			do: "feel",
			who: "grandfather",
			mood: "calm",
		}),
	);
	const [, second] = tablesOf(work);
	const later = (t: number) =>
		sceneAt(second!, second!.from + t).people.get("grandfather")!.feels;
	expect(later(0.3)).toMatchObject({ mood: "calm", before: "surprised" });
	expect(later(0.6)).toBeUndefined();
});

/** The first scene with other beats, or begun otherwise. */
const instead = (events: Loose[], begins?: unknown) => {
	const work = houseWork();
	const [scene] = work.scenes;
	Object.assign(scene!, {
		beats: events.map((event, i) => beat(`b${i}`, { id: `e${i}`, ...event })),
		...(begins ? { begins } : {}),
	});
	return work;
};
const she = "grandmother";
const he = "grandfather";
const places = { [she]: "table", [he]: "beside", peach: "table" };
const opened = { do: "open", who: she, what: "peach" };
const taken = { do: "pickUp", who: she, what: "baby" };
const lifted = { do: "pickUp", who: she, what: "peach" };

test("what cannot be is told of at the step that it belongs to", () => {
	const told = (raw: unknown) =>
		check(raw, registered).faults.map(({ step, kind, of }) => [step, kind, of]);
	const broken: [string, unknown, unknown[]][] = [
		[
			"a mood that is none",
			instead([{ do: "feel", who: she, mood: "sly" }]),
			[1, "form", undefined],
		],
		[
			"given to nobody",
			instead([{ do: "give", who: she, what: "peach", to: "cat" }]),
			[2, "missing", "e0"],
		],
		[
			"given to a mark",
			instead([{ do: "give", who: she, what: "peach", to: "door" }]),
			[2, "missing", "e0"],
		],
		[
			"in what does not open",
			instead([], { at: { ...places, baby: "table", peach: "baby" } }),
			[2, "cannotHold", "home"],
		],
		[
			"in what is not there",
			instead([], { at: { [she]: "table", baby: "peach" } }),
			[2, "cannotHold", "home"],
		],
		[
			"somebody in a thing",
			instead([], { at: { ...places, [he]: "peach" } }),
			[2, "cannotHold", "home"],
		],
		[
			"in itself",
			instead([], { at: { ...places, peach: "peach" } }),
			[2, "cannotHold", "home"],
		],
		["taken out of what is shut", instead([taken]), [3, "shutIn", "e0"]],
		[
			"seen in what is shut",
			instead([{ do: "look", who: she, at: "baby" }]),
			[3, "shutIn", "e0"],
		],
		[
			"gone to in what is shut",
			instead([{ do: "walk", who: he, to: "baby" }]),
			[3, "shutIn", "e0"],
		],
		["opened twice", instead([opened, opened]), [3, "openAlready", "e1"]],
		[
			"carried off when open",
			instead([opened, lifted]),
			[3, "openAlready", "e1"],
		],
		[
			"a baby opened",
			instead([opened, { ...opened, what: "baby" }]),
			[3, "cannot", "e1"],
		],
		["opened with full hands", instead([lifted, opened]), [3, "held", "e1"]],
		[
			"opened afloat",
			instead([{ ...opened, who: he }], { at: { [he]: "tub", peach: "tub" } }),
			[3, "floating", "e0"],
		],
		["opened from afar", instead([{ ...opened, who: he }]), [4, "apart", "e0"]],
		[
			"given without having",
			instead([{ do: "give", who: she, what: "peach", to: he }]),
			[3, "notHeld", "e0"],
		],
		[
			"given to oneself",
			instead([lifted, { do: "give", who: she, what: "peach", to: she }]),
			[3, "oneself", "e1"],
		],
		[
			"given to full hands",
			instead([lifted, { do: "give", who: she, what: "peach", to: he }], {
				at: { ...places, baby: "beside" },
			}),
			[0, "", ""],
		],
		[
			"given from afar",
			instead([lifted, { do: "give", who: she, what: "peach", to: he }], {
				at: { [she]: "table", [he]: "door", peach: "table" },
			}),
			[4, "outOfReach", "e1"],
		],
	];
	for (const [what, raw, fault] of broken)
		expect<unknown>([what, told(raw)]).toEqual([what, fault[0] ? [fault] : []]);
	const full = instead(
		[
			{ do: "pickUp", who: he, what: "baby" },
			lifted,
			{ do: "give", who: she, what: "peach", to: he },
		],
		{ at: { ...places, baby: "beside" } },
	);
	expect(told(full)).toEqual([[3, "held", "e2"]]);
	// Two in one; and nobody does anything else while they give or are given.
	const two = houseWork();
	two.props.push({ id: "twin", name: "", prop: "baby" });
	Object.assign(two.scenes[0]!, {
		begins: { at: { ...places, baby: "peach", twin: "peach" } },
	});
	expect(told(two)).toContainEqual([2, "cannotHold", "home"]);
	// Nor one that opens in another that does.
	two.props[2]!.prop = "giant-peach";
	Object.assign(two.scenes[0]!, {
		begins: { at: { ...places, baby: "beside", twin: "peach" } },
	});
	expect(check(two, registered).faults).toMatchObject([
		{
			kind: "cannotHold",
			names: ["peach", "twin"],
			may: expect.arrayContaining(["door"]),
		},
	]);
	const both = instead([lifted]);
	both.scenes[0]!.beats.push(
		beat(
			"b1",
			{ id: "e1", do: "give", who: she, what: "peach", to: he },
			{ id: "e2", do: "walk", who: he, to: "tub" },
			{ id: "e3", do: "feel", who: he, mood: "glad" },
			{ id: "e4", do: "feel", who: he, mood: "angry" },
			{ id: "e5", do: "say", who: he, text: "どれ。" },
		),
	);
	expect(told(both)).toEqual([
		[3, "busy", "e2"],
		[3, "busy", "e4"],
	]);
});

test("whoever is too far off to give or to open is sent there first", () => {
	for (const work of [
		instead([lifted, { do: "give", who: she, what: "peach", to: he }], {
			at: { [she]: "table", [he]: "door", peach: "table" },
		}),
		instead([opened], {
			at: { [she]: "door", [he]: "beside", peach: "table", baby: "peach" },
		}),
		instead(
			[
				{ do: "walk", who: she, to: "tub" },
				lifted,
				{ do: "give", who: she, what: "peach", to: he },
			],
			{ at: { [she]: "table", [he]: "beside", peach: "tub" } },
		),
	]) {
		const { faults } = judged(work);
		const [fault] = faults;
		if (work.scenes[0]!.beats.length < 2 || fault!.kind !== "outOfReach") {
			expect(fault!.kind).toMatch(/apart|outOfReach/);
		}
		if (!fault!.fix) {
			// (Nobody can be sent to where the door is the only place: nothing is within reach of it.)
			expect(fault!.names).toContain("door");
			continue;
		}
		const { work: after } = edited(
			work as unknown as Work,
			fault!.fix,
			registered,
		);
		expect(judged(after!).faults).toEqual([]);
	}
});

test("what was to be in a thing goes with it when it is taken out with all it does", () => {
	const { work } = edited(
		houseWork() as unknown as Work,
		[{ op: "remove", id: "peach", deeds: true }],
		registered,
	);
	expect(work!.scenes[0]!.begins).toEqual({
		at: { grandmother: "table", grandfather: "beside" },
	});
});

test("the peach goes from the river to the table, and the baby from the peach to her arms, through three scenes", () => {
	const all = check(tale, everything);
	if (!all.work) throw new Error("the tale is no work");
	expect(all.faults).toEqual([]);
	const tables = timetables(all, everything, { bodies });
	expect(tables.map(({ stage }) => stage)).toEqual([
		"river-bank",
		"river-bank",
		"old-house",
	]);
	/** Where something is, whenever that changes. */
	const wayOf = (what: string) => {
		const way: string[] = [];
		for (const table of tables) {
			const { marks } = everything.stages[table.stage]!;
			for (let t = table.from; t <= table.to; t += 0.05) {
				const now = sceneAt(table, t).things.get(what);
				const mark = Object.keys(marks).find(
					(name) => String(marks[name]!.spot) === String(now?.at),
				);
				const where = !now
					? "not here"
					: now.shut
						? "shut in"
						: (now.by ?? `${mark}${now.open === 1 ? ", open" : ""}`);
				if (way.at(-1) !== where) way.push(where);
			}
		}
		return way.filter((it) => !it.startsWith("undefined"));
	};
	expect(wayOf("peach")).toEqual([
		"upstream",
		"shallows",
		she,
		he,
		"table",
		"table, open",
	]);
	expect(wayOf("baby")).toEqual(["not here", "shut in", "table", he, she]);
	// All that anybody can do is done in it, but that nobody opens the peach: it does so itself.
	const deeds = new Set(
		[...partsOf(all.work)].flatMap((part) =>
			part.kind === "event" ? [part.it.do] : [],
		),
	);
	expect(deeds.size).toBe(13);
	expect(deeds.has("open")).toBe(false);
});

/** Whatever can be seen of a work at a time, in letters. */
const pictures = (raw: unknown, until: number) => {
	const tables = tablesOf(raw);
	const seen: string[] = [];
	for (const table of tables)
		for (let t = table.from; t <= Math.min(table.to, until); t += 0.25) {
			const { people, things, ...rest } = sceneAt(table, t);
			seen.push(JSON.stringify([table.stage, [...people], [...things], rest]));
		}
	return seen;
};

test("of what has been played nothing is changed, and what comes after it can be", () => {
	const work = recorded(
		goesOn(
			beat("b7", { id: "e9", do: "putDown", who: he, what: "baby" }),
		) as unknown as Work,
		registered,
	);
	const tables = tablesOf(work);
	const played = playedAt(tables, when("e5").from + 0.1)!;
	expect(played).toEqual({ scene: "home", beat: "b3" });
	expect(playedAt(tables, 0)).toBeUndefined();
	expect(playedAt([], 0)).toBeUndefined();
	expect(playedAt(tables, tables[1]!.from + 0.01)).toEqual({
		scene: "after",
		beat: "b7",
	});
	const kinds = (edit: unknown, until = played) =>
		edited(work, [edit], registered, until).faults?.map(({ kind }) => kind);
	const say = { do: "say", who: he, text: "ほう。" };
	const allowed = [
		{ op: "change", id: "e8", set: { text: "ようこそ。" } },
		{ op: "change", id: "home", set: { title: "よその家" } },
		{ op: "addBeat", to: "home", beat: { events: [say] } },
		{
			op: "addBeat",
			to: "home",
			beat: { events: [say] },
			place: { after: "b3" },
		},
		{ op: "remove", id: "b4" },
		{ op: "addProp", thing: { name: "人形", prop: "baby" } },
		{ op: "change", id: "after", set: { time: "day" } },
	];
	const refused = [
		{ op: "change", id: "e1", set: { text: "ようこそ。" } },
		{ op: "change", id: "e5", set: { text: "ようこそ。" } },
		{ op: "change", id: "home", set: { time: "night" } },
		{ op: "change", id: "grandmother", set: { person: { seed: 4 } } },
		{ op: "addEvent", to: "b3", event: { ...say, who: she } },
		{ op: "addBeat", to: "home", beat: { events: [say] }, place: "first" },
		{
			op: "addBeat",
			to: "home",
			beat: { events: [say] },
			place: { after: "b2" },
		},
		{ op: "remove", id: "b1" },
		{ op: "remove", id: "home" },
		{ op: "move", id: "home", place: "last" },
		{ op: "remove", id: "peach", deeds: true },
	];
	for (const edit of allowed)
		expect([edit, kinds(edit)]).toEqual([edit, undefined]);
	for (const edit of refused)
		expect([edit, kinds(edit)]).toEqual([edit, ["played"]]);
	// Before anything has been played, all may be changed; and how a scene begins has been seen before its first beat is over.
	expect(edited(work, [refused[0]], registered).faults).toBeUndefined();
	expect(kinds(refused[0], { scene: "home" })).toBeUndefined();
	expect(kinds(refused[2], { scene: "home" })).toEqual(["played"]);
	// A work that says nothing of how far it has been played has none of it to change.
	expect(kinds(allowed[0], { scene: "home", beat: "b99" })).toEqual(["played"]);
});

/** Numbers that look like chance, and are the same each time. */
function chance(seed: number) {
	let now = seed;
	const next = () => {
		now = (Math.imul(now, 1103515245) + 12345) & 0x7fffffff;
		return now / 0x7fffffff;
	};
	return {
		next,
		one: <T>(all: readonly T[]) => all[Math.floor(next() * all.length)]!,
	};
}

test.each([undefined, "by-rule"])(
	"a thousand edits at random while a work is played leave every picture of it so far as it was (seen: %s)",
	(seen) => {
		const { next, one } = chance(11);
		const counts = { kept: 0, refused: 0, open: 0, whole: 0 };
		const start = () => {
			const work = goesOn(
				beat("b7", { id: "e9", do: "putDown", who: he, what: "baby" }),
				beat("b8", { id: "e10", do: "walk", who: he, to: "tub" }),
			);
			if (seen) for (const scene of work.scenes) scene.seen = seen;
			return recorded(work as unknown as Work, registered);
		};
		let work = start();
		for (let i = 0; i < 1000; i++) {
			const all = [...partsOf(work)];
			const ids = all.map(({ it }) => it.id);
			const of = (kind: string) =>
				all.filter((part) => part.kind === kind).map(({ it }) => it.id);
			const [who, other] = next() < 0.5 ? [she, he] : [he, she];
			const what = one(of("prop").concat("peach"));
			const event = () =>
				one<Loose>([
					{
						do: "say",
						who,
						text: one(["はい。", "そうですね、そうしましょう。"]),
					},
					{ do: "feel", who, mood: one(["glad", "angry", "calm", "troubled"]) },
					{ do: "open", who, what: one(["peach", what]) },
					{ do: "give", who, what, to: other },
					{ do: "pickUp", who, what },
					{ do: "putDown", who, what },
					{
						do: "walk",
						who,
						to: one(["door", "table", "beside", "tub", what]),
					},
					{ do: "look", who, at: one([other, what]) },
					{ do: "startle", who, how: one(["back", "down"]) },
				]);
			const place = () =>
				one([undefined, "last", "first", { after: one(ids) }]);
			const edit = one([
				() => ({
					op: "addBeat",
					to: one(of("scene")),
					beat: { events: [event()] },
					place: place(),
				}),
				() => ({ op: "addEvent", to: one(of("beat")), event: event() }),
				() => ({
					op: "change",
					id: one(of("event")),
					set: { text: "ほほう。" },
				}),
				() => ({
					op: "change",
					id: one(of("scene")),
					set: one([{ time: "night" }, { title: "夜" }]),
				}),
				() => ({
					op: "remove",
					id: one(ids),
					...(next() < 0.5 && { deeds: true }),
				}),
				() => ({ op: "move", id: one(of("beat")), place: place() }),
				() => ({
					op: "addProp",
					thing: { name: "", prop: one(["baby", "giant-peach"]) },
				}),
			])();
			const tables = tablesOf(work);
			const end = tables.at(-1)?.to ?? 0;
			const second = next() * end;
			const played = playedAt(tables, second);
			const { work: after, faults } = edited(work, [edit], registered, played);
			if (!after) {
				if (faults!.some(({ kind }) => kind === "played")) counts.refused++;
				// (Refused for this alone, it would have been done before anything was played.)
				work = i % 15 ? work : start();
				continue;
			}
			counts.kept++;
			if (played) {
				counts.open++;
				// (Without a beat, only how the scene begins has been seen: it goes on from there.)
				const begins = tables.find((it) => it.scene === played.scene)!.from;
				const until = played.beat ? second : begins - 0.01;
				expect(pictures(after, until)).toEqual(pictures(work, until));
				const standing = (work: Work) => {
					const { people, things } = sceneAt(
						tablesOf(work).find((it) => it.scene === played.scene)!,
						begins,
					);
					const held = [...people].map(([id, { at, holds }]) => [
						id,
						at,
						holds,
					]);
					return [held, [...things]];
				};
				if (!played.beat) expect(standing(after)).toEqual(standing(work));
			}
			if (!judged(after).faults.length) counts.whole++;
			work = i % 15 && after.scenes.length ? after : start();
		}
		expect(counts.open).toBeGreaterThan(200);
		expect(counts.refused).toBeGreaterThan(200);
		expect(counts.whole).toBeGreaterThan(50);
	},
);
