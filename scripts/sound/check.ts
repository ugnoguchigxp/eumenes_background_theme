/**
 * Tells how a work is heard, for whoever cannot listen to it, or has changed something. ../sound.ts has made it before.
 *   bun scripts/sound/check.ts <work>              how loud all of it is at once, how far each voice is above the rest,
 *                                                  where nobody speaks for long, and music that is over before its scene.
 *                                                  All of the work is drawn on the way, so that what cannot be is told
 *   bun scripts/sound/check.ts <work> hear [<n>]   has LARM tell what it hears in every voice, from the n-th on
 *   bun scripts/sound/check.ts <work> reads        whether every voice reads its words as they are meant (./reads.ts). LARM
 *                                                  writes 録って even for what is said "rokutte". Of a line that nobody has
 *                                                  said yet it tells which words may be read in two ways
 * It exits with 1 if something is too loud, a voice hard to make out, or a word read otherwise than it is meant. Music may be meant to end early. What is heard otherwise than it is written is
 * for people to judge: a name is often heard as a word like it.
 */
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";
import type { Work } from "../../src/play";
import type { Track } from "../../src/player";
import { musicLeft } from "../../src/player/sound";
import type {} from "../play/page";
import { turn } from "../workshop";
import { differs } from "./hearing";
import { larmHere } from "./neighbour";
import { tellReads } from "./reads";
import { recordingsOf, saidIn } from "./score";
import { scoreOf } from "./score-of";

/** Decibels that a voice is to be above all else that is heard meanwhile. */
const ABOVE = 6;
/** Seconds between two looks at how loud the music is. */
const STEP = 0.05;
/** Seconds between two pictures of the work. */
const LOOK = 0.25;

const root = join(import.meta.dir, "../..");
const [asked = "", way, first = "1"] = process.argv.slice(2);
const { work: file, script, out, heard } = await scoreOf(asked);

/** All that is said, and where it is kept. */
async function voices() {
	const work: Work = script ?? (await Bun.file(join(root, file)).json());
	const kept = join(root, recordingsOf({ work: file, out }), "voices");
	return saidIn(work, heard).map((it) => ({
		...it,
		file: join(kept, `${it.name}.mp3`),
	}));
}

async function hearBack() {
	const larm = await larmHere();
	const all = await voices();
	for (const [i, { who, text, file }] of all.entries()) {
		if (i + 1 < Number(first)) continue;
		const told = differs(text, await larm.hear(await Bun.file(file).bytes()));
		console.log(
			`${told === undefined ? "=" : "≠"} ${i + 1}/${all.length} ${who ?? ""}「${text}」${told === undefined ? "" : `\n    → ${told}`}`,
		);
	}
}

/** Has the page say when what is heard, and puts all of it together as it does. */
async function measured() {
	const leave = await turn("browser", 2);
	const browser = await chromium.launch({
		args: ["--mute-audio", "--use-angle=metal"],
	});
	try {
		const tab = await browser.newPage();
		tab.on("pageerror", ({ message }) => {
			throw new Error(message);
		});
		await tab.goto(pathToFileURL(join(root, out, "play.html")).href);
		await tab.waitForFunction(() => window.play?.shown(), undefined, {
			timeout: 90_000,
		});
		await tab.evaluate((LOOK) => {
			const { show } = window.play!;
			show.clock.stop(performance.now() / 1000);
			show.resize(480, 270, 1);
			for (let at = 0; at < show.clock.seconds(); at += LOOK)
				if (!show.draw(at)) throw new Error(`nothing is seen at ${at} s`);
		}, LOOK);
		const { end, cues, track } = await tab.evaluate(() => ({
			end: window.play!.show.clock.seconds(),
			cues: window.play!.heard!.cues.filter(({ piece = 0 }) => piece === 0),
			track: JSON.parse(document.getElementById("track")!.textContent) as Track,
		}));
		const left = Array.from({ length: Math.ceil(end / STEP) }, (_, i) =>
			musicLeft(track.clips, cues, i * STEP),
		);
		const loud = await tab.evaluate(
			async ({ end, cues, left, STEP }) => {
				const RATE = 24_000;
				const { clips } = JSON.parse(
					document.getElementById("track")!.textContent,
				) as Track;
				const together = async (its: typeof cues, music: boolean) => {
					const context = new OfflineAudioContext(2, end * RATE, RATE);
					const out = context.createGain();
					out.connect(context.destination);
					if (music) out.gain.setValueCurveAtTime(left, 0, left.length * STEP);
					for (const { clip, from, to, loud = 0 } of its) {
						const { data, loops } = clips[clip]!;
						const source = context.createBufferSource();
						source.buffer = await context.decodeAudioData(
							Uint8Array.from(atob(data), (c) => c.charCodeAt(0)).buffer,
						);
						source.loop = !!loops;
						const own = context.createGain();
						own.gain.value = 10 ** (loud / 20);
						source.connect(own).connect(out);
						source.start(from);
						source.stop(to);
					}
					const made = await context.startRendering();
					return [made.getChannelData(0), made.getChannelData(1)] as const;
				};
				const of = (kind: string) => cues.filter((it) => it.kind === kind);
				const [voice, effect, music] = await Promise.all([
					together(of("voice"), false),
					together(of("effect"), false),
					together(of("music"), true),
				]);
				let [most, over, when] = [0, 0, 0];
				for (const side of [0, 1] as const)
					for (const [i, it] of voice[side].entries()) {
						const all = Math.abs(it + effect[side][i]! + music[side][i]!);
						if (all > most) [most, when] = [all, i / RATE];
						if (all > 1) over++;
					}
				const power = (from: number, to: number, at: (i: number) => number) => {
					let sum = 0;
					for (let i = from; i < to; i++) sum += at(i) ** 2;
					return 10 * Math.log10(sum / (to - from) + 1e-12);
				};
				return {
					most: 20 * Math.log10(most),
					when,
					over,
					voices: of("voice").map(({ clip, from, to }) => {
						const [a, b] = [Math.floor(from * RATE), Math.floor(to * RATE)];
						const rest = power(a, b, (i) => effect[0][i]! + music[0][i]!);
						return {
							clip,
							from,
							above: power(a, b, (i) => voice[0][i]!) - rest,
						};
					}),
				};
			},
			{ end, cues, left, STEP },
		);
		return { end, cues, track, ...loud };
	} finally {
		await browser.close();
		leave();
	}
}

async function mixed() {
	const { end, cues, track, most, when, over, voices } = await measured();
	const texts = new Map(track.voices.map(({ clip, text }) => [clip, text]));
	const told = (clip: string) => `「${texts.get(clip)!.slice(0, 18)}`;
	console.log(
		`${end.toFixed(1)} s, at the most ${most.toFixed(1)} dBFS at ${when.toFixed(1)} s, ${over} times too loud`,
	);
	const low = voices.toSorted((a, b) => a.above - b.above);
	console.log("voices above all else, the least first:");
	for (const { clip, from, above } of low.slice(0, 6))
		console.log(
			`  ${above.toFixed(1)} dB at ${from.toFixed(1)} s ${told(clip)}`,
		);
	const spoken = cues
		.filter(({ kind }) => kind === "voice")
		.toSorted((a, b) => a.from - b.from);
	const quiet = spoken
		.slice(1)
		.map(({ from }, i) => ({ from: spoken[i]!.to, long: from - spoken[i]!.to }))
		.toSorted((a, b) => b.long - a.long);
	console.log(
		`nobody speaks for ${quiet
			.slice(0, 4)
			.map(({ from, long }) => `${long.toFixed(1)} s at ${from.toFixed(1)}`)
			.join(", ")}`,
	);
	const short = cues.filter(
		({ kind, clip, from, to }) =>
			kind === "music" &&
			!track.clips[clip]!.loops &&
			from + track.clips[clip]!.seconds < to - 0.1,
	);
	for (const { clip, from, to } of short)
		console.log(
			`${clip} is over before its scene: ${track.clips[clip]!.seconds.toFixed(1)} s for ${(to - from).toFixed(1)}`,
		);
	console.log("what is heard once, and what is said meanwhile:");
	const steps = new Set([
		...Object.values(track.steps).flat(),
		...track.wet,
		...(track.hoofs ?? []),
		...(track.knocks ?? []),
	]);
	for (const { clip, kind, from, to, soft } of cues) {
		if (kind !== "effect" || soft || steps.has(clip)) continue;
		const said = cues.filter(
			(it) => it.kind === "voice" && it.from < to && it.to > from,
		);
		console.log(
			`  ${from.toFixed(1)}–${to.toFixed(1)} ${clip} ${said.map((it) => told(it.clip)).join(" ")}`,
		);
	}
	if (over || low[0]!.above < ABOVE) process.exitCode = 1;
}

if (way === "hear") await hearBack();
else if (way === "reads") {
	if (await tellReads(await voices())) process.exitCode = 1;
} else await mixed();
