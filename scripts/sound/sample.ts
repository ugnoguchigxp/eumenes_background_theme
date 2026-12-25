/**
 * Sounds of a work that are kept in git, so that it can be heard without LARM: ./samples/<work>/ has each clip as a
 * file, and track.json says where each is heard.
 *   bun scripts/sound/sample.ts <work>   keeps what the work's play.html is heard with now (../sound.ts makes that)
 */
import { existsSync } from "node:fs";
import { mkdir, readdir, rm } from "node:fs/promises";
import { join } from "node:path";
import type { Clip, Track } from "../../src/player";
import { scores } from "./scores";

type Kept = Omit<Track, "clips"> & {
	clips: Record<string, Omit<Clip, "data">>;
};

const samples = join(import.meta.dir, "samples");

/** What a work is heard with, by the name of its file; nothing if no sounds of it are kept. */
export async function sampleOf(name: string): Promise<Track | undefined> {
	const folder = join(samples, name);
	const file = join(folder, "track.json");
	if (!existsSync(file)) return undefined;
	const { clips, ...rest }: Kept = await Bun.file(file).json();
	const read = async ([clip, own]: [string, Omit<Clip, "data">]) => {
		const bytes = await Bun.file(join(folder, `${clip}.opus`)).bytes();
		return [clip, { data: bytes.toBase64(), ...own }] as const;
	};
	const all = await Promise.all(Object.entries(clips).map(read));
	return { ...rest, clips: Object.fromEntries(all) };
}

async function keep(name: string, { clips, ...rest }: Track) {
	const folder = join(samples, name);
	await mkdir(folder, { recursive: true });
	const kept: Kept = { ...rest, clips: {} };
	for (const [clip, { data, ...own }] of Object.entries(clips)) {
		kept.clips[clip] = own;
		await Bun.write(join(folder, `${clip}.opus`), Uint8Array.fromBase64(data));
	}
	await Bun.write(
		join(folder, "track.json"),
		`${JSON.stringify(kept, null, "\t")}\n`,
	);
	// (What was heard before and is no more.)
	for (const file of await readdir(folder))
		if (file.endsWith(".opus") && !kept.clips[file.slice(0, -5)])
			await rm(join(folder, file));
	return folder;
}

if (import.meta.main) {
	const [name = ""] = process.argv.slice(2);
	const score = Object.hasOwn(scores, name) ? scores[name] : undefined;
	if (!score) throw new Error(`name a work: ${Object.keys(scores).join(", ")}`);
	const page = join(import.meta.dir, "../..", score.out, "play.html");
	const [, track] =
		/<script type="application\/json" id="track">([^]*?)<\/script>/.exec(
			await Bun.file(page).text(),
		) ?? [];
	if (!track) throw new Error(`nothing is heard in ${page}`);
	console.log(await keep(name, JSON.parse(track) as Track));
}
