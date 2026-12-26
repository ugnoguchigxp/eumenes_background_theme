/** Cuts what LARM made to how it is heard in a work, with ffmpeg: as long, as loud and as small as it is to be. */
import { rename } from "node:fs/promises";
import type { Clip } from "../../src/player";
import { secondsOfMp3 } from "./mp3";
import type { Sound } from "./score";

async function run(command: string[], given?: Uint8Array) {
	const ran = Bun.spawn(command, {
		stdin: given ?? "ignore",
		stdout: "pipe",
		stderr: "pipe",
	});
	const [bytes, told] = await Promise.all([
		new Response(ran.stdout).bytes(),
		new Response(ran.stderr).text(),
	]);
	if (await ran.exited)
		throw new Error(`${command[0]}: ${told.trim().slice(-600)}`);
	return { bytes, told };
}
const ffmpeg = (file: string, filter: string, ...args: string[]) =>
	run(
		["ffmpeg", "-hide_banner", "-nostdin", "-y", "-i", file, "-af"].concat(
			filter,
			args,
		),
	);

/** How loud a file is over all of it once it has gone through a filter, in LUFS. */
async function loudness(file: string, filter: string) {
	const { told } = await ffmpeg(file, `${filter},ebur128`, "-f", "null", "-");
	const found = /I:\s+(-?[\d.]+) LUFS(?![\s\S]*I:\s)/.exec(told)?.[1];
	if (found === undefined) throw new Error(`nothing is heard in ${file}`);
	return Number(found);
}

const RATE = 24_000;
/** Of a second: a moment in which it is looked how loud something is. */
const MOMENT = 0.01;
const dB = (it: number) => 20 * Math.log10(Math.max(it, 1e-6));
/**
 * Where a file is loudest and how loud, in dBFS, over two moments and at its peak; and the seconds from which and up
 * to which it is no more than `below` decibels softer than that.
 */
export function heardIn(all: Float32Array, below: number) {
	const long = Math.round(RATE * MOMENT);
	const loud = Array.from({ length: Math.floor(all.length / long) }, (_, i) =>
		Math.sqrt(
			all
				.subarray(i * long, (i + 1) * long)
				.reduce((sum, it) => sum + it * it, 0) / long,
		),
	);
	const pairs = loud.map(
		(it, i) => Math.hypot(it, loud[i + 1] ?? 0) / 2 ** 0.5,
	);
	const loudest = Math.max(...pairs);
	const least = loudest / 10 ** (below / 20);
	return {
		loudest: dB(loudest),
		peak: dB(all.reduce((most, it) => Math.max(most, Math.abs(it)), 0)),
		from: loud.findIndex((it) => it >= least) * MOMENT,
		to: (loud.findLastIndex((it) => it >= least) + 1) * MOMENT,
	};
}
async function heard(file: string, filter: string, below: number) {
	const raw = ["-ac", "1", "-ar", String(RATE), "-f", "f32le", "-"];
	const { bytes } = await ffmpeg(file, filter, ...raw);
	return heardIn(new Float32Array(bytes.buffer), below);
}
async function written(
	file: string,
	out: string,
	filter: string,
	...kind: string[]
): Promise<Clip> {
	await ffmpeg(file, filter, "-c:a", "libmp3lame", ...kind, out);
	const bytes = await Bun.file(out).bytes();
	const seconds = secondsOfMp3(bytes);
	if (seconds === undefined) throw new Error(`nothing is heard in ${out}`);
	return { data: bytes.toBase64(), seconds };
}

/** Seconds of a steady sound that are taken (it comes and goes at its ends), and that its end overlaps its beginning. */
const [FROM, TO, OVER] = [0.4, 28.9, 2.5];
/** The highest peak, in dBFS, and by how much a short crack may be pressed down to it. */
const PEAK = -3;
const PRESSED = 6;
const limit = `alimiter=limit=${(10 ** (PEAK / 20)).toFixed(3)}:level=disabled`;

export async function cut(
	file: string,
	{ loud, goes, above = 40 }: Sound,
	out: string,
): Promise<Clip> {
	const clean = `aresample=48000,highpass=f=${above}`;
	if (typeof goes === "object") {
		const { once } = goes;
		const { loudest, peak, from } = await heard(file, clean, 10);
		const gain = Math.min(loud - loudest, PEAK + PRESSED - peak);
		const away = Math.min(0.5, once / 3);
		const part = `atrim=${from}:${from + once},asetpts=PTS-STARTPTS`;
		const ends = `afade=t=in:d=0.003,afade=t=out:st=${once - away}:d=${away}`;
		const filter = `${clean},${part},volume=${gain.toFixed(2)}dB,${limit},${ends}`;
		return written(file, out, filter, "-b:a", "128k");
	}
	const gain = `volume=${(loud - (await loudness(file, clean))).toFixed(2)}dB`;
	if (goes !== "steady")
		return written(file, out, `${clean},${gain}`, "-b:a", "128k");
	const end = `atrim=${FROM + OVER}:${TO}`;
	const start = `atrim=${FROM}:${FROM + OVER}`;
	const round = `asplit[a][b];[a]${end},asetpts=PTS-STARTPTS[c];[b]${start},asetpts=PTS-STARTPTS[d];[c][d]acrossfade=d=${OVER}:c1=qsin:c2=qsin`;
	const filter = `${clean},${gain},${round}`;
	const clip = await written(file, out, filter, "-b:a", "96k");
	return { ...clip, loops: true };
}

/** What is sung of a song between two of its seconds, as loud as the whole of it is to be. */
export async function cutSung(
	file: string,
	{ loud }: Sound,
	{ from, to }: { from: number; to: number },
	out: string,
): Promise<Clip> {
	const clean = "aresample=48000,highpass=f=40";
	const gain = loud - (await loudness(file, `${clean},atrim=${from}:${to}`));
	const part = `atrim=${from}:${to},asetpts=PTS-STARTPTS`;
	const ends = `afade=t=in:d=0.02,afade=t=out:st=${to - from - 0.2}:d=0.2`;
	const filter = `${clean},${part},volume=${gain.toFixed(2)}dB,${limit},${ends}`;
	return written(file, out, filter, "-b:a", "128k");
}

/** Keeps what LARM said, which is a WAV file, as it is but for that. (What is there is not made again: it is whole.) */
export async function keepVoice(wav: Uint8Array, out: string) {
	const part = `${out}.part`;
	await run(
		"ffmpeg -hide_banner -nostdin -y -i pipe:0 -c:a libmp3lame -b:a 128k -f mp3"
			.split(" ")
			.concat(part),
		wav,
	);
	await rename(part, out);
}

/** Between two phrases it is this still for this long. (Within とって it is still for a shorter time.) */
const STILL = "silencedetect=noise=-38dB:d=0.22";
/** Seconds that a phrase takes at the least, and that are left before and after it. */
const [PHRASE, LEFT] = [0.15, 0.05];
/** From when to when each phrase is said, by what ffmpeg tells of the silence between them. */
export function phrasesOf(told: string, seconds: number) {
	const at = (what: string) =>
		[...told.matchAll(new RegExp(`silence_${what}: (-?[\\d.]+)`, "g"))].map(
			([, it]) => Number(it),
		);
	const until = at("start");
	return [0, ...at("end")]
		.map((from, i) => ({ from, to: until[i] ?? seconds }))
		.filter(({ from, to }) => to - from >= PHRASE);
}
/** A voice phrase by phrase, each a file of its own: whoever hears one alone cannot guess a word by those around it. */
export async function phrasesIn(file: string) {
	const { told } = await ffmpeg(file, STILL, "-f", "null", "-");
	const seconds = secondsOfMp3(await Bun.file(file).bytes());
	if (seconds === undefined) throw new Error(`nothing is heard in ${file}`);
	const all: Uint8Array<ArrayBuffer>[] = [];
	for (const { from, to } of phrasesOf(told, seconds)) {
		const part = `atrim=${Math.max(0, from - LEFT)}:${to + LEFT},asetpts=PTS-STARTPTS,apad=pad_dur=0.3`;
		all.push((await ffmpeg(file, part, "-f", "mp3", "-")).bytes);
	}
	return all;
}

/** How loud a voice is, in LUFS. */
const VOICE = -19;
/** How fast and how high it is, of how it was said (./score.ts). Nothing is left of the silence before and after. */
export async function cutVoice(
	file: string,
	{ pace, high = 1 }: { pace: number; high?: number },
	out: string,
): Promise<Clip> {
	const probe =
		"ffprobe -v error -select_streams a:0 -show_entries stream=sample_rate -of csv=p=0";
	const { bytes } = await run(probe.split(" ").concat(file));
	const rate = Number(new TextDecoder().decode(bytes));
	// (Played faster it is higher, throat and all; then it is given its time back.)
	const other =
		high === 1 ? "" : `asetrate=${Math.round(rate * high)},aresample=48000,`;
	// (It goes no slower than half as fast at once.)
	const slow = pace / high;
	const time = slow < 0.5 ? `0.5,atempo=${slow / 0.5}` : slow;
	const clean = `${other}highpass=f=60,atempo=${time}`;
	const { from, to } = await heard(file, clean, 40);
	const part = `${clean},atrim=${Math.max(0, from - 0.01)}:${to + 0.06},asetpts=PTS-STARTPTS`;
	const gain = VOICE - (await loudness(file, part));
	const filter = `${part},volume=${gain.toFixed(2)}dB,${limit}`;
	return written(file, out, filter, "-ac", "1", "-b:a", "64k");
}
