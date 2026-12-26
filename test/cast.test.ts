/** Spells in a work: when each gathers, leaves and lands, what is wrong with one, and who draws it where. */
import { expect, test } from "bun:test";
import { join } from "node:path";
import { Group } from "three";
import { registered as real } from "../scripts/play/registered";
import {
	check,
	digest,
	edited,
	form,
	recorded,
	sceneAt,
	timetables,
	type Registered,
} from "../src/play";
import { cuesOf, type MakeSpell } from "../src/player";
import {
	beat,
	bodies,
	body,
	type Loose,
	registered as fixture,
} from "./play.fixture";
import { theatre } from "./show.fixture";

/** It gathers for a second, and flies four metres a second. */
const times = (far?: number) =>
	far === undefined
		? { leaves: 3, ends: 3.5 }
		: { leaves: 1, lands: 1 + far / 4, ends: 3 + far / 4 };
const values = {
	size: { means: "how large", usual: 1, least: 0.5, most: 2 },
	stone: { means: "of what", usual: "basalt", of: ["basalt", "granite"] },
};
const fire = { version: 1, means: "A ball of fire", times, values };
const registered: Registered = {
	...fixture,
	props: {
		...fixture.props,
		wand: { version: 1, means: "A wand", can: ["pickUp"], hand: "one" },
	},
	spells: { fire, light: { version: 3, means: "A light", times } },
};
/** One scene of two who stand 7.8 metres from each other, and all that happens in it. */
const work = (beats: Loose[][], seen?: "by-rule") => ({
	format: 2,
	title: "魔法",
	seed: 5,
	cast: ["mage", "other"].map((id) => ({
		id,
		name: id,
		person: { seed: 1 } as Loose,
	})),
	props: [
		{ id: "peach", name: "桃", prop: "giant-peach" },
		{ id: "wand", name: "杖", prop: "wand" },
	],
	scenes: [
		{
			id: "duel",
			title: "",
			stage: "river-bank",
			time: "night",
			...(seen && { seen }),
			begins: {
				at: {
					mage: "washing-place",
					other: "bank",
					peach: "washing-place",
					wand: "bank",
				},
			},
			beats: beats.map((events, i) =>
				beat(
					`b${i}`,
					...events.map((it, k) => ({ id: `e${i}-${k}`, ...it }) as never),
				),
			),
		},
	],
});
const FAR = Math.hypot(8 - 2, 6 - 1);
const at = (raw: unknown, by = registered) => {
	const judged = check(raw, by);
	if (!judged.work) throw new Error(judged.faults[0]!.why);
	const [table] = timetables(judged, by, {
		bodies: { ...bodies, mage: body, other: body },
	});
	return { judged, table: table! };
};
const cast = { do: "cast", who: "mage", how: "fire", on: "other" };
const wrong = (...beats: Loose[][]) =>
	check(work(beats), registered).faults.map(({ of, kind, names, may }) => [
		of,
		kind,
		names,
		...(may ? [may] : []),
	]);

test("who casts turns to whom it is cast at; it strikes them, and they start back and make a face as it lands", () => {
	const { judged, table } = at(
		work([
			[
				cast,
				{ do: "startle", who: "other", how: "back" },
				{ do: "feel", who: "other", mood: "troubled" },
				{ do: "feel", who: "mage", mood: "angry" },
			],
			[{ do: "wait", long: "short" }],
		]),
	);
	expect(judged.faults).toEqual([]);
	const [own] = table.casts;
	expect(own).toMatchObject({
		event: "e0-0",
		how: "fire",
		who: "mage",
		on: "other",
	});
	expect(own!.far).toBeCloseTo(FAR, 9);
	// (They have to turn first.)
	expect(own!.from).toBeGreaterThan(0);
	expect(own!.leaves).toBeCloseTo(own!.from + 1, 9);
	expect(own!.lands).toBeCloseTo(own!.from + 1 + FAR / 4, 9);
	const begins = (id: string) => table.events.find((it) => it.id === id)!.from;
	expect(["e0-0", "e0-1", "e0-2", "e0-3"].map(begins)).toEqual([
		0,
		own!.lands!,
		own!.lands!,
		0,
	]);
	const now = (t: number) => sceneAt(table, t).people;
	expect(now(own!.lands! - 0.01).get("other")!.startle).toBeUndefined();
	expect(now(own!.lands! + 0.01).get("other")!.startle?.how).toBe("back");
	const mage = now(own!.leaves).get("mage")!;
	expect(mage.cast).toMatchObject({ how: "fire", on: "other" });
	expect([mage.cast!.since, mage.cast!.leaves]).toEqual([
		expect.closeTo(1, 9),
		expect.closeTo(1, 9),
	]);
	// They look the way that it goes.
	expect(mage.yaw).toBeCloseTo(Math.atan2(8 - 2, 6 - 1), 6);
	// It is not waited for until nothing is left of it, but by the scene.
	expect(begins("e1-0")).toBeLessThan(own!.to);
	expect(now(begins("e1-0")).get("mage")!.cast).toBeUndefined();
	expect(table.to).toBeGreaterThan(own!.to);
	const alone = at(work([[cast]])).table;
	expect(alone.to).toBeCloseTo(alone.casts[0]!.to, 9);
});

test("it can be held up at nothing, or come down by itself on a person, a thing or a mark", () => {
	const { judged, table } = at(
		work([
			[{ do: "cast", who: "mage", how: "light" }],
			...["mage", "peach", "bank"].map((on) => [
				{ do: "cast", how: "light", on },
				{ do: "startle", who: "other", how: "back" },
			]),
		]),
	);
	expect(judged.faults).toEqual([]);
	const [held, ...down] = table.casts;
	expect(held!.lands).toBeUndefined();
	expect(sceneAt(table, held!.leaves).people.get("mage")!.cast).toEqual({
		how: "light",
		since: 3,
		long: 3.5,
		leaves: 3,
	});
	for (const [i, one] of down.entries()) {
		expect(one.who).toBeUndefined();
		expect(one.far).toBe(7);
		const { from } = table.events.find(({ id }) => id === `e${i + 1}-1`)!;
		expect(from).toBeCloseTo(one.lands!, 9);
	}
	expect(new Set(table.casts.map(({ seed }) => seed)).size).toBe(4);
});

test("what cannot be cast is told of, with what would do", () => {
	const spells = ["fire", "light"];
	expect(wrong([{ ...cast, how: "frost" }])).toEqual([
		["e0-0", "missing", ["spell", "frost"], spells],
	]);
	expect(wrong([{ ...cast, on: "nobody" }])[0]!.slice(0, 3)).toEqual([
		"e0-0",
		"missing",
		["mark, thing or person", "nobody"],
	]);
	expect(wrong([{ ...cast, on: "mage" }])).toEqual([
		["e0-0", "oneself", ["cast"]],
	]);
	expect(wrong([{ do: "cast", how: "fire" }])).toEqual([
		["e0-0", "castAtNothing", []],
	]);
	const has = (who: string, what: string) => [{ do: "pickUp", who, what }];
	expect(wrong(has("mage", "peach"), [cast])).toEqual([
		["e1-0", "handsFull", ["mage", "peach"]],
	]);
	// A hand is free, but nobody casts at what is in their own.
	const other = { ...cast, who: "other", on: "mage" };
	expect(wrong(has("other", "wand"), [other])).toEqual([]);
	expect(wrong(has("other", "wand"), [{ ...other, on: "wand" }])).toEqual([
		["e1-0", "oneself", ["cast"]],
	]);
	expect(
		wrong(has("other", "wand"), [{ do: "cast", how: "fire", on: "wand" }]),
	).toEqual([]);
	// With their body they do one thing at a time; whom it is cast at is free.
	const walk = (who: string) => ({ do: "walk", who, to: "shallows" });
	expect(wrong([cast, walk("mage")])[0]!.slice(0, 2)).toEqual(["e0-1", "busy"]);
	expect(wrong([cast, { do: "startle", who: "other", how: "back" }])).toEqual(
		[],
	);
});

test("no spell goes through whoever stands between", () => {
	const bank = registered.stages["river-bank"]!;
	const past = (x: number, z: number, event: Loose = cast) => {
		const between = { means: "", at: [x, z], spot: [x, z] } as const;
		const marks = { ...bank.marks, between };
		const ways = [...bank.ways, { between: ["bank", "between"] as const }];
		const by: Registered = {
			...registered,
			stages: { "river-bank": { ...bank, marks, ways } },
		};
		const raw = work([[event]]);
		raw.cast.push({ id: "third", name: "", person: { seed: 1 } });
		Object.assign(raw.scenes[0]!.begins.at, { third: "between" });
		return check(raw, by).faults.map(({ kind, names }) => [kind, ...names]);
	};
	const through = [["castThrough", "third", "between", "mage"]];
	expect(past(5, 3.5)).toEqual(through);
	expect(past(5.3, 3.2)).toEqual(through);
	// (Beside the way, behind whoever casts, and behind whom it lands on.)
	for (const [x, z] of [
		[5.5, 3],
		[1.4, 0.5],
		[8.6, 6.5],
	] as const)
		expect(past(x, z)).toEqual([]);
	// What comes from above, or is held up, goes past everybody.
	expect(past(5, 3.5, { do: "cast", how: "fire", on: "other" })).toEqual([]);
	expect(past(5, 3.5, { do: "cast", how: "fire", who: "mage" })).toEqual([]);
});

test("what is asked of a spell is looked at, and the nearest that is to be had put in its place", () => {
	const raw = work([
		[{ ...cast, values: { size: 9, stone: "gold", much: 1 } }],
	]);
	const { work: read, faults } = check(raw, registered);
	expect(faults.map(({ of, kind }) => [of, kind])).toEqual([
		["e0-0", "range"],
		["e0-0", "word"],
		["e0-0", "missing"],
	]);
	const mended = edited(read!, faults[0]!.fix, registered);
	expect(mended.work!.scenes[0]!.beats[0]!.events[0]).toMatchObject({
		values: { size: 2 },
	});
	expect(check(mended.work, registered).faults).toEqual([]);
	// A spell that has nothing to choose is asked for nothing.
	expect(
		wrong([{ ...cast, how: "light", values: { size: 1 } }])[0]!.slice(0, 2),
	).toEqual(["e0-0", "missing"]);
});

test("a work knows which version of a spell it was made with, and is told what there is", () => {
	const made = recorded(form.parse(work([[cast]])), registered);
	expect(made.madeWith!.spells).toEqual({ fire: 1 });
	expect(check(made, registered).faults).toEqual([]);
	const later = { ...registered, spells: { fire: { ...fire, version: 2 } } };
	const { faults, ...rest } = check(made, later);
	expect(faults.map(({ kind, names }) => [kind, ...names])).toEqual([
		["version", "spell", "fire", "1", "2"],
	]);
	expect("scenes" in rest && rest.scenes![0]).toMatchObject({ other: true });
	const without = recorded(
		form.parse(work([[]].map(() => [{ do: "wait", long: "short" }]))),
		registered,
	);
	expect(without.madeWith).not.toHaveProperty("spells");
	expect(digest(registered)).toContain(
		"- fire: A ball of fire\n  size, 0.5 to 2, usually 1: how large",
	);
	expect(digest(fixture)).not.toContain("Spells");
});

test("both are seen while it flies, and nothing is cut to as it lands", () => {
	const startled = { do: "startle", who: "other", how: "back" };
	const { table } = at(
		work(
			[
				[{ do: "wait", long: "long" }],
				[{ do: "wait", long: "short" }],
				[cast, startled],
			],
			"by-rule",
		),
	);
	const [own] = table.casts;
	const shot = table.shots.findLast(({ from }) => from <= own!.leaves)!;
	expect(shot.of!.heads.map(({ who }) => who)).toEqual(["mage", "other"]);
	expect(shot.of!.low).toEqual([{ at: [8, 6], high: 0 }]);
	const near = table.shots.filter(
		({ from }) => Math.abs(from - own!.lands!) < 0.4,
	);
	expect(near).toEqual([]);
});

test("what is heard of it begins as it leaves the hand", () => {
	const { table } = at(work([[cast]]));
	const clip = { data: "", seconds: 1 };
	const cues = cuesOf(
		[table],
		{
			clips: { whoosh: clip },
			voices: [],
			scenes: {},
			deeds: [{ event: "e0-0", clip: "whoosh", after: 0.5 }],
			steps: {},
			wet: [],
		},
		() => [],
	);
	expect(cues[0]!.from).toBeCloseTo(table.casts[0]!.leaves + 0.5, 9);
});

test("it is drawn from before their breast to that of the other, and goes when the work does", async () => {
	const made: Parameters<MakeSpell>[0][] = [];
	const log: string[] = [];
	const set: number[] = [];
	const make: MakeSpell = (asked) => {
		const name = `${asked.seed}`;
		made.push(asked);
		const solid = new Group();
		if (asked.size === 2) solid.add(new Group());
		return {
			object: new Group(),
			solid,
			set: (second) => void (asked.seed && set.push(second)),
			light: (second) => ({ at: asked.from, colour: [second, 0, 0], dark: 0 }),
			dispose: () => void log.push(name),
		};
	};
	const { show, stages } = theatre(registered, undefined, { fire: make });
	const raw = work([
		[{ ...cast, values: { size: 2 } }],
		[{ do: "cast", how: "fire", on: "peach" }],
	]);
	await show.put(at(raw).judged, 0);
	const [table] = show.tables();
	const [thrown, down] = table!.casts;
	const seen = show.draw(thrown!.leaves);
	expect(seen).toBeDefined();
	const [stage] = stages;
	// (One of each kind has been got ready with the stage.)
	expect(made.map(({ seed, size }) => [seed, size])).toEqual([
		[0, 2],
		[0, undefined],
		[5, 2],
		[6, undefined],
	]);
	const [, , first, second] = made;
	const [x, y, z] = first!.from;
	// They stand on the ground of the fixture: 0.1 x + z.
	expect(y).toBeCloseTo(1.2 + 0.85 * 1.4, 6);
	expect(Math.hypot(x - 2, z - 1)).toBeCloseTo(0.38 * 1.4, 6);
	expect((x - 2) / (z - 1)).toBeCloseTo(6 / 5, 6);
	expect(first!.to).toEqual([8, expect.closeTo(6.8 + 0.76 * 1.4, 6), 6]);
	expect(first!.far).toBeCloseTo(FAR, 6);
	// What comes down by itself comes from high above.
	expect(second!.from[1] - second!.to![1]).toBe(7);
	// (Both spells and the lighting; two people, two things, and of the spells the one with something solid.)
	expect([stage!.air.children.length, stage!.actors.children.length]).toEqual([
		3, 5,
	]);
	// Its seconds are counted from when it begins to gather, whatever was drawn before.
	set.length = 0;
	show.draw(down!.from + 0.5);
	show.draw(thrown!.from + 0.25);
	expect(set.map((it) => +it.toFixed(6))).toEqual([
		+(down!.from + 0.5 - thrown!.from).toFixed(6),
		0.5,
		0.25,
		+(thrown!.from + 0.25 - down!.from).toFixed(6),
	]);
	await show.put(at(work([[{ do: "wait", long: "short" }]])).judged, 0);
	expect(log.toSorted()).toEqual(["0", "0", "5", "6"]);
	show.draw(0.1);
	// (Nothing but the lighting of the scene that there is now.)
	expect(stage!.air.children).toHaveLength(1);
	show.dispose();
});

/** One of whom a spell makes a peach that has not been in the scene. */
const change = {
	version: 1,
	means: "They are something else",
	times,
	changes: 0.5,
};
const changing: Registered = {
	...registered,
	spells: { ...registered.spells, change },
};
/** (The wand lies where the charm would, so it is somewhere else at first.) */
const became = (beats: Loose[][], seen?: "by-rule", wand = "shallows") => {
	const raw = work(beats, seen);
	for (const { begins } of raw.scenes) begins.at.wand = wand;
	return {
		...raw,
		props: [...raw.props, { id: "charm", name: "守り", prop: "giant-peach" }],
	};
};
const changed = {
	do: "cast",
	who: "mage",
	how: "change",
	on: "other",
	into: "charm",
};

test("whom a spell makes a thing is gone from then on, and that lies where they stood, for whoever goes there", () => {
	const raw = became(
		[
			[{ do: "say", who: "other", text: "やめて" }],
			[changed, { do: "look", who: "mage", at: "other" }],
			[{ do: "say", who: "mage", text: "これでよい" }],
			[{ do: "walk", who: "mage", to: "charm" }],
			[{ do: "pickUp", who: "mage", what: "charm" }],
		],
		"by-rule",
	);
	const { judged, table } = at(raw, changing);
	expect(judged.faults).toEqual([]);
	const [own] = table.casts;
	const { from } = own!.into!;
	expect(own!.into!.what).toBe("charm");
	expect(from).toBeCloseTo(own!.lands! + 0.5, 9);
	const [before, after] = [from - 0.01, from + 0.7].map((t) =>
		sceneAt(table, t),
	) as [ReturnType<typeof sceneAt>, ReturnType<typeof sceneAt>];
	expect(
		[before, after].map(({ people }) => people.get("other")!.gone),
	).toEqual([undefined, true]);
	expect(before.things.get("charm")).toEqual({ shut: true });
	expect(after.things.get("charm")).toMatchObject({ at: [8, 5] });
	// Whoever looked at them looks at what they are now.
	expect(before.people.get("mage")!.looks!.at).toBe("other");
	expect(after.people.get("mage")!.looks!.at).toBe("charm");
	const end = sceneAt(table, table.to);
	expect(end.people.get("mage")!.holds).toBe("charm");
	// (Whoever is gone is in no picture that is made up from then on.)
	const later = table.shots.filter((it) => it.from > own!.to && it.of);
	expect(later.length).toBeGreaterThan(0);
	for (const { of } of later)
		expect(
			[...of!.heads, ...(of!.by ?? [])].map(({ who }) => who),
		).not.toContain("other");
	const [scene] = judged.scenes;
	expect([...scene!.end!.people]).toEqual(["mage"]);
	expect(scene!.end!.at.has("other")).toBe(false);
});

test("nobody becomes a thing by a spell that does not do that, or one that is there; and who is gone does nothing", () => {
	const toldOf = (raw: unknown) =>
		check(raw, changing).faults.map(({ of, kind, names, may }) => [
			of,
			kind,
			names,
			...(may ? [may] : []),
		]);
	const told = (...beats: Loose[][]) => toldOf(became(beats));
	expect(told([{ ...changed, how: "fire" }])).toEqual([
		["e0-0", "changesNobody", ["fire"], ["change"]],
	]);
	expect(told([{ ...changed, on: "peach" }])).toEqual([
		["e0-0", "changesWhom", ["change"]],
	]);
	expect(told([{ ...changed, into: "peach" }])).toEqual([
		["e0-0", "hereAlready", ["peach"]],
	]);
	expect(told([{ ...changed, into: "frog" }])).toEqual([
		["e0-0", "missing", ["thing", "frog"], ["peach", "wand", "charm"]],
	]);
	const taken = { do: "pickUp", who: "other", what: "wand" };
	expect(toldOf(became([[taken], [changed]], undefined, "bank"))).toEqual([
		["e1-0", "held", ["other", "wand"]],
	]);
	// (Nor does it come to lie where something else does.)
	expect(toldOf(became([[changed]], undefined, "bank"))).toEqual([
		["e0-0", "crowded", ["wand", "charm", "bank"]],
	]);
	expect(told([changed, { do: "startle", who: "other", how: "back" }])).toEqual(
		[["e0-1", "busy", ["body", "other", "e0-0"]]],
	);
	expect(told([changed], [{ do: "feel", who: "other", mood: "glad" }])).toEqual(
		[["e1-0", "away", ["other"], ["mage"]]],
	);
	// (It is not there before.)
	expect(
		told([{ do: "look", who: "mage", at: "charm" }], [changed])[0]!.slice(0, 3),
	).toEqual(["e0-0", "away", ["charm"]]);
	expect(digest(changing)).toContain('if "into" says which): They are');
});

test("whoever is a thing now is not seen, throws no shadow, and is there again in an earlier second", async () => {
	const asked: Parameters<MakeSpell>[0][] = [];
	const make: MakeSpell = (it) => {
		asked.push(it);
		return {
			object: new Group(),
			solid: new Group(),
			set() {},
			light: () => ({ at: it.from, colour: [0, 0, 0], dark: 0 }),
			dispose() {},
		};
	};
	const { show, stages } = theatre(changing, undefined, { change: make });
	await show.put(at(became([[changed]]), changing).judged, 0);
	const { from } = show.tables()[0]!.casts[0]!.into!;
	const seen = (second: number) => {
		show.draw(second);
		return stages[0]!.actors.children.filter(({ visible }) => visible);
	};
	const [after, before] = [seen(from + 0.1), seen(from - 0.1)];
	const only = (one: object[], other: object[]) =>
		one.filter((it) => !other.includes(it)).length;
	expect([only(before, after), only(after, before)]).toEqual([1, 1]);
	// The spell knows where what it makes comes to lie.
	expect(asked.at(-1)!.into!.map((it) => +it.toFixed(3))).toEqual([8, 6, 5]);
	show.dispose();
});

test("whatever is done round somebody who becomes a thing, it is told what is wrong, or it can be played", () => {
	const walks = { do: "walk", who: "mage", to: "charm" };
	const looks = { do: "look", who: "mage", at: "charm" };
	const says = { do: "say", who: "mage", text: "これでよい" };
	const goesOn = (raw: ReturnType<typeof became>, beat: Loose[]) => {
		const { stage, time } = raw.scenes[0]!;
		const events = beat.map((it, k) => ({ id: `next-${k}`, ...it }));
		const next = { id: "next", title: "", stage, time, begins: "as-left" };
		return {
			...raw,
			scenes: [...raw.scenes, { ...next, beats: [{ id: "n", events }] }],
		};
	};
	/** What is wrong with it; if nothing is, all of it is played. */
	const told = (raw: unknown) => {
		const judged = check(raw, changing);
		if (judged.faults.length || !judged.work)
			return judged.faults.map(({ of, kind }) => [of, kind]);
		for (const table of timetables(judged, changing, {
			bodies: { mage: body, other: body },
		}))
			for (let second = table.from; second < table.to; second += 0.1)
				sceneAt(table, second);
		return [];
	};
	// They have turned round before, and the picture is made up.
	const threw = { do: "cast", who: "other", how: "fire", on: "mage" };
	expect(told(became([[threw], [changed], [says]], "by-rule"))).toEqual([]);
	// It is there from the next beat on, and not in this one.
	expect(told(became([[changed, looks]]))).toEqual([["e0-1", "away"]]);
	expect(told(became([[changed, walks]]))).toEqual([["e0-1", "away"]]);
	expect(told(became([[changed], [looks], [walks]]))).toEqual([]);
	// They have fallen flat before.
	const falls = { do: "startle", who: "other", how: "flat" };
	expect(told(became([[falls], [changed], [walks]]))).toEqual([]);
	// It cannot be cast, and what comes after it is told of for itself.
	const takes = { do: "pickUp", who: "other", what: "wand" };
	const near = became([[takes], [changed], [walks]], undefined, "bank");
	expect(told(near)).toEqual([["e1-0", "held"]]);
	expect(told(became([[{ ...changed, how: "fire" }], [falls]]))).toEqual([
		["e0-0", "changesNobody"],
	]);
	expect(told(goesOn(became([[changed]]), [walks, says]))).toEqual([]);
});

test("a spell can be drawn whatever the seed of its work is", () => {
	const raw = { ...work([[cast]]), seed: 2 ** 51 };
	const { table } = at(raw as ReturnType<typeof work>);
	expect(table.casts[0]!.seed).toBeLessThan(2 ** 21);
});

test("the lesson in magic can be played as it stands, with every spell in it but the one that changes somebody", async () => {
	const path = join(import.meta.dir, "../scripts/play/magic-lesson.json");
	const judged = check(await Bun.file(path).json(), real);
	expect(judged.faults).toEqual([]);
	if (!judged.work) throw new Error("no work");
	const bodies = Object.fromEntries(
		judged.work.cast.map(({ id }) => [id, body]),
	);
	const casts = timetables(judged, real, { bodies }).flatMap((it) => it.casts);
	const all = Object.entries(real.spells!).flatMap(([name, { changes }]) =>
		changes === undefined ? [name] : [],
	);
	expect([...new Set(casts.map(({ how }) => how))].sort()).toEqual(all.sort());
});
