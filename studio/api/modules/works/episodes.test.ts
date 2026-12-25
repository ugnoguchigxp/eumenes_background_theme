import { expect, it } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sample, type Track } from "../../../shared/play";
import { preparedAudio } from "./episodes";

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
