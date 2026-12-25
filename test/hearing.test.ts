/** What a work says of how it is heard: which of it can be, when, and that it troubles nobody who does not ask for it. */
import { expect, test } from "bun:test";
import { z } from "zod";
import tale from "../scripts/play/momotaro.json" with { type: "json" };
import { registered } from "../scripts/play/registered";
import { wrong, nameOf } from "../scripts/play/japanese";
import { clips, feet } from "../scripts/sound/shelf";
import { silent, unheard } from "../scripts/write/silent";
import {
	check,
	edited,
	editForm,
	form,
	timetables,
	type Edit,
	type Work,
} from "../src/play";
import { cuesOf, timingOf, trackOf, type Asked } from "../src/player";
import { body } from "./play.fixture";

const work = form.parse(tale);
const shelf = {
	...feet,
	clips: Object.fromEntries(
		Object.entries(clips).map(([name, it]) => [name, { ...it, data: "" }]),
	),
};
/** Whoever is asked says it in two seconds. */
const said = ({ name, read }: Asked) => ({
	name: `voice-${name}-${read}`,
	clip: { data: "", seconds: 2 },
});
const changed = (...edits: Edit[]) => {
	const { work: next, faults } = edited(work, edits, registered);
	expect(faults).toBeUndefined();
	return next!;
};
const set = (id: string | undefined, set: Record<string, unknown>): Edit => ({
	op: "change",
	...(id !== undefined && { id }),
	set,
});
function heard(work: Work, voiced: Parameters<typeof trackOf>[3] = said) {
	const judged = check(work, registered);
	const track = trackOf(work, registered, shelf, voiced)!;
	const tables = timetables(judged as never, registered, {
		bodies: Object.fromEntries(work.cast.map(({ id }) => [id, body])),
		...timingOf(track),
	});
	const cues = cuesOf(tables, track, () => []);
	return {
		track,
		cues,
		seconds: tables.at(-1)!.to,
		of: (event: string, nth?: number) =>
			cues.find((it) => it.event === event && it.nth === nth)!,
	};
}

test("a pause before a voice puts off all that comes after it, and a sound goes elsewhere alone", () => {
	const before = heard(work);
	const later = heard(changed(set("e21", { voice: { after: 1.5 } })));
	expect(later.of("e21").from).toBeCloseTo(before.of("e21").from + 1.5);
	expect(later.of("e24", 0).from).toBeCloseTo(before.of("e24", 0).from + 1.5);
	expect(later.of("e7").from).toBe(before.of("e7").from);
	expect(later.seconds).toBeCloseTo(before.seconds + 1.5);
	const sooner = heard(
		changed(set("e24", { sounds: [{ sound: "opens-1", after: -0.5 }] })),
	);
	expect(sooner.of("e24", 0).from).toBeCloseTo(before.of("e24", 0).from - 0.5);
	expect(sooner.of("e24", 1)).toBeUndefined();
	expect(sooner.seconds).toBe(before.seconds);
});

test("each line is said as its speaker speaks, or as it is to be read", () => {
	const asked: Asked[] = [];
	const { track } = heard(work, (it) => {
		asked.push(it);
		return it.name === "young-woman-calm" ? undefined : said(it);
	});
	expect(asked).toHaveLength(10);
	expect(asked).toContainEqual({
		name: "older-man-kind",
		pace: 1,
		high: 1,
		read: "これは重そうだ。わしがもとう。",
	});
	// (Who has not been heard yet hinders nobody.)
	expect(track.voices).toHaveLength(6);
	expect(track.voices.every(({ who }) => who !== undefined)).toBe(true);
});

test("the same words have a voice of their own each time, as loud as each is to be", () => {
	const text = "どれ、割ってみましょう。";
	const twice = heard(
		changed(
			set("e15", { text }),
			set("e21", { voice: { loud: -6 } }),
			set("e24", { sounds: [{ sound: "opens-1", loud: 4 }] }),
			set("house", { sound: { music: { sound: "music-house-1", loud: 3 } } }),
		),
	);
	expect(twice.of("e15").loud).toBeUndefined();
	expect(twice.of("e21").loud).toBe(-6);
	expect(twice.of("e24", 0).loud).toBe(4);
	const music = twice.cues.filter(({ kind }) => kind === "music");
	expect(music.map(({ loud }) => loud)).toEqual([undefined, 3]);
});

test("words that are changed are read as they are written, and stay as loud as they were", () => {
	const loud = changed(set("e13", { voice: { read: "もとう。", loud: 2 } }));
	const next = edited(loud, [set("e13", { text: "軽い。" })], registered).work!;
	const events = next.scenes.flatMap(({ beats }) =>
		beats.flatMap(({ events }) => events),
	);
	expect(events.find(({ id }) => id === "e13")).toMatchObject({
		text: "軽い。",
		voice: { loud: 2 },
	});
	expect(JSON.stringify(next)).not.toContain("もとう。");
	const both = changed(
		set("e13", { text: "軽い。", voice: { read: "かるい。" } }),
	);
	expect(JSON.stringify(both)).toContain("かるい。");
});

test("what nobody knows is told, and the rest is played and heard without it", () => {
	const bad = structuredClone(work);
	bad.sound = { told: { name: "nobody" } };
	bad.cast[0]!.voice = { name: "toString" };
	bad.scenes[0]!.sound = {
		around: [{ sound: "splash-1" }],
		music: { sound: "waltz" },
	};
	bad.scenes[0]!.beats[3]!.events[0]!.sounds = [
		{ sound: "river-1" },
		{ sound: "splash-1" },
	];
	const { faults } = check(bad, registered);
	expect(faults.map((it) => [it.of, it.kind, ...it.names])).toEqual([
		[undefined, "missing", "voice", "nobody"],
		["grandmother", "missing", "voice", "toString"],
		["river", "missing", "sound", "splash-1"],
		["river", "missing", "sound", "waltz"],
		["e6", "missing", "sound", "river-1"],
	]);
	expect(wrong(faults[2]!, nameOf)).toBe(
		"音「水から持ち上げる」は、ここにはありません。使えるのは、川の流れ、鳥の声、いろりの火です。",
	);
	const { track, seconds } = heard(bad, (it) =>
		Object.hasOwn(registered.voices!, it.name) ? said(it) : undefined,
	);
	expect(seconds).toBeGreaterThan(60);
	expect(track.scenes.river).toBeUndefined();
	expect(track.deeds.filter(({ event }) => event === "e6")).toEqual([
		{ event: "e6", clip: "splash-1", nth: 1 },
	]);
});

test("whoever writes a tale sees nothing of how it is heard, and leaves it as it is", () => {
	const text = JSON.stringify(unheard(work));
	for (const word of [
		"sound",
		"voice",
		"splash-1",
		"older-man-kind",
		"prelude",
	])
		expect(text).not.toContain(word);
	const whole = z.toJSONSchema(z.array(editForm), {
		reused: "ref",
		target: "draft-7",
	});
	const schema = JSON.stringify(silent(whole));
	for (const word of ['"sound', '"voice"', "prelude"])
		expect(schema).not.toContain(word);
	const ops = [...JSON.stringify(whole).matchAll(/"const":"(\w+)"/g)];
	expect(ops.length).toBeGreaterThan(20);
	for (const [op] of ops) expect(schema).toContain(op);
	expect(
		changed(set("e24", { who: null })).scenes[2]!.beats[3]!.events[0],
	).toHaveProperty("sounds");
});
