/**
 * Keeps in git what the peach's play.html is heard with now (../sound.ts makes that), so that works can be heard
 * without LARM: ./samples/momotaro/ has each clip as a file, and track.json what is known of them. ./shelf.ts tells
 * what each is, ./kept.ts reads them.
 *   bun scripts/sound/sample.ts
 */
import { mkdir, readdir, rm } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { Clip, Track } from "../../src/player";
import { sampleFile } from "./kept";
import { momotaro } from "./momotaro";

const root = join(import.meta.dir, "../..");
const page = join(root, momotaro.out, "play.html");
const [, track] =
	/<script type="application\/json" id="track">([^]*?)<\/script>/.exec(
		await Bun.file(page).text(),
	) ?? [];
if (!track) throw new Error(`nothing is heard in ${page}`);
const { clips, steps, wet } = JSON.parse(track) as Track;

const folder = dirname(sampleFile(root, "any"));
await mkdir(folder, { recursive: true });
const kept: Record<string, Omit<Clip, "data">> = {};
for (const [name, { data, ...own }] of Object.entries(clips)) {
	kept[name] = own;
	await Bun.write(sampleFile(root, name), Uint8Array.fromBase64(data));
}
await Bun.write(
	join(folder, "track.json"),
	`${JSON.stringify({ steps, wet, clips: kept }, null, "\t")}\n`,
);
// (What was heard before and is no more.)
for (const file of await readdir(folder))
	if (file !== "track.json" && !kept[file.replace(/\.mp3$/, "")])
		await rm(join(folder, file));
console.log(folder);
