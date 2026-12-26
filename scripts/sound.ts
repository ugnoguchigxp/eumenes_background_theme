/**
 * Has LARM make the sounds, the music and the voices for a work, and has it played with them.
 *   bun scripts/sound.ts <script.json>       has any script said, from choosing the voices to a page that plays it
 *   bun scripts/sound.ts <work>              makes what is not there yet, and writes the pages
 *   bun scripts/sound.ts <work> <name>...    makes these sounds anew, and the rest as above
 * ./sound/scores.ts has the works; what is asked for a work and where it is heard is in its score beside that. A script
 * that has none is heard with its voices, and with the kept sounds that it names itself (./sound/score-of.ts).
 * play.html is the work as it is heard; listen.html has every sound by itself (of a script without a score, every line),
 * as LARM made it. What has been said now
 * is heard back at the end, and told where that is not what is written.
 * LARM_API_TOKEN lets one into LARM; where that is, LARM_BASE_URL says, or the Eumenes beside this (./sound/neighbour.ts).
 * ffmpeg cuts the sounds. What LARM made is part of the work and goes beside its script, where git keeps it
 * (scripts/play/tales/<work>/); the pages and the cuts can be made again, and go to verification-reports/sound (not
 * kept by git). Recordings that the work has no more use for are put there as well, into `unused`.
 */
import { mkdirSync } from "node:fs";
import { copyFile, rename, utimes } from "node:fs/promises";
import { basename, join } from "node:path";
import { stepsIn, trackOf, type Clip, type Track } from "../src/player";
import type { Work } from "../src/play";
import { known } from "../src/play/registered";
import { pageOf } from "./play/build";
import { registered } from "./play/registered";
import { cut, cutSung, cutVoice, keepVoice } from "./sound/cut";
import { differs } from "./sound/hearing";
import { trackFor } from "./sound/kept";
import { larmHere } from "./sound/neighbour";
import { tellReads } from "./sound/reads";
import {
	clipOf,
	eventOf,
	recordingsOf,
	saidIn,
	type Sound,
	takesOf,
} from "./sound/score";
import { scoreOf } from "./sound/score-of";
import { scores } from "./sound/scores";
import { voices } from "./sound/shelf";

const [asked = "", ...anew] = process.argv.slice(2);
const {
	title,
	work: file,
	out: folder,
	sounds,
	heard,
	script,
	chosen = [],
} = await scoreOf(asked);
for (const name of anew)
	if (!Object.hasOwn(sounds, name)) throw new Error(`no such sound: ${name}`);

const root = join(import.meta.dir, "..");
const out = join(root, folder);
const recordings = recordingsOf({ work: file, out: folder });
const kept = join(root, recordings);
for (const each of [join(kept, "voices"), join(out, "clips")])
	mkdirSync(each, { recursive: true });
const work: Work = script ?? (await Bun.file(join(root, file)).json());
// (Before anything is asked of LARM: a sound may be meant for something that is not there.)
const deeds = heard.deeds.map((it) => ({
	...it,
	event: eventOf(work, it.event),
}));

const takes = Object.entries(sounds).flatMap(([name, sound]) =>
	takesOf(name, sound).map((own, i) => ({
		name: own,
		file: join(kept, `${own}.mp3`),
		sound,
		take: i + 1,
		anew: anew.includes(name),
	})),
);
const said = saidIn(work, heard).map((it) => ({
	...it,
	file: join(kept, "voices", `${it.name}.mp3`),
}));

/** All that says what a take comes out as. */
const wordsFor = (
	{ task, prompt, seconds, bpm, lyrics, language }: Sound,
	take: number,
) => JSON.stringify([task, prompt, seconds, bpm, lyrics, language, take]);
/** What the takes among the recordings of a work were made of, by their names. (Its score may ask for something else by now.) */
const wordsIn = (folder: string) => join(root, folder, "asked.json");
async function askedIn(folder: string): Promise<Record<string, string>> {
	const file = Bun.file(wordsIn(folder));
	return (await file.exists()) ? file.json() : {};
}
/** The file of the same take that another work has asked for in the same words. */
async function madeAlready(words: string) {
	for (const score of Object.values(scores)) {
		const other = recordingsOf(score);
		for (const [name, own] of Object.entries(await askedIn(other))) {
			const file = join(root, other, `${name}.mp3`);
			if (own === words && (await Bun.file(file).exists())) return file;
		}
	}
	return undefined;
}
/** One after the other: LARM has other work to do as well. Tells what has been said now. */
async function makeMissing(): Promise<typeof said> {
	const isThere = (file: string) => Bun.file(file).exists();
	const missing = [];
	for (const it of takes)
		if (it.anew || !(await isThere(it.file))) missing.push(it);
	const unsaid = [];
	for (const it of said) if (!(await isThere(it.file))) unsaid.push(it);
	if (!missing.length && !unsaid.length) return [];

	const larm = await larmHere();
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
		for (const [i, { read, voice: own, file }] of unsaid.entries()) {
			const { voice, model = usual } = own;
			const nth = `${i + 1}/${unsaid.length}`;
			const said = await timed(`${nth} ${voice}「${read}」`, () =>
				larm.say(read, { model, voice }),
			);
			await keepVoice(said, file);
		}
	}
	const words = await askedIn(recordings);
	for (const { name, file, sound, take, anew } of missing) {
		const own = wordsFor(sound, take);
		const same = anew ? undefined : await madeAlready(own);
		const make = async () =>
			(await larm.make({ ...sound, seed: 1000 + take })).bytes;
		if (same) await copyFile(same, file);
		else await Bun.write(file, await timed(name, make));
		words[name] = own;
		await Bun.write(
			wordsIn(recordings),
			`${JSON.stringify(words, null, "\t")}\n`,
		);
	}
	return unsaid;
}

/** Has LARM listen to what it has said, for whoever has no time to listen to all of it. */
async function hearBack(lines: typeof said) {
	const larm = await larmHere();
	let other = 0;
	for (const { text, voice, file } of lines) {
		const told = differs(text, await larm.hear(await Bun.file(file).bytes()));
		if (told === undefined) continue;
		other++;
		console.log(`≠ ${voice.voice}「${text}」\n    → ${told}`);
	}
	console.log(
		`${lines.length} heard back, ${other} of them written otherwise (often but in other signs)`,
	);
}

/** Puts aside what was recorded for lines and sounds that the work no longer has, so that git does not gather them. */
async function putAside() {
	const used = new Set([...takes, ...said].map(({ file }) => file));
	const aside = join(out, "unused");
	// (Bun's Glob finds nothing by `{,voices/}*.mp3`.)
	const all = ["*.mp3", "voices/*.mp3"].flatMap((it) => [
		...new Bun.Glob(it).scanSync(kept),
	]);
	for (const each of all) {
		const file = join(kept, each);
		if (used.has(file)) continue;
		mkdirSync(aside, { recursive: true });
		const there = join(aside, basename(file));
		await rename(file, there);
		// (As new as anything made now: the cleaning leaves it alone for a day.)
		await utimes(there, new Date(), new Date());
		console.log(`not used any more: ${each}`);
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
		...(heard.hoofs ?? []),
		...(heard.knocks ?? []),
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
	if (script) return (await trackFor(script, root, async (it) => all[it]))!;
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
		steps: stepsIn(work, steps),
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
	const named = new Map(work.cast.map(({ id, name }) => [id, name || id]));
	const all = [
		...takes.map(({ file, sound, take }) => ({
			file,
			called: `${sound.means}${sound.takes > 1 ? ` ${take}` : ""}`,
		})),
		// (Of a script that is only said, there is nothing else.)
		...(script ? said : []).map(({ file, who, text }) => ({
			file,
			called: `${who ? named.get(who) : "語り"}「${text}」`,
		})),
	];
	const rows = await Promise.all(
		all.map(async ({ file, called }) => {
			const data = Buffer.from(await Bun.file(file).bytes()).toString("base64");
			return `<li><span>${Bun.escapeHTML(called)}</span><audio controls preload="metadata" src="data:audio/mpeg;base64,${data}"></audio></li>`;
		}),
	);
	return `<!doctype html>
<html lang="ja">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>${Bun.escapeHTML(title)}の${script ? "声" : "音の候補"}</title>
<style>
body { margin: 0 auto; max-width: 46em; padding: 24px; background: #23262b; color: #e6e4df; font: 15px/1.7 system-ui }
ul { padding: 0; list-style: none }
li { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 16px; padding: 6px 0; border-top: 1px solid #3a3f47 }
span { flex: 1 1 14em }
audio { flex: 1 1 20em; height: 36px }
</style>
<h1>${Bun.escapeHTML(title)}の${script ? "声" : "音の候補"}（作ったまま。音量はそろえていません）</h1>
<ul>${rows.join("\n")}</ul>
</html>
`;
}

for (const { id, name, voice } of chosen)
	console.log(`${id ? name || id : "(who tells)"}: ${voices[voice]!.label}`);
const now = await makeMissing();
const track = await heardWith();
const pages = {
	"play.html": await pageOf(work, root, track),
	"listen.html": await listening(),
};
for (const [name, text] of Object.entries(pages)) {
	await Bun.write(join(out, name), text);
	console.log(join(out, name));
}
await putAside();
if (now.length) {
	await hearBack(now);
	// (The page is there, and good, even if python3 lacks something here.)
	await tellReads(said, new Set(now.map(({ file }) => file))).catch(
		(why: unknown) =>
			console.log(`nobody has told how they are read: ${String(why)}`),
	);
}
