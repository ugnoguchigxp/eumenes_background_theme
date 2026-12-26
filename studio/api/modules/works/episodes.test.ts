import { expect, it } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sample, type Track } from "../../../shared/play";
import { episodeDraft, openEpisode, preparedAudio } from "./episodes";

it("reads a prepared mix and its original script together", async () => {
	const root = await mkdtemp(join(tmpdir(), "studio-mix-"));
	const id = "an-episode";
	const file = join(root, "verification-reports/sound", id, "play.html");
	const track = {
		clips: {},
		voices: [],
		scenes: {},
		deeds: [],
		steps: {},
		wet: [],
		prelude: 2,
	} satisfies Track;
	const saved = (mix: string) =>
		Bun.write(
			file,
			`<script type="application/json" id="work">${JSON.stringify(sample)}</script><script type="application/json" id="track">${mix}</script>`,
		);
	try {
		expect(await preparedAudio(id, root)).toBeUndefined();
		await saved(JSON.stringify(track));
		expect(await preparedAudio(id, root)).toEqual({ work: sample, track });
		await saved("{");
		expect(await preparedAudio(id, root)).toBeUndefined();
		await Bun.write(file, "<!doctype html>");
		expect(await preparedAudio(id, root)).toBeUndefined();
	} finally {
		await rm(root, { recursive: true, force: true });
	}
});

it("gives a script without voices those that its score has, and leaves what it says itself", async () => {
	const id = "only-the-name";
	const { sound: _, ...work } = (await openEpisode(id))!;
	const silent = { ...work, cast: work.cast.map(({ voice: _, ...it }) => it) };
	const draft = episodeDraft(id, silent);
	expect(draft.sound?.told).toMatchObject({ name: expect.any(String) });
	const voices = draft.cast.map(({ voice }) => voice);
	expect(voices.filter(Boolean).length).toBeGreaterThan(1);
	for (const voice of voices)
		if (voice) expect(voice).toMatchObject({ pace: expect.any(Number) });
	const own = { name: voices.find(Boolean)!.name, pace: 0.9 };
	const [first, ...others] = silent.cast;
	const { cast } = episodeDraft(id, {
		...silent,
		cast: [{ ...first!, voice: own }, ...others],
	});
	expect(cast[0]!.voice).toEqual(own);
	expect(episodeDraft("no-such-score", silent)).toBe(silent);
});
