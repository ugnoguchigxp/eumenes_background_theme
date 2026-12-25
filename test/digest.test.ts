import { expect, test } from "bun:test";
import {
	digest,
	edited,
	emptyWork,
	recorded,
	type Registered,
	type StagePlan,
	type Work,
} from "../src/play";
import { registered as everything } from "../scripts/play/registered";
import { choices, traits } from "../scripts/write/people";
import { round } from "../scripts/write/round";
import { canned } from "./canned";
import { peachWork, registered, twoScenes, type Raw } from "./play.fixture";

/** The edits that write a work from nothing. */
const writes = ({ title, cast, props, scenes }: Raw) => [
	{ op: "change", set: { title } },
	...cast.map((person) => ({ op: "addCast", person })),
	...props.map((thing) => ({ op: "addProp", thing })),
	...scenes.map((scene) => ({ op: "addScene", scene })),
];
const answered = (edits: unknown, without: string[] = []) => ({
	edits,
	says: "桃を拾う場面を書きました。",
	without,
});
const good = answered(writes(peachWork()), ["犬"]);
/** She picks the peach up without having gone to it. */
const bad = () => {
	const work = peachWork();
	work.scenes[0]!.beats.splice(1, 1);
	return answered(writes(work));
};
const nothing = { text: "桃", work: emptyWork() };

test("the digest names all that is registered, with what it means, and nothing else", () => {
	for (const all of [registered, everything]) {
		const text = digest(all);
		const named = [...text.matchAll(/^(?:Stage|-) ([\w-]+)/gm)].map(
			([, name]) => name!,
		);
		const stages = Object.values(all.stages);
		const may: Readonly<Record<string, { means: string }>>[] = [
			all.stages,
			all.props,
			...stages.flatMap(({ marks, streams, shots }) => [marks, streams, shots]),
		];
		const names = new Set(may.flatMap((some) => Object.keys(some)));
		expect(new Set(named)).toEqual(names);
		for (const { means } of may.flatMap((some) => Object.values(some)))
			expect(text).toContain(means);
	}
});

test("the digest has no places in numbers, is short, and always the same", () => {
	const text = digest(everything);
	const { stages, props } = everything;
	const long = (all: string[]) =>
		new TextEncoder().encode(all.join("\n")).length;
	// (What may be asked of a thing is told by itself, and has numbers.)
	const [asked, rest] = [true, false].map((of) =>
		text.split("\n").filter((line) => line.startsWith("  ") === of),
	) as [string[], string[]];
	expect(rest.join("\n")).not.toMatch(/\d/);
	const [some, many] = [stages, props].map((all) => Object.keys(all).length);
	expect(long(rest)).toBeLessThan(1024 * some! + 160 * many!);
	const things = Object.values(props).filter(({ values }) => values);
	expect(long(asked)).toBeLessThan(640 * things.length);
	const same = JSON.parse(JSON.stringify({ stages, props })) as Registered;
	expect(digest(same)).toBe(text);
});

test("the digest lists the ways one can walk, unless they lead from everywhere to everywhere past nobody", () => {
	const told = (stage: StagePlan) => digest({ stages: { stage }, props: {} });
	const bank = registered.stages["river-bank"]!;
	const { "garden-pond": pond } = everything.stages;
	for (const [stage, all] of [
		[bank, false],
		[pond!, true],
		[{ ...pond!, ways: pond!.ways.slice(1) }, false],
	] as const) {
		const [text] = told(stage).split("One can hand");
		expect(text!.includes("from every mark to every other")).toBe(all);
		for (const { between } of stage.ways)
			expect(text!.includes(`- ${between.join(" and ")}\n`)).toBe(!all);
	}
});

test("the digest says where nobody can walk, and what nothing can be done to", () => {
	const text = digest(registered);
	expect(text).toContain("Nobody can be at: upstream\n");
	expect(text).toContain("- stone (nothing): ");
	expect(text).toContain("- giant-peach (pickUp, putDown, drift): ");
	expect(text).toContain("- river-flow, from upstream to shallows: ");
});

test("a work that passes is asked for once", async () => {
	const { ask, prompts } = canned(good);
	const { written, tries } = await round(nothing, registered, ask);
	const should = { ...peachWork(), seed: 1 } as unknown as Work;
	expect(written!.work).toEqual(recorded(should, registered));
	expect(written).toMatchObject({ without: ["犬"], says: good.says });
	expect(tries).toMatchObject([{ faults: [] }]);
	expect(prompts).toHaveLength(1);
	expect(prompts[0]!.system).toContain(digest(registered));
	expect(prompts[0]!.user).toContain("桃");
	expect(JSON.stringify(prompts[0]!.schema)).toContain("pickUp");
	expect(JSON.stringify(prompts[0]!.schema).length).toBeLessThan(8000);
});

test("edits with a fault go back once, with what is wrong with them", async () => {
	const { ask, prompts } = canned(bad(), good);
	const { written, tries } = await round(nothing, registered, ask);
	expect(written).toBeDefined();
	expect(tries.map(({ faults }) => faults.length)).toEqual([1, 0]);
	expect(prompts[1]!.system).toBe(prompts[0]!.system);
	expect(prompts[1]!.user).toContain(tries[0]!.text);
	expect(prompts[1]!.user).toContain(
		"grandmother is at washing-place, and peach at shallows",
	);
});

test("edits that have faults twice are given up", async () => {
	const { ask, prompts } = canned(bad(), bad());
	const { written, tries } = await round(nothing, registered, ask);
	expect(written).toBeUndefined();
	expect(tries[1]!.faults).toMatchObject([{ step: 4, of: "e5" }]);
	expect(prompts).toHaveLength(2);
});

test("an answer that is no JSON, or no edits, is a fault of form", async () => {
	const { ask } = canned("Once upon a time", peachWork());
	const { written, tries } = await round(nothing, registered, ask);
	expect(written).toBeUndefined();
	const [first, second] = tries;
	expect(first!.faults).toMatchObject([
		{ step: 1, why: "the answer: it is not JSON" },
	]);
	expect(second!.faults[0]).toMatchObject({ step: 1 });
});

test("what nobody can be made to have is told of, not dropped", async () => {
	const work = peachWork();
	Object.assign(work.cast[0]!.person, {
		age: 6,
		hair: { kind: "bun", hat: "crown" },
	});
	const { ask } = canned(answered(writes(work)), good);
	const { tries } = await round(nothing, everything, ask);
	expect(tries[0]!.faults).toMatchObject([
		{
			step: 2,
			of: "grandmother",
			why: "the person of grandmother: cannot have age 6",
			may: ["18"],
		},
		{
			step: 2,
			why: 'the person of grandmother: cannot have hair.hat "crown"',
		},
	]);
	expect(tries[1]!.faults).toEqual([]);
});

test("a work that was broken before may be changed where it is not, and be broken no further", async () => {
	const broken = twoScenes();
	broken.scenes[0]!.beats[3]!.events[0]!.text = "";
	const work = broken as unknown as Work;
	const change = answered([{ op: "change", id: "e8", set: { pace: "slow" } }]);
	const worse = answered([
		{ op: "change", id: "e6", set: { text: "まあ。" } },
		{ op: "change", id: "e8", set: { to: "upstream" } },
	]);
	const { written } = await round(
		{ text: "ゆっくり", work, selected: ["e8"] },
		registered,
		canned(change).ask,
	);
	expect(written!.work).toEqual(
		edited(work, change.edits as never, registered).work as Work,
	);
	const { ask, prompts } = canned(worse, worse);
	const again = await round({ text: "川へ", work }, registered, ask);
	expect(again.written).toBeUndefined();
	expect(again.tries[1]!.faults[0]).toMatchObject({ of: "e8" });
	expect(prompts[0]!.user).toContain(JSON.stringify(work));
});

test("whoever writes is not told what the work was made with, nor blamed for it", async () => {
	const madeWith = { stages: { "river-bank": 9 }, props: { "giant-peach": 1 } };
	const work = { ...twoScenes(), madeWith } as unknown as Work;
	// (With the first scene gone, that is told of beside the second.)
	const { ask, prompts } = canned(
		answered([
			{ op: "remove", id: "river" },
			{
				op: "change",
				id: "home",
				set: { begins: { at: { grandmother: "washing-place" } } },
			},
			{ op: "remove", id: "b6" },
		]),
	);
	const { written } = await round({ text: "土手だけ", work }, registered, ask);
	expect(written!.work.madeWith).toEqual(madeWith);
	expect(prompts[0]!.user).not.toContain("madeWith");
});

test("nothing need be changed, if what is asked for is not to be had", async () => {
	const work = peachWork() as unknown as Work;
	const { ask } = canned(answered([], ["踊り"]));
	const { written } = await round({ text: "踊って", work }, registered, ask);
	expect(written).toMatchObject({ work, edits: [], without: ["踊り"] });
});

test("of a long work, what is far from what is selected is told of in short", async () => {
	const long = peachWork();
	const [scene] = long.scenes;
	scene!.beats[0]!.events[0]!.text = "桃".repeat(120);
	scene!.title = "川".repeat(60);
	long.scenes = Array.from({ length: 20 }, (_, i) => ({
		...(JSON.parse(
			JSON.stringify(scene).replaceAll(
				/"id":"(\w+)"/g,
				(_, id: string) => `"id":"${id}-${i}"`,
			),
		) as NonNullable<typeof scene>),
	}));
	const { ask, prompts } = canned(answered([]));
	await round(
		{ text: "直して", work: long as unknown as Work, selected: ["e6-9"] },
		registered,
		ask,
	);
	const { user } = prompts[0]!;
	for (const near of ["e6-8", "e6-9", "e6-10", "river-0", "river-19"])
		expect(user).toContain(`"id":"${near}"`);
	for (const far of ["e6-1", "e6-7", "e6-11"])
		expect(user).not.toContain(`"id":"${far}"`);
});

test("all that may be chosen of a person is understood by whoever makes them", () => {
	for (const { way, label, ...choice } of choices) {
		expect(label).not.toMatch(/[a-z]/);
		const values =
			"kinds" in choice
				? choice.kinds.map(({ value }) => value)
				: [choice.low, choice.high];
		expect(values.length).toBeGreaterThan(1);
		for (const value of values) {
			const person = way.reduceRight<unknown>(
				(it, key) => ({ [key]: it }),
				value,
			);
			expect(everything.people!.misasked(person as never)).toEqual([]);
			if (typeof value === "string") expect(traits).toContain(value);
		}
	}
});

test("of a long work what is spoken of is shown whole, and all of it if nobody knows what that is", async () => {
	const long = twoScenes() as unknown as Work;
	const [first, last] = [long.scenes[0]!, long.scenes.at(-1)!];
	long.scenes = [
		first,
		...Array.from({ length: 6 }, (_, i) => ({
			...last,
			id: `s${i}`,
			begins: "as-left" as const,
			beats: Array.from({ length: 30 }, (_, k) => ({
				id: `b${i}x${k}`,
				events: [
					{ id: `e${i}x${k}`, do: "narrate" as const, text: "語".repeat(60) },
				],
			})),
		})),
	];
	const seen = async (selected: string[]) => {
		const { ask, prompts } = canned(answered([]));
		await round({ text: "短く", work: long, selected }, registered, ask);
		return [first.id, "s0", "s1", "s2", "s3", "s4", "s5"].filter((_, i) =>
			prompts[0]!.user.includes(
				`"${long.scenes[i]!.beats.at(-1)!.events[0]!.id}"`,
			),
		);
	};
	const all = [first.id, "s0", "s1", "s2", "s3", "s4", "s5"];
	expect(await seen([])).toEqual(all);
	expect(await seen(["e3x5"])).toEqual(["s2", "s3", "s4"]);
	expect(await seen(["s5"])).toEqual(["s4", "s5"]);
	// Somebody is where they do something.
	expect(await seen([long.cast[0]!.id])).toEqual([first.id, "s0"]);
	expect(await seen(["nobody"])).toEqual(all);
});
