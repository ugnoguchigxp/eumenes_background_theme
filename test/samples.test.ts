/** The sounds that are kept in git: all that a work is heard with is there, and nothing else. */
import { expect, test } from "bun:test";
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import tale from "../scripts/play/momotaro.json" with { type: "json" };
import { registered } from "../scripts/play/registered";
import { sampleOf } from "../scripts/sound/sample";
import { check, timetables } from "../src/play";
import { cuesOf, timingOf } from "../src/player";

const folder = join(import.meta.dir, "../scripts/sound/samples/momotaro");
const files = readdirSync(folder).filter((it) => it !== "track.json");

test("a work whose sounds are not kept is heard with nothing", async () => {
	expect(await sampleOf("momotaro-river")).toBeUndefined();
});

test("every sound that is named is kept, and no other", async () => {
	const track = (await sampleOf("momotaro"))!;
	const named = new Set([
		...track.voices.map(({ clip }) => clip),
		...track.deeds.map(({ clip }) => clip),
		...Object.values(track.scenes).flatMap((it) => [...it.around, ...it.music]),
		...Object.values(track.steps).flat(),
		...track.wet,
	]);
	expect(Object.keys(track.clips).toSorted()).toEqual([...named].toSorted());
	expect(files.toSorted()).toEqual(
		[...named].map((it) => `${it}.opus`).toSorted(),
	);
	// (Ogg files, as a browser reads them.)
	for (const { data, seconds } of Object.values(track.clips)) {
		expect(atob(data.slice(0, 8)).slice(0, 4)).toBe("OggS");
		expect(seconds).toBeGreaterThan(0.2);
	}
	const bytes = files.map((it) => statSync(join(folder, it)).size);
	expect(bytes.reduce((a, b) => a + b)).toBeLessThan(2_000_000);
});

test("the peach's play as it is written now is heard with them: every line has its voice, and every deed its sound", async () => {
	const track = (await sampleOf("momotaro"))!;
	const judged = check(tale, registered);
	const body = { speed: 1, turning: 2, lifting: 4, grasp: 0.5, handing: 4 };
	const bodies = Object.fromEntries(
		judged.work!.cast.map(({ id }) => [id, body]),
	);
	const tables = timetables(judged as never, registered, {
		bodies: bodies as never,
		...timingOf(track),
	});
	const cues = cuesOf(tables, track, () => []);
	expect(cues.filter(({ kind }) => kind === "voice")).toHaveLength(
		tables.flatMap(({ words }) => words).length,
	);
	for (const { clip } of track.deeds)
		expect(cues.filter((it) => it.clip === clip)).toHaveLength(1);
});
