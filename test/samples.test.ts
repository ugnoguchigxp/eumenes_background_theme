/** The sounds that are kept in git: all that a work is heard with is there, and nothing else. */
import { expect, test } from "bun:test";
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import river from "../scripts/play/momotaro-river.json" with { type: "json" };
import tale from "../scripts/play/momotaro.json" with { type: "json" };
import { registered } from "../scripts/play/registered";
import { sample, trackFor } from "../scripts/sound/kept";
import { secondsOfMp3 } from "../scripts/sound/mp3";
import { clips, sounds } from "../scripts/sound/shelf";
import { check, form, timetables } from "../src/play";
import { cuesOf, timingOf } from "../src/player";

const root = join(import.meta.dir, "..");
const folder = join(root, "scripts/sound/samples/momotaro");
const files = readdirSync(folder).filter((it) => it !== "track.json");

test("a work that does not say how it is heard is silent", async () => {
	expect(await trackFor(form.parse(river), root)).toBeUndefined();
});

test("every sound that is kept is heard in the peach's play, and all that is named is kept", async () => {
	const track = (await trackFor(form.parse(tale), root))!;
	const named = new Set([
		...track.voices.map(({ clip }) => clip),
		...track.deeds.map(({ clip }) => clip),
		...Object.values(track.scenes).flatMap((it) => [...it.around, ...it.music]),
		...Object.values(track.steps).flat(),
		...track.wet,
	]);
	expect(Object.keys(track.clips).toSorted()).toEqual([...named].toSorted());
	expect(Object.keys(clips).toSorted()).toEqual([...named].toSorted());
	expect(files.toSorted()).toEqual(
		[...named].map((it) => `${it}.mp3`).toSorted(),
	);
	// (MP3 files, and as long as is written down.)
	for (const name of named) {
		const { data, seconds } = (await sample(root, name))!;
		expect(secondsOfMp3(Uint8Array.fromBase64(data))).toBeCloseTo(seconds, 3);
		expect(seconds).toBeGreaterThan(0.2);
	}
	const bytes = files.map((it) => statSync(join(folder, it)).size);
	expect(bytes.reduce((a, b) => a + b)).toBeLessThan(3_000_000);
});

test("every sound that a work may name is kept, and what goes on all the time does so without a gap", () => {
	for (const [name, { kind }] of Object.entries(sounds)) {
		expect(clips[name], name).toBeDefined();
		expect(!!clips[name]!.loops, name).toBe(kind === "around");
	}
});

test("the peach's play as it is written now is heard with them: every line has its voice, and every deed its sound", async () => {
	const judged = check(tale, registered);
	expect(judged.faults).toEqual([]);
	const track = (await trackFor(judged.work!, root))!;
	const body = { speed: 1, turning: 2, lifting: 4, grasp: 0.5, handing: 4 };
	const bodies = Object.fromEntries(
		judged.work!.cast.map(({ id }) => [id, body]),
	);
	const tables = timetables(judged as never, registered, {
		bodies: bodies as never,
		...timingOf(track),
	});
	const cues = cuesOf(tables, track, () => []);
	const words = tables.flatMap(({ words }) => words);
	expect(cues.filter(({ kind }) => kind === "voice")).toHaveLength(
		words.length,
	);
	expect(words[0]!.from).toBe(3);
	expect(track.deeds).toHaveLength(4);
	for (const { clip } of track.deeds)
		expect(cues.filter((it) => it.clip === clip)).toHaveLength(1);
});

test("a line that has been written anew is read silently until somebody says it, and what others have is heard", async () => {
	const work = form.parse(tale);
	const [first] = work.scenes[0]!.beats[0]!.events;
	Object.assign(first!, { text: "むかしむかし、川で。" });
	const silent = (await trackFor(work, root))!;
	expect(silent.voices).toHaveLength(9);
	const asked: string[] = [];
	const voiced = await trackFor(work, root, async (name) => {
		asked.push(name);
		return { data: "", seconds: 2 };
	});
	expect(asked).toEqual([expect.stringMatching(/^voice-\w+-1$/)]);
	expect(voiced!.voices[0]).toEqual({
		event: first!.id,
		text: "むかしむかし、川で。",
		clip: asked[0]!,
	});
});
