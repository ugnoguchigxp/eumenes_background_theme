import { expect, test } from "bun:test";
import {
	check,
	edited,
	emptyWork,
	partsOf,
	recorded,
	sceneAt,
	timetables,
	type Work,
} from "../src/play";
import { registered as everything } from "../scripts/play/registered";
import { bodies, body, peachWork, registered, twoScenes } from "./play.fixture";

const work = recorded(twoScenes() as unknown as Work, registered);
const done = (raw: unknown, on: Work = work) => {
	const { work, made, faults } = edited(on, raw, registered);
	expect(faults).toBeUndefined();
	return { work: work!, made: made! };
};
const refused = (raw: unknown, on: Work = work) => {
	const { work, faults } = edited(on, raw, registered);
	expect(work).toBeUndefined();
	return faults!.map(({ step, why }) => `${step} ${why}`);
};
/** What a work says, but for the parts of the ids given. */
const without = (work: Work, ...ids: string[]) =>
	[...partsOf(work)]
		.filter(({ it }) => !ids.includes(it.id))
		.map(({ kind, it }) =>
			kind === "scene"
				? { ...it, beats: it.beats.map(({ id }) => id) }
				: kind === "beat"
					? { ...it, events: it.events.map(({ id }) => id) }
					: it,
		);
const eventsIn = (work: Work) =>
	work.scenes.map(({ beats }) =>
		beats.map(({ events }) => events.map(({ id }) => id).join(" ")),
	);

test("words are changed where they are, and nothing else is", () => {
	const before = structuredClone(work);
	const { work: after } = done([
		{ op: "change", id: "e6", set: { text: "あら、桃。" } },
	]);
	expect(work).toEqual(before);
	expect(without(after, "e6")).toEqual(without(work, "e6"));
	expect(after.scenes[0]!.beats[3]!.events[0]).toEqual({
		id: "e6",
		do: "say",
		who: "grandmother",
		text: "あら、桃。",
	});
});

test("a work is written from nothing with edits alone", () => {
	const { work: whole, made } = done(
		[
			{ op: "change", set: { title: "桃" } },
			{
				op: "addCast",
				person: { id: "grandmother", name: "おばあさん", person: {} },
			},
			{
				op: "addProp",
				thing: { id: "peach", name: "桃", prop: "giant-peach" },
			},
			{
				op: "addScene",
				scene: {
					title: "川",
					stage: "river-bank",
					time: "day",
					begins: { at: { grandmother: "shallows", peach: "bank" } },
					beats: [
						{ events: [{ do: "say", who: "grandmother", text: "桃は？" }] },
					],
				},
			},
		],
		emptyWork(),
	);
	expect(made).toEqual(["grandmother", "peach", "s1", "b1", "e1"]);
	const judged = check(whole, registered);
	expect(judged.faults).toEqual([]);
	expect(whole.title).toBe("桃");
});

test("what is put in goes where it is told to, under an id that is free", () => {
	const wait = { do: "wait", long: "short" };
	const at = (place: unknown) =>
		eventsIn(
			done([{ op: "addBeat", to: "river", beat: { events: [wait] }, place }])
				.work,
		)[0];
	expect(at(undefined)).toEqual(["e1 e2 e3", "e4", "e5", "e6 e7", "e10"]);
	expect(at("first")).toEqual(["e10", "e1 e2 e3", "e4", "e5", "e6 e7"]);
	expect(at({ after: "b2" })).toEqual(["e1 e2 e3", "e4", "e10", "e5", "e6 e7"]);
	const { work: more, made } = done([
		{ op: "addEvent", to: "b2", event: wait, place: "first" },
		{ op: "addEvent", to: "b2", event: { ...wait, id: "rest" } },
	]);
	expect(eventsIn(more)[0]![1]).toBe("e10 e4 rest");
	expect(made).toEqual(["e10", "rest"]);
});

test("parts are moved within their list and into others, and beats without events go", () => {
	const moved = (...edits: object[]) =>
		eventsIn(done(edits.map((it) => ({ op: "move", ...it }))).work);
	expect(moved({ id: "b1", place: { after: "b2" } })[0]).toEqual([
		"e4",
		"e1 e2 e3",
		"e5",
		"e6 e7",
	]);
	expect(moved({ id: "b4", to: "home", place: "first" })).toEqual([
		["e1 e2 e3", "e4", "e5"],
		["e6 e7", "e8", "e9"],
	]);
	expect(moved({ id: "e4", to: "b1" })[0]).toEqual([
		"e1 e2 e3 e4",
		"e5",
		"e6 e7",
	]);
	expect(moved({ id: "e7", to: "river", place: "first" })[0]).toEqual([
		"e7",
		"e1 e2 e3",
		"e4",
		"e5",
		"e6",
	]);
	expect(
		done([{ op: "move", id: "home", place: "first" }]).work.scenes.map(
			({ id }) => id,
		),
	).toEqual(["home", "river"]);
	const gone = done([
		{ op: "remove", id: "e4" },
		{ op: "remove", id: "home" },
	]);
	expect(eventsIn(gone.work)).toEqual([["e1 e2 e3", "e5", "e6 e7"]]);
});

test("somebody goes alone, or with all that they do and where they begin", () => {
	const alone = done([{ op: "remove", id: "grandmother" }]).work;
	expect(alone.scenes).toEqual(work.scenes);
	expect(check(alone, registered).faults.length).toBeGreaterThan(0);
	const { work: with_ } = done([
		{ op: "remove", id: "grandmother", deeds: true },
	]);
	expect(JSON.stringify(with_)).not.toContain("grandmother");
	expect(eventsIn(with_)[0]).toEqual(["e1 e2", "e7"]);
	expect(check(with_, registered).faults).toEqual([]);
	// Of a scene it says nothing: a mark may be called the same.
	const { work: named } = done([{ op: "remove", id: "home", deeds: true }]);
	expect(named.scenes).toEqual(work.scenes.slice(0, 1));
});

test("whoever is gone is asked for no answer either", () => {
	const horse = { id: "horse", name: "馬", prop: "horse" };
	const asked = {
		...work,
		props: [...work.props, horse],
		scenes: work.scenes.slice(0, 1).map((scene) => ({
			...scene,
			beats: [
				...scene.beats,
				{
					id: "b-horse",
					events: [
						{
							id: "taps",
							do: "act",
							what: "horse",
							how: "tap",
							asks: "grandmother",
							times: 2,
						},
					],
				},
			],
		})),
	} as unknown as typeof work;
	const { work: gone } = edited(
		asked,
		[{ op: "remove", id: "grandmother", deeds: true }],
		registered,
	) as { work: typeof work };
	expect(JSON.stringify(gone)).toContain("horse");
	expect(JSON.stringify(gone)).not.toContain("grandmother");
});

test("a field is taken out with null, and names that are none are kept to be told of", () => {
	const { work: slow } = done([
		{ op: "change", id: "e4", set: { pace: "slow" } },
	]);
	expect(slow.scenes[0]!.beats[1]!.events[0]).toMatchObject({ pace: "slow" });
	expect(
		done([{ op: "change", id: "e4", set: { pace: null } }], slow).work,
	).toEqual(work);
	const { work: away } = done([
		{ op: "change", id: "river", set: { stage: "house" } },
		{ op: "remove", id: "peach" },
	]);
	expect(check(away, registered).faults.length).toBeGreaterThan(0);
});

test("what would spoil the form is refused, and says why", () => {
	expect(refused([{ op: "change", id: "e6", set: { txt: "a" } }])).toEqual([
		expect.stringMatching(/^1 .*Unrecognized key/),
	]);
	expect(refused([{ op: "change", id: "e6", set: { id: "e1" } }])).toEqual([
		"1 id cannot be changed: put in another, or move or remove it",
	]);
	expect(refused([{ op: "change", id: "e99", set: {} }])).toEqual([
		"1 no such part of the work: e99",
	]);
	expect(
		refused([{ op: "addProp", thing: { id: "e1", name: "", prop: "stone" } }]),
	).toEqual(["1 two are called e1"]);
	expect(refused([{ op: "move", id: "b1", place: { after: "b5" } }])).toEqual([
		"1 no such part of the work: b5",
	]);
	expect(refused([{ op: "move", id: "home", to: "river" }])).toEqual([
		"1 home cannot go into river: a beat goes into a scene, an event into a beat or a scene",
	]);
	expect(refused("all of it")).toHaveLength(1);
	const sly = '{"op":"change","id":"e6","set":{"__proto__":{"text":""}}}';
	expect(edited(work, [JSON.parse(sly)], registered).work ?? work).toEqual(
		work,
	);
	// Nothing of a list is done if one of it cannot be.
	const before = structuredClone(work);
	refused([
		{ op: "remove", id: "e1" },
		{ op: "remove", id: "e1" },
	]);
	expect(work).toEqual(before);
});

/** Numbers that look like chance and are the same each time. */
function chance(seed: number) {
	let state = seed;
	const next = () => {
		state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
		return state / 2 ** 32;
	};
	const one = <T>(all: readonly T[]): T =>
		all[Math.floor(next() * all.length)]!;
	return { next, one };
}

test("a thousand lots of edits at random leave a work that has its form, and is played as far as it says", () => {
	const { next, one } = chance(7);
	let now = twoScenes() as unknown as Work;
	const counts = { kept: 0, refused: 0, whole: 0, broken: 0, seconds: 0 };
	const marks = ["bank", "washing-place", "shallows", "upstream", "moon"];
	const some = () => {
		const ids = [...partsOf(now)].map(({ it }) => it.id);
		const people = [...now.cast.map(({ id }) => id), "nobody"];
		const things = [...now.props.map(({ id }) => id), "peach"];
		const scenes = [...now.scenes.map(({ id }) => id), "river"];
		const beats = now.scenes.flatMap(({ beats }) => beats.map(({ id }) => id));
		const place = () =>
			one([undefined, "first", "last", { after: one(ids) }] as const);
		const event = () => {
			const who = one(people);
			const what = one(things);
			return one([
				{ do: "narrate", text: one(["ある日のこと。", ""]) },
				{ do: "say", who, text: "おや。" },
				{
					do: "walk",
					who,
					to: one([...marks, what]),
					pace: one(["slow", "fast"]),
				},
				{ do: "look", who, at: one([...marks, what, who]) },
				{ do: "pickUp", who, what },
				{ do: "putDown", who, what },
				{ do: "drift", what, along: "river-flow" },
				{ do: "shot", shot: one(["wide", "medium", "close"]) },
				{ do: "wait", long: "short" },
			]);
		};
		const events = () => Array.from({ length: 1 + next() * 2 }, event);
		const begins = () =>
			one([
				"as-left",
				{
					at: Object.fromEntries(
						[...people, ...things]
							.filter(() => next() < 0.8)
							.map((id) => [id, one(marks.slice(0, 4))]),
					),
				},
			]);
		return one([
			() => ({
				op: "addBeat",
				to: one(scenes),
				beat: { events: events() },
				place: place(),
			}),
			() => ({
				op: "addEvent",
				to: one([...beats, "b1"]),
				event: event(),
				place: place(),
			}),
			() => ({
				op: "move",
				id: one(ids),
				to: one([undefined, one(ids)]),
				place: place(),
			}),
			() => ({
				op: "remove",
				id: one(ids),
				...one([{}, { deeds: true }]),
			}),
			() => ({
				op: "change",
				id: one(ids),
				set: one([
					{ text: "まあ。" },
					{ to: one(marks) },
					{ pace: null },
					{ title: "川" },
				]),
			}),
			() => ({ op: "change", id: one(scenes), set: { begins: begins() } }),
			() => ({
				op: "change",
				id: one(scenes),
				set: { stage: one(["river-bank", "river-bank", "house"]) },
			}),
			() => ({ op: "addCast", person: { name: "だれか", person: {} } }),
			() => ({
				op: "addProp",
				thing: { name: "", prop: one(["giant-peach", "stone", "plum"]) },
			}),
			() => ({
				op: "addScene",
				scene: {
					title: "",
					stage: "river-bank",
					time: "night",
					begins: begins(),
					beats: [{ events: events() }],
				},
				place: place(),
			}),
		])();
	};
	for (let i = 0; i < 1000; i++) {
		const before = JSON.stringify(now);
		const { work: after } = edited(
			now,
			Array.from({ length: 1 + next() * 3 }, some),
			registered,
		);
		expect(JSON.stringify(now)).toBe(before);
		if (!after) {
			counts.refused++;
			continue;
		}
		counts.kept++;
		const judged = check(after, registered);
		if (!judged.work) throw new Error("what has been edited has no form");
		counts[judged.faults.length ? "broken" : "whole"]++;
		const everybody = Object.fromEntries(
			after.cast.map(({ id }) => [id, bodies.grandmother ?? body]),
		);
		const tables = timetables(judged, registered, { bodies: everybody });
		const plays = new Map(judged.scenes.map(({ id, plays }) => [id, plays]));
		for (const [k, table] of tables.entries()) {
			expect(table.from).toBe(tables[k - 1]?.to ?? 0);
			expect(new Set(table.events.map(({ beat }) => beat)).size).toBe(
				plays.get(table.scene)!,
			);
			for (const t of [table.from, (table.from + table.to) / 2, table.to])
				sceneAt(table, t);
			counts.seconds += table.to - table.from;
		}
		// (Now and then it is begun anew: left alone, it would soon be all broken.)
		now =
			i % 12 && after.scenes.length ? after : (twoScenes() as unknown as Work);
	}
	for (const many of [counts.kept, counts.refused, counts.broken])
		expect(many).toBeGreaterThan(50);
	expect(counts.whole).toBeGreaterThan(25);
	expect(counts.seconds).toBeGreaterThan(2000);
});

test("a walk that is lacking is put right by the edit that the check gives with it", () => {
	const lacking = done([{ op: "remove", id: "e4" }]).work;
	// (The small river bank of these tests has a version of its own.)
	const wrong = (work: unknown) =>
		check(work, everything).faults.filter(({ kind }) => kind !== "version");
	const faults = wrong(lacking);
	expect(faults).toHaveLength(1);
	const { work: right } = done(faults[0]!.fix, lacking);
	expect(wrong(right)).toEqual([]);
	expect(peachWork().scenes).toHaveLength(1);
});

test("what comes without an id gets one that means nothing else", () => {
	// Not one that the same edits give something themselves.
	const mixed = done([
		{
			op: "addBeat",
			to: "home",
			beat: {
				events: [
					{ do: "wait", long: "short" },
					{ id: "e10", do: "wait", long: "usual" },
				],
			},
		},
		{ op: "addCast", person: { name: "", person: {} } },
		{ op: "addCast", person: { id: "p1", name: "", person: {} } },
	]);
	expect(mixed.made).toEqual(["b7", "e11", "e10", "p2", "p1"]);

	// Nor that of somebody who has gone and is still spoken of: they would take over all that was theirs.
	const three = done([
		{ op: "addCast", person: { name: "", person: {} } },
		{ op: "change", id: "river", set: { begins: { at: { p1: "bank" } } } },
		{
			op: "addEvent",
			to: "b1",
			event: { do: "say", who: "p1", text: "やあ。" },
		},
	]).work;
	const { made } = done(
		[
			{ op: "remove", id: "p1" },
			{ op: "addCast", person: { name: "", person: {} } },
		],
		three,
	);
	expect(made).toEqual(["p2"]);

	// However far somebody has counted, there is always another.
	const far = done([
		{ op: "change", id: "home", set: {} },
		{ op: "addProp", thing: { id: "t999999999", name: "", prop: "stone" } },
		{ op: "addProp", thing: { name: "", prop: "stone" } },
		{ op: "addProp", thing: { name: "", prop: "stone" } },
	]);
	expect(far.made.slice(1)).toEqual(["t1000000000", "t1000000001"]);
});
