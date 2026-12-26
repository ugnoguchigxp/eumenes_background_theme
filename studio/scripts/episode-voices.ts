/** Brings existing episode recordings into Studio's voice cache without asking for new recordings. */
import { existsSync } from "node:fs";
import { copyFile, mkdir, rename, rm } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { readAppEnv } from "../api/app/env";
import {
	episodeDraft,
	listEpisodes,
	openEpisode,
} from "../api/modules/works/episodes";
import {
	cutVoice,
	recordingsOf,
	sample,
	saidIn,
	scoreOf,
} from "../shared/making";
import { repositoryRoot } from "../shared/root";

const root = repositoryRoot();
const folder = join(dirname(resolve(readAppEnv().databaseUrl)), "voices");
/** Beside the scripts, each in the folder of its work. */
const recordings = join(root, "scripts/play");
const said = new Map<string, string>();
if (existsSync(recordings))
	for (const file of new Bun.Glob("**/voices/voice-*.mp3").scanSync(recordings))
		said.set(basename(file, ".mp3"), join(recordings, file));

type Line = ReturnType<typeof saidIn>[number];
type Job = { line: Line; clips: string; originals: string };
const jobs = new Map<string, Job>();
let missing = 0;
for (const { id } of await listEpisodes()) {
	const work = await openEpisode(id);
	if (!work) continue;
	const score = await scoreOf(id);
	for (const line of saidIn(episodeDraft(id, work), score.heard)) {
		if (!jobs.has(line.clip))
			jobs.set(line.clip, {
				line,
				clips: join(root, score.out, "clips"),
				originals: join(root, recordingsOf(score), "voices"),
			});
	}
}

async function keep({ line, clips, originals }: Job) {
	const destination = join(folder, `${line.clip}.mp3`);
	if ((await Bun.file(destination).exists()) || (await sample(root, line.clip)))
		return;
	const cut = join(clips, `${line.clip}.mp3`);
	const original = join(originals, `${line.name}.mp3`);
	const alreadyCut = await Bun.file(cut).exists();
	const source = (await Bun.file(original).exists())
		? original
		: said.get(line.name);
	if (!alreadyCut && !source) {
		missing++;
		return;
	}
	const temporary = `${destination}.${crypto.randomUUID()}.mp3`;
	try {
		if (alreadyCut) await copyFile(cut, temporary);
		else await cutVoice(source!, line.voice, temporary);
		await rename(temporary, destination);
	} finally {
		await rm(temporary, { force: true });
	}
}

await mkdir(folder, { recursive: true });
const pending = [...jobs.values()];
for (let i = 0; i < pending.length; i += 4)
	await Promise.all(pending.slice(i, i + 4).map(keep));
console.log(
	`対応する音声 ${jobs.size - missing}本。音源が見つからない台詞 ${missing}本。`,
);
