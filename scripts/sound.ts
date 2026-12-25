/**
 * Has LARM make the sounds, the music and the voices for a work, and has it played with them.
 *   bun scripts/sound.ts <work>              makes what is not there yet, and writes the pages
 *   bun scripts/sound.ts <work> <name>...    makes these sounds anew, and the rest as above
 * ./sound/scores.ts has the works; what is asked for a work and where it is heard is in its score beside that.
 * play.html is the work as it is heard; listen.html has every sound by itself, as LARM made it. LARM_BASE_URL and
 * LARM_API_TOKEN say where LARM is and what lets one in. ffmpeg cuts the sounds. All goes to verification-reports/sound
 * (not kept by git).
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type { Clip, Track } from "../src/player";
import type { Work } from "../src/play";
import { pageOf } from "./play/build";
import { cut, cutSung, cutVoice } from "./sound/cut";
import { createLarm } from "./sound/larm";
import { eventOf, saidIn, takesOf } from "./sound/score";
import { scores } from "./sound/scores";

const [asked = "", ...anew] = process.argv.slice(2);
if (!Object.hasOwn(scores, asked))
	throw new Error(`name a work: ${Object.keys(scores).join(", ")}`);
const { title, work: file, out: folder, sounds, heard } = scores[asked]!;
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
		file: join(out, `${own}.opus`),
		sound,
		take: i + 1,
		anew: anew.includes(name),
	})),
);
const said = saidIn(work, heard).map((it) => {
	const { pace, ...how } = it.voice;
	const { model, voice, ...more } = how;
	// The same words said in the same way are the same file, in whatever work.
	const key = [voice, it.read, ...(model ? [model] : [])]
		.concat(Object.keys(more).length ? JSON.stringify(more) : [])
		.join(" ");
	const name = `voice-${Bun.hash.xxHash32(key).toString(36)}`;
	return {
		...it,
		name,
		file: join(out, "voices", `${name}.wav`),
		pace,
		how,
	};
});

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
		for (const { read, how, file } of unsaid)
			await Bun.write(
				file,
				await timed(`${how.voice}「${read}」`, () =>
					larm.say(read, { model: usual, ...how }),
				),
			);
	}
	for (const { name, file, sound, take } of missing) {
		const make = async () =>
			(await larm.make({ ...sound, seed: 1000 + take })).bytes;
		await Bun.write(file, await timed(name, make));
	}
}

async function trackOf(): Promise<Track> {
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
	const clipOf = (name: string) => join(out, "clips", `${name}.opus`);
	const clips = await Promise.all<[string, Clip]>([
		...takes
			.filter(({ name }) => named.has(name))
			.map(async ({ name, file, sound }): Promise<[string, Clip]> => [
				name,
				{
					...(await cut(file, sound, clipOf(name))),
					...(sound.alone && { alone: true as const }),
				},
			]),
		...songs.map(async ({ name, clip, ...part }): Promise<[string, Clip]> => {
			const { file, sound } = takes.find((it) => it.name === clip)!;
			const own = await cutSung(file, sound, part, clipOf(name));
			return [name, { ...own, ...(sound.alone && { alone: true as const }) }];
		}),
		...said.map(async ({ name, file, pace }): Promise<[string, Clip]> => [
			name,
			await cutVoice(file, pace, clipOf(name)),
		]),
	]);
	return {
		...rest,
		deeds,
		clips: Object.fromEntries(clips),
		voices: [
			...said.map(({ who, text, name }) => ({
				...(who && { who }),
				text,
				clip: name,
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
			return `<li><span>${called}</span><audio controls preload="metadata" src="data:audio/ogg;base64,${data}"></audio></li>`;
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
const track = await trackOf();
const pages = {
	"play.html": await pageOf(work, root, track),
	"listen.html": await listening(),
};
for (const [name, text] of Object.entries(pages)) {
	await Bun.write(join(out, name), text);
	console.log(join(out, name));
}
