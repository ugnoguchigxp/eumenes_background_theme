import { expect, test } from "bun:test";
import { join } from "node:path";
import { heard } from "../scripts/sound/momotaro";
import { eventOf, saidIn, takesOf } from "../scripts/sound/score";
import { scores } from "../scripts/sound/scores";
import { sounds } from "../scripts/sound/wanted";
import tale from "../scripts/play/momotaro.json" with { type: "json" };
import { registered } from "../scripts/play/registered";
import { check, timetables, type Work } from "../src/play";
import { cuesOf, timingOf, type Track } from "../src/player";

const judged = check(tale, registered);
const { work } = judged;
const body = { speed: 1, turning: 2, lifting: 4, grasp: 0.5, handing: 4 };
const bodies = Object.fromEntries(work!.cast.map(({ id }) => [id, body]));
const texts = work!.scenes
	.flatMap(({ beats }) => beats.flatMap(({ events }) => events))
	.flatMap((it): { who?: string; text: string }[] =>
		it.do === "say"
			? [{ who: it.who, text: it.text }]
			: it.do === "narrate"
				? [{ text: it.text }]
				: [],
	);
const takes = Object.entries(sounds).flatMap(([name, { takes }]) =>
	Array.from({ length: takes }, (_, i) => `${name}-${i + 1}`),
);
/** The peach's play as it is heard, with every voice as long as this. */
function played(long: number) {
	const { voices: _, readings: _read, ...rest } = heard;
	const track: Track = {
		...rest,
		clips: Object.fromEntries([
			...takes.map((name) => [name, { data: "", seconds: 1 }] as const),
			...texts.map((_, i) => [`v${i}`, { data: "", seconds: long }] as const),
		]),
		voices: texts.map((it, i) => ({ ...it, clip: `v${i}` })),
	};
	const tables = timetables(judged as never, registered, {
		bodies: bodies as never,
		...timingOf(track),
	});
	const cues = cuesOf(tables, track, (_, who, way) => [
		{ second: way[0]!.when + 0.5, wet: who === "grandmother" },
	]);
	const one = (clip: string) => cues.filter((it) => it.clip === clip);
	return { tables, cues, one };
}

test("every voice begins with its words, and the words last as long as the voice and a breath", () => {
	const { tables, one } = played(3);
	const words = tables.flatMap(({ words }) => words);
	expect(words).toHaveLength(texts.length);
	for (const [i, { from, to }] of words.entries()) {
		const [cue] = one(`v${i}`);
		expect(cue).toMatchObject({ kind: "voice", from });
		expect(cue!.to).toBeCloseTo(from + 3);
		expect(to - cue!.to).toBeCloseTo(0.25);
	}
});

test("what is done is heard when hands are on it, however long somebody has spoken before", () => {
	for (const long of [1, 7]) {
		const { tables, one } = played(long);
		const [river, , house] = tables;
		const lift = river!.people
			.get("grandmother")!
			.moves.find(({ act }) => act === "pickUp")!;
		expect(one("splash-1").map(({ from }) => from)).toEqual([
			"has" in lift ? lift.has : Number.NaN,
		]);
		const { from } = house!.opens.get("peach")!;
		expect(one("opens-1").map(({ from }) => from)).toEqual([from]);
		expect(one("baby-1").map(({ from }) => from)).toEqual([from + 1.5]);
	}
});

test("the river goes on through both of its scenes, and stops where the house begins", () => {
	const { tables, one } = played(2);
	const [river, bank, house] = tables;
	for (const clip of ["river-1", "birds-1", "music-river-1"])
		expect(one(clip)).toMatchObject([{ from: river!.from, to: bank!.to }]);
	expect(one("hearth-1")).toMatchObject([{ from: house!.from, to: house!.to }]);
	expect(one("music-house-1")[0]!.piece).toBe(0);
});

test("feet sound as what they come down on, in water too", () => {
	const { cues } = played(2);
	const steps = new Set(
		cues.flatMap(({ clip }) => /^step-\w+/.exec(clip) ?? []),
	);
	expect(steps).toEqual(new Set(["step-water", "step-stones", "step-earth"]));
});

test.each(Object.entries(scores))(
	"%s is heard only with sounds that are made, where something is done, and everybody has a voice",
	async (_, { work: file, sounds, heard }) => {
		const work: Work = await Bun.file(join(import.meta.dir, "..", file)).json();
		const made = Object.entries(sounds).flatMap(([name, it]) =>
			takesOf(name, it),
		);
		const named = [
			...Object.values(heard.scenes).flatMap(({ around, music }) => [
				...around,
				...music,
			]),
			...heard.deeds.map(({ clip }) => clip),
			...Object.values(heard.steps).flat(),
			...heard.wet,
			...Object.values(heard.sung ?? {}).map(({ clip }) => clip),
		];
		expect(named.filter((name) => !made.includes(name))).toEqual([]);
		// (These throw at what is not there.)
		for (const { event } of heard.deeds) eventOf(work, event);
		const said = saidIn(work, heard).map(({ text }) => text);
		const all = JSON.stringify(work);
		for (const text of Object.keys(heard.sung ?? {}))
			expect(all).toContain(`"${text}"`);
		// (A text that has been written anew needs its reading no more, or another.)
		for (const text of Object.keys(heard.readings))
			expect(said).toContain(text);
		expect(Object.keys(heard.scenes).sort()).toEqual(
			work.scenes.map(({ id }) => id).sort(),
		);
	},
);

test("an event is named by words that fit it alone, or by how what is said begins", () => {
	const all = work as Work;
	expect(eventOf(all, "e24")).toBe("e24");
	const [say] = all.scenes[0]!.beats.flatMap(({ events }) => events).filter(
		(it) => it.do === "say",
	);
	expect(eventOf(all, `「${say!.text.slice(0, 6)}`)).toBe(say!.id);
	expect(() => eventOf(all, "narrate")).toThrow(/^\d+ events are/);
	expect(() => eventOf(all, "nobody walk")).toThrow("0 events");
});

test("what is done without hands is heard when it begins", () => {
	const { tables } = played(2);
	const [first] = tables;
	const { id, from } = first!.events.find(({ from }) => from > 0)!;
	const cues = cuesOf(
		tables,
		{
			clips: { ting: { data: "", seconds: 1 } },
			voices: [],
			scenes: {},
			deeds: [{ event: id, clip: "ting", after: 0.5 }],
			steps: {},
			wet: [],
		},
		() => [],
	);
	expect(cues).toHaveLength(1);
	expect(cues[0]).toMatchObject({ clip: "ting", kind: "effect" });
	expect(cues[0]!.from).toBeGreaterThanOrEqual(from + 0.5);
});

test("somebody else's hands do not say when something is heard", () => {
	const { tables } = played(2);
	const table = tables.find(({ people }) =>
		[...people.values()].some(({ moves }) => moves.some((it) => "has" in it)),
	)!;
	const hands = [...table.people.values()]
		.flatMap(({ moves }) => moves)
		.find((it) => "has" in it)!;
	const heard = (to: number) =>
		cuesOf(
			[{ ...table, events: [{ id: "it", beat: "b", from: hands.from, to }] }],
			{
				clips: { ting: { data: "", seconds: 1 } },
				voices: [],
				scenes: {},
				deeds: [{ event: "it", clip: "ting" }],
				steps: {},
				wet: [],
			},
			() => [],
		)[0]!.from;
	expect(heard(hands.to)).toBeGreaterThan(hands.from);
	expect(heard(hands.to + 3)).toBe(hands.from);
});

test("a work begins without a voice, and nothing stands still for that", () => {
	const { tables, cues } = played(2);
	const { words, things } = tables[0]!;
	expect(words[0]!.from).toBe(3);
	const heard = cues.filter(({ from }) => from < 3);
	expect(heard.every(({ kind }) => kind !== "voice")).toBe(true);
	expect(heard.map(({ clip }) => clip)).toContain("music-river-1");
	// The peach is on its way from the first second on.
	expect(
		things.get("peach")!.some((it) => "steps" in it && it.from === 0),
	).toBe(true);
	// It is only the beginning of the work that is so, not that of every scene.
	expect(tables[2]!.words[0]!.from).toBe(tables[2]!.from);
});
