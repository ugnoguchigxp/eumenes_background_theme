/**
 * Has LARM make the sounds, the music and the voices for a work, and has it played with them.
 *   bun scripts/sound.ts <work>              makes what is not there yet, and writes the pages
 *   bun scripts/sound.ts <work> <name>...    makes these sounds anew, and the rest as above
 * ./sound/scores.ts has the works; what is asked for a work and where it is heard is in its score beside that. A tale
 * (./play/tales) that has no score yet is heard with its voices alone.
 * play.html is the work as it is heard; listen.html has every sound by itself, as LARM made it. LARM_BASE_URL and
 * LARM_API_TOKEN say where LARM is and what lets one in. ffmpeg cuts the sounds. All goes to verification-reports/sound
 * (not kept by git).
 */
import { mkdirSync } from "node:fs";
import { copyFile } from "node:fs/promises";
import { join } from "node:path";
import { trackOf, type Clip, type Track } from "../src/player";
import type { Work } from "../src/play";
import { known } from "../src/play/registered";
import { pageOf } from "./play/build";
import { registered } from "./play/registered";
import { cut, cutSung, cutVoice, keepVoice } from "./sound/cut";
import { createLarm } from "./sound/larm";
import { clipOf, eventOf, saidIn, type Sound, takesOf } from "./sound/score";
import { scoreOf } from "./sound/score-of";
import { scores } from "./sound/scores";
import { voices } from "./sound/shelf";

const [asked = "", ...anew] = process.argv.slice(2);
const { title, work: file, out: folder, sounds, heard } = await scoreOf(asked);
for (const name of anew)
	if (!Object.hasOwn(sounds, name)) throw new Error(`no such sound: ${name}`);

const root = join(import.meta.dir, "..");
const out = join(root, folder);
for (const each of ["voices", "clips"])
	mkdirSync(join(out, each), { recursive: true });
const work: Work = await Bun.file(join(root, file)).json();
// (Before anything is asked of LARM: a sound may be meant for something that is not there.)
const deeds = heard.deeds.map((it) => ({
	...it,
	event: eventOf(work, it.event),
}));

const takes = Object.entries(sounds).flatMap(([name, sound]) =>
	takesOf(name, sound).map((own, i) => ({
		name: own,
		file: join(out, `${own}.mp3`),
		sound,
		take: i + 1,
		anew: anew.includes(name),
	})),
);
const said = saidIn(work, heard).map((it) => ({
	...it,
	file: join(out, "voices", `${it.name}.mp3`),
}));

/** All that says what a take comes out as. */
const wordsFor = (
	{ task, prompt, seconds, bpm, lyrics, language }: Sound,
	take: number,
) => JSON.stringify([task, prompt, seconds, bpm, lyrics, language, take]);
/** What the takes in the folder of a work were made of, by their names. (Its score may ask for something else by now.) */
const wordsIn = (folder: string) => join(root, folder, "asked.json");
async function askedIn(folder: string): Promise<Record<string, string>> {
	const file = Bun.file(wordsIn(folder));
	return (await file.exists()) ? file.json() : {};
}
/** The file of the same take that another work has asked for in the same words. */
async function madeAlready(words: string) {
	for (const { out: other } of Object.values(scores))
		for (const [name, own] of Object.entries(await askedIn(other))) {
			const file = join(root, other, `${name}.mp3`);
			if (own === words && (await Bun.file(file).exists())) return file;
		}
	return undefined;
}
/** One after the other: LARM has other work to do as well. */
async function makeMissing() {
	const isThere = (file: string) => Bun.file(file).exists();
	const missing = [];
	for (const it of takes)
		if (it.anew || !(await isThere(it.file))) missing.push(it);
	const unsaid = [];
	for (const it of said) if (!(await isThere(it.file))) unsaid.push(it);
	if (!missing.length && !unsaid.length) return;

	const { LARM_BASE_URL: base, LARM_API_TOKEN: key } = process.env;
	if (!base || !key)
		throw new Error("LARM_BASE_URL and LARM_API_TOKEN have to be set");
	const larm = createLarm({ base, key });
	const timed = async (name: string, make: () => Promise<Uint8Array>) => {
		const began = performance.now();
		const bytes = await make();
		console.log(
			`${name}: ${(bytes.length / 1000).toFixed(0)} KB in ${((performance.now() - began) / 1000).toFixed(1)} s`,
		);
		return bytes;
	};
	// (The voices first: how long they are says how long the music has to be.)
	if (unsaid.length) {
		const usual = await larm.speaker();
		for (const { read, voice: own, file } of unsaid) {
			const { voice, model = usual } = own;
			const said = await timed(`${voice}「${read}」`, () =>
				larm.say(read, { model, voice }),
			);
			await keepVoice(said, file);
		}
	}
	const words = await askedIn(folder);
	for (const { name, file, sound, take, anew } of missing) {
		const own = wordsFor(sound, take);
		const same = anew ? undefined : await madeAlready(own);
		const make = async () =>
			(await larm.make({ ...sound, seed: 1000 + take })).bytes;
		if (same) await copyFile(same, file);
		else await Bun.write(file, await timed(name, make));
		words[name] = own;
		await Bun.write(wordsIn(folder), JSON.stringify(words, null, "\t"));
	}
}

async function heardWith(): Promise<Track> {
	const { voices: _, readings: _read, sung = {}, ...rest } = heard;
	const named = new Set([
		...Object.values(heard.scenes).flatMap(({ around, music }) => [
			...around,
			...music,
		]),
		...deeds.map(({ clip }) => clip),
		...Object.values(heard.steps).flat(),
		...heard.wet,
	]);
	const songs = Object.entries(sung).map(([text, it]) => ({
		...it,
		text,
		name: `${it.clip}-from-${it.from}`,
	}));
	const cutTo = (name: string) => join(out, "clips", `${name}.mp3`);
	const clips = await Promise.all<[string, Clip]>([
		...takes
			.filter(({ name }) => named.has(name))
			.map(async ({ name, file, sound }): Promise<[string, Clip]> => [
				name,
				{
					...(await cut(file, sound, cutTo(name))),
					...(sound.alone && { alone: true as const }),
				},
			]),
		...songs.map(async ({ name, clip, ...part }): Promise<[string, Clip]> => {
			const { file, sound } = takes.find((it) => it.name === clip)!;
			const own = await cutSung(file, sound, part, cutTo(name));
			return [name, { ...own, ...(sound.alone && { alone: true as const }) }];
		}),
		...said.map(async ({ clip, file, voice }): Promise<[string, Clip]> => [
			clip,
			await cutVoice(file, voice, cutTo(clip)),
		]),
	]);
	const all = Object.fromEntries(clips);
	const { steps, wet } = heard;
	// (A work that names its sounds itself says it in more words than a score has. One may name but its voices.)
	const own = trackOf(
		work,
		registered,
		{ clips: all, steps, wet },
		({ name, pace, high, read }) => {
			const clip = clipOf(read, {
				...known(voices, name, "voice"),
				pace,
				high,
			});
			return { name: clip, clip: all[clip]! };
		},
	);
	if (own && (own.deeds.length || Object.keys(own.scenes).length)) return own;
	return {
		...rest,
		deeds,
		clips: all,
		voices: [
			...said.map(({ who, text, clip }) => ({
				...(who && { who }),
				text,
				clip,
			})),
			...songs.map(({ text, name }) => ({ text, clip: name })),
		],
	};
}

async function listening() {
	const rows = await Promise.all(
		takes.map(async ({ file, sound, take }) => {
			const data = Buffer.from(await Bun.file(file).bytes()).toString("base64");
			const called = `${sound.means}${sound.takes > 1 ? ` ${take}` : ""}`;
			return `<li><span>${called}</span><audio controls preload="metadata" src="data:audio/mpeg;base64,${data}"></audio></li>`;
		}),
	);
	return `<!doctype html>
<html lang="ja">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>${title}の音の候補</title>
<style>
body { margin: 0 auto; max-width: 46em; padding: 24px; background: #23262b; color: #e6e4df; font: 15px/1.7 system-ui }
ul { padding: 0; list-style: none }
li { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 16px; padding: 6px 0; border-top: 1px solid #3a3f47 }
span { flex: 1 1 14em }
audio { flex: 1 1 20em; height: 36px }
</style>
<h1>${title}の音の候補（作ったまま。音量はそろえていません）</h1>
<ul>${rows.join("\n")}</ul>
</html>
`;
}

await makeMissing();
const track = await heardWith();
const pages = {
	"play.html": await pageOf(work, root, track),
	"listen.html": await listening(),
};
for (const [name, text] of Object.entries(pages)) {
	await Bun.write(join(out, name), text);
	console.log(join(out, name));
}
