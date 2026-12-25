/** Falling, lying there and getting up again, and running, as a script has it: where one can, when it is over, and where that leaves them. */
import { expect, test } from "bun:test";
import { registered } from "../scripts/play/registered";
import {
	check,
	edited,
	type Judgement,
	sceneAt,
	timetables,
	type Work,
} from "../src/play";
import { ahead, FLAT } from "../src/play/falling";
import { body } from "./play.fixture";

type Event = Record<string, unknown>;
const who = "ann";
const falls = (how: string) => ({ do: "startle", who, how });
const sits = { do: "sit", who, on: "chair" };
const stands = { do: "stand", who };
const says = { do: "say", who, text: "ああ。" };
const both = { ann: "square", bob: "tower" };
const seated = { ...both, chair: "square" };
/** Events one after the other, each a beat of its own; `more` in a scene that goes on from there. */
const work = (
	at: Record<string, string>,
	events: readonly Event[],
	{ more = [] as readonly Event[], stage = "stone-square" } = {},
) => {
	const scene = { title: "", stage, time: "day" };
	const beats = (all: readonly Event[], of: string) =>
		all.map((it, i) => ({
			id: `${of}${i}`,
			events: [{ id: `${of}${i}e`, ...it }],
		}));
	const things = Object.keys(at).filter((it) => it !== who && it !== "bob");
	return {
		format: 2,
		title: "",
		seed: 1,
		cast: [who, "bob"].map((id) => ({ id, name: "", person: {} })),
		props: things.map((id) => ({ id, name: "", prop: id })),
		scenes: [
			{ ...scene, id: "one", begins: { at }, beats: beats(events, "a") },
			...(more.length
				? [{ ...scene, id: "two", begins: "as-left", beats: beats(more, "b") }]
				: []),
		],
	};
};
const kinds = (raw: unknown) =>
	check(raw, registered).faults.map(({ kind, names }) => [kind, ...names]);
const played = (raw: unknown) => {
	const judged = check(raw, registered);
	expect(judged.faults).toEqual([]);
	return timetables(judged as Judgement & { work: Work }, registered, {
		bodies: { ann: body, bob: body },
	});
};
/** What is still wrong once the first thing has been mended as it is told. */
const mended = (raw: unknown) => {
	const [wrong] = check(raw, registered).faults;
	return kinds(edited(raw as Work, wrong!.fix, registered).work);
};

test("whoever slips is up again by themselves, whatever is said", () => {
	const [table] = played(work(both, [falls("slip"), says]));
	const { from, to } = table!.events[0]!;
	expect(to - from).toBeCloseTo(1.7 + 0.62 * body.lifting);
	const now = (t: number) => sceneAt(table!, t).people.get(who)!;
	expect(now(from + 1).startle).toMatchObject({ how: "slip", since: 1 });
	expect(now(to + 0.01).startle).toBeUndefined();
	expect(now(to + 0.01).at).toEqual(now(from).at);
});

test.each(["flat", "prone"])(
	"whoever falls %s lies there, on into the next scene, until they stand up at their mark",
	(how) => {
		const [one, two] = played(
			work(both, [falls(how), says], { more: [says, stands, says] }),
		);
		const mark = registered.stages["stone-square"]!.marks.square!.at;
		expect(sceneAt(one!, one!.to).people.get(who)!.startle).toMatchObject({
			how,
		});
		const [, up] = two!.events;
		const now = (t: number) => sceneAt(two!, t).people.get(who)!;
		expect(now(0.01).startle!.since).toBeGreaterThanOrEqual(FLAT);
		expect(now(up!.from + 0.1)).toMatchObject({ rises: { how } });
		expect(now(up!.from + 0.1).startle).toBeUndefined();
		const end = now(up!.to + 0.01);
		expect(end.rises ?? end.startle).toBeUndefined();
		for (const [i, it] of end.at.entries()) expect(it).toBeCloseTo(mark[i]!);
	},
);

test("whoever slides off a chair sits before it, and is back at their mark; the chair stands", () => {
	const [table] = played(work(seated, [sits, falls("down"), says]));
	const { from, to } = table!.events[1]!;
	const scene = (t: number) => sceneAt(table!, t);
	const [before, during, after] = [from - 0.01, from + 1.5, to + 0.01].map(
		(t) => scene(t).people.get(who)!,
	);
	expect(before!.sits).toBeDefined();
	expect(during!.sits).toBeUndefined();
	expect(during!.startle).toMatchObject({ how: "down", was: { sits: {} } });
	expect(after!.sits ?? after!.startle).toBeUndefined();
	const mark = registered.stages["stone-square"]!.marks.square!.at;
	for (const [i, it] of after!.at.entries()) expect(it).toBeCloseTo(mark[i]!);
	expect(scene(to).things.get("chair")).not.toHaveProperty("over");
});

test("whoever goes over with a chair lies there with it, and leaves it lying as they get up", () => {
	const [table] = played(work(seated, [sits, falls("flat"), says, stands]));
	const [, over, , up] = table!.events;
	const { from, to } = over!;
	const scene = (t: number) => sceneAt(table!, t);
	expect(scene(from - 0.01).things.get("chair")).not.toHaveProperty("over");
	expect(scene(to).things.get("chair")).toMatchObject({ over: 1 });
	expect(scene(to + 0.5).people.get(who)).toMatchObject({
		sits: {},
		startle: { how: "flat" },
	});
	const end = scene(up!.to);
	expect(end.things.get("chair")).toMatchObject({ over: 1 });
	expect(end.people.get(who)!.sits).toBeUndefined();
	const mark = registered.stages["stone-square"]!.marks.square!.at;
	for (const [i, it] of end.people.get(who)!.at.entries())
		expect(it).toBeCloseTo(mark[i]!);
	// It stays so in the next scene, and nobody sits on it or moves it.
	const more = [stands, sits];
	const next = work(seated, [sits, falls("flat")], { more });
	expect(kinds(next)).toEqual([["toppled", "chair"]]);
	const takes = { do: "pickUp", who, what: "chair" };
	const lifts = work(seated, [sits, falls("flat"), stands, takes]);
	expect(kinds(lifts)).toEqual([["toppled", "chair"]]);
});

test("nothing is done by whoever lies there but that they speak and stand up", () => {
	const lies = (event: Event) => kinds(work(both, [falls("prone"), event]));
	expect(lies(says)).toEqual([]);
	expect(lies(stands)).toEqual([]);
	for (const event of [
		{ do: "gesture", who, how: "wave" },
		{ do: "walk", who, to: "glasshouse" },
		falls("slip"),
		falls("prone"),
	]) {
		expect(lies(event)).toEqual([["lies", who]]);
		expect(mended(work(both, [falls("prone"), event]))).toEqual([]);
	}
	expect(kinds(work(both, [stands]))).toEqual([["stands", who]]);
	// Once they are up again, all is as it was.
	const wave = { do: "gesture", who, how: "wave" };
	expect(kinds(work(both, [falls("prone"), stands, wave]))).toEqual([]);
});

test("nobody goes over whoever lies there, nor over whoever only gets up in the same beat", () => {
	const there = { ann: "fall-path", bob: "fall-path-beside" };
	const walks = { do: "walk", who: "bob", to: "fall-path-across" };
	const raw = work(there, [falls("prone"), walks], {
		stage: "waterfall-basin",
	});
	expect(kinds(raw)).toEqual([["liesAcross", who, "bob"]]);
	raw.scenes[0]!.beats[1]!.events.push({ id: "up", ...stands });
	expect(kinds(raw)).toEqual([["liesAcross", who, "bob"]]);
});

test("a chair that was handed over stands the wrong way round, and nobody goes over with it", () => {
	const there = { ann: "square", bob: "square-beside", chair: "square-beside" };
	const raw = work(there, [
		{ do: "pickUp", who: "bob", what: "chair" },
		{ do: "give", who: "bob", to: who, what: "chair" },
		{ do: "putDown", who, what: "chair" },
		sits,
		falls("flat"),
	]);
	expect(kinds(raw)).toEqual([["sits", who, "chair"]]);
});

test("one falls on open ground alone, and on nobody and nothing", () => {
	const pond = { stage: "garden-pond" };
	const at = (mark: string) => ({ ann: mark, bob: "path" });
	const near = work(at("bridge"), [falls("prone")], pond);
	expect(kinds(near)).toEqual([["noRoomAhead", who, "bridge"]]);
	expect(kinds(work(at("bridge"), [falls("slip")], pond))).toEqual([]);
	// On a seat that nobody can lift, or that is no chair, they stay.
	const stool = { stage: "kitchen" };
	const dines = { ann: "dining", bob: "sink" };
	const on = { do: "sit", who, on: "table-stool" };
	for (const how of ["down", "flat", "slip", "prone"])
		expect(kinds(work(dines, [on, falls(how)], stool))).toEqual([
			["sits", who, "table-stool"],
		]);
	const sat = work(seated, [sits, falls("prone")]);
	expect(kinds(sat)).toEqual([["sits", who, "chair"]]);
	// (Nor right before it, once they have got up: it stands where they would fall.)
	expect(mended(sat)).toEqual([["fallsOn", who, "chair"]]);
	// Whoever or whatever is right there would be fallen on.
	const stage = registered.stages["stone-square"]!;
	const { square, tower } = stage.marks;
	const towards = Math.atan2(
		square!.spot[0] - square!.at[0],
		square!.spot[1] - square!.at[1],
	);
	/** With the other that far before who falls, or behind them. */
	const hits = (how: string, far: number) => {
		const marks = {
			...stage.marks,
			tower: { ...tower!, at: ahead(square!.at, towards, far) },
		};
		const stages = {
			...registered.stages,
			"stone-square": { ...stage, marks },
		};
		return check(work(both, [falls(how)]), { ...registered, stages }).faults;
	};
	const wrong = [{ kind: "fallsOn", names: [who, "bob"] }];
	expect(hits("flat", -1.2)).toMatchObject(wrong);
	expect(hits("prone", 1.2)).toMatchObject(wrong);
	for (const [how, far] of [
		["flat", 1.2],
		["prone", -1.2],
		["slip", 1.2],
	] as const)
		expect(hits(how, far)).toEqual([]);
});

test("whoever runs is there much sooner, and has no thing in both arms; bent low one goes slowly, with anything", () => {
	const goes = (pace?: string) => ({
		do: "walk",
		who,
		to: "glasshouse",
		...(pace && { pace }),
	});
	const [usual, runs, creeps] = [undefined, "run", "crouch"].map((pace) => {
		const [table] = played(work(both, [goes(pace)]));
		const { from, to } = table!.events[0]!;
		const { walk } = sceneAt(table!, (from + to) / 2).people.get(who)!;
		return { long: to - from, walk };
	});
	expect(usual!.walk!.how).toBeUndefined();
	expect(runs!.walk!.how).toBe("run");
	expect(creeps!.walk!.how).toBe("crouch");
	expect(runs!.walk!.pace).toBeGreaterThan(1.8 * usual!.walk!.pace);
	expect(runs!.long).toBeLessThan(0.66 * usual!.long);
	expect(creeps!.long).toBeGreaterThan(1.4 * usual!.long);
	const has = (what: string, pace: string) =>
		kinds(
			work({ ...both, [what]: "square" }, [
				{ do: "pickUp", who, what },
				goes(pace),
			]),
		);
	expect(has("chair", "run")).toEqual([["handsFull", who, "chair"]]);
	expect(has("chair", "crouch")).toEqual([]);
	expect(has("pistol", "run")).toEqual([]);
});
