/**
 * Has LARM make a sound or a piece of music out of a description, for which a job is asked for once, waited for and
 * fetched; or say a text with one of its voices, or tell what somebody says, which it does at once.
 * Where LARM is and its key come from whoever calls (../sound.ts reads them from the environment). Neither is ever
 * told or written down, and the key goes nowhere but there.
 */
import { isMp3 } from "./mp3";

export type Wanted = {
	task: "sound-effect" | "music";
	prompt: string;
	seconds: number;
	/** The same number makes the same sound again. */
	seed: number;
	bpm?: number;
	/** Music with these words is a song that somebody sings. */
	lyrics?: string;
	/** The language of the words, as "en". */
	language?: string;
};
/** Who says a text. */
export type Said = { model: string; voice: string };
/** The voices of a model, as LARM tells of them: `id` is what one is asked for by, the rest is for people to read. */
export type Catalog = {
	model: string;
	/** Another one, and there may be other voices. */
	revision: string;
	voices: {
		id: string;
		display_name: string;
		group: string;
		age: string;
		description: string;
	}[];
};
/** `bytes` is an MP3 file. */
export type Made = { bytes: Uint8Array; seconds: number; model: string };
type Larm = {
	base: string;
	key: string;
	fetch?: (url: URL, init: RequestInit) => Promise<Response>;
	/** Milliseconds between two looks at a job. */
	pause?: number;
	/** Milliseconds that it is asked again when it has too much to do to say something. */
	busy?: number;
};
type Known = Record<string, unknown>;

/**
 * Milliseconds that one request may take, that a text may until it is said, and that a job may: the first of a kind has
 * its model loaded. (Some models take three times as long to say something as it is long.)
 */
const [REQUEST, SPEECH, JOB] = [30_000, 180_000, 300_000];
/** What is said when nobody is behind an address: LARM is being started anew. */
const SHUT = "ECONNREFUSED";
/** What LARM hears with. */
const LISTENS = "qwen3-asr-1.7b";
const at = (it: unknown, name: string): unknown =>
	typeof it === "object" && it !== null ? (it as Known)[name] : undefined;

/** Seconds of a WAV file. */
export const secondsOf = (wav: Uint8Array) =>
	(wav.length - 44) /
	new DataView(wav.buffer, wav.byteOffset).getUint32(28, true);
/** Seconds that a sign takes at the least: what is shorter breaks off. And how often a text is asked for. */
const [SIGN, TRIES] = [0.07, 4];

export function createLarm({
	base,
	key,
	fetch: ask = fetch,
	pause,
	busy: wait = 600_000,
}: Larm) {
	const home = new URL(base);
	async function request(
		path: string,
		method = "GET",
		body?: unknown,
		patience = REQUEST,
	) {
		const url = new URL(path, home);
		if (url.origin !== home.origin)
			throw new Error("LARM names a place that is not its own");
		const answer = await ask(url, {
			method,
			headers: {
				Authorization: `Bearer ${key}`,
				...(body !== undefined &&
					!(body instanceof FormData) && {
						"Content-Type": "application/json",
					}),
			},
			...(body !== undefined && {
				body: body instanceof FormData ? body : JSON.stringify(body),
			}),
			redirect: "error",
			signal: AbortSignal.timeout(patience),
		});
		if (answer.ok) return answer;
		const why = await answer.json().catch(() => undefined);
		const error = at(why, "error");
		const code = at(error, "code") ?? at(why, "code") ?? error;
		throw new Error(
			`LARM: ${answer.status}${typeof code === "string" ? ` ${code}` : ""}`,
		);
	}

	/** Asks again when LARM has too much to do, or does not answer the door: then it has not begun with what was asked. */
	async function patiently<T>(
		ask: () => Promise<T>,
		long: number,
		full = /^LARM: (429|503)/,
	): Promise<T> {
		const last = performance.now() + long;
		for (;;) {
			try {
				return await ask();
			} catch (why) {
				const busy =
					why instanceof Error &&
					(full.test(why.message) || at(why, "code") === SHUT);
				if (!busy || performance.now() >= last) throw why;
			}
			await Bun.sleep(pause ?? 3000);
		}
	}

	/** (To look twice does no harm.) */
	const looked = (path: string) => patiently(() => request(path), wait);

	/** Never asks twice for what LARM has taken on: a job of which nothing is heard may still be going on. */
	async function make(wanted: Wanted): Promise<Made> {
		const { task, prompt, seconds, seed, bpm, lyrics, language } = wanted;
		const wish = {
			model: "auto",
			task,
			prompt,
			durationSeconds: seconds,
			seed,
			outputFormat: "mp3",
			...(task === "music" && { instrumental: lyrics === undefined }),
			...(lyrics !== undefined && { lyrics }),
			...(language !== undefined && { language }),
			...(bpm !== undefined && { bpm }),
		};
		const asked = await patiently(
			() => request("/v1/music/generations", "POST", wish),
			wait,
			// (With 503 it says that it cannot make this at all.)
			/^LARM: 429/,
		);
		const id = at(await asked.json(), "jobId");
		if (typeof id !== "string") throw new Error("LARM names no job");
		const job = `/v1/music/generations/${encodeURIComponent(id)}`;
		const last = performance.now() + JOB;
		for (;;) {
			const now: unknown = await (await looked(job)).json();
			const status = at(now, "status");
			if (status === "completed") return fetched(at(now, "result"));
			if (status === "failed" || status === "cancelled")
				throw new Error(`LARM: the job is ${status}`);
			if (performance.now() > last) {
				await request(job, "DELETE");
				throw new Error("LARM: the job took too long, and was called off");
			}
			await Bun.sleep(pause ?? 1000);
		}
	}
	async function fetched(result: unknown): Promise<Made> {
		const [id, url, model, seconds] = [
			"id",
			"audioUrl",
			"model",
			"durationSeconds",
		].map((name) => at(result, name));
		if (typeof id !== "string" || typeof url !== "string")
			throw new Error("LARM names no sound");
		const bytes = await (await looked(url)).bytes();
		if (!isMp3(bytes))
			throw new Error("LARM sent something that is no MP3 file");
		// It is kept here from now on, and not among the music that its owner listens to. (What is made is not lost for it.)
		await request(`/v1/music/tracks/${encodeURIComponent(id)}`, "DELETE").catch(
			() => console.warn(`LARM still has the track ${id}`),
		);
		return { bytes, seconds: Number(seconds), model: String(model) };
	}

	/** What LARM speaks with now. */
	async function speaker(): Promise<string> {
		const known: unknown = await (await looked("/v3/agent-profiles")).json();
		const all = (it: unknown, name: string) => {
			const found = at(it, name);
			return Array.isArray(found) ? (found as unknown[]) : [];
		};
		const model = all(known, "profiles")
			.flatMap((profile) => all(profile, "providers"))
			.find((it) => at(it, "capability") === "speech.tts");
		const name = at(model, "model");
		if (typeof name !== "string") throw new Error("LARM has nobody who speaks");
		return name;
	}
	/** Who can speak with a model. */
	async function catalog(model: string): Promise<Catalog> {
		const path = `/v1/audio/voices?model=${encodeURIComponent(model)}`;
		const answer = await looked(path);
		const told: unknown = await answer.json();
		const text = (it: unknown, name: string) => {
			const found = at(it, name);
			if (typeof found !== "string" || !found)
				throw new Error(`LARM tells no ${name} of its voices`);
			return found;
		};
		const all = at(told, "voices");
		if (!Array.isArray(all) || !all.length)
			throw new Error("LARM has nobody who speaks");
		return {
			model: text(told, "model"),
			revision: text(told, "revision"),
			voices: all.map((it: unknown) => ({
				id: text(it, "id"),
				display_name: text(it, "display_name"),
				group: text(it, "group"),
				age: text(it, "age"),
				description: text(it, "description"),
			})),
		};
	}
	/** A WAV file: LARM says nothing in any other way. Some models break off now and then: they are asked again. */
	async function say(text: string, said: Said): Promise<Uint8Array> {
		for (let i = 0; i < TRIES; i++) {
			const bytes = await once(text, said);
			if (secondsOf(bytes) >= [...text].length * SIGN) return bytes;
		}
		throw new Error(`LARM: ${said.voice} breaks off in "${text}"`);
	}
	async function once(
		text: string,
		{ model, voice }: Said,
	): Promise<Uint8Array> {
		const asked = { model, voice, input: text, response_format: "wav" };
		const answer = await patiently(
			() => request("/v1/audio/speech", "POST", asked, SPEECH),
			wait,
		);
		const bytes = await answer.bytes();
		if (new TextDecoder().decode(bytes.subarray(0, 4)) !== "RIFF")
			throw new Error("LARM sent something that is no WAV file");
		return bytes;
	}
	/** What LARM hears somebody say in an MP3 file, in Japanese. It hears one at a time: whoever comes meanwhile waits. */
	async function hear(said: Uint8Array<ArrayBuffer>): Promise<string> {
		const form = new FormData();
		form.set("model", LISTENS);
		form.set("language", "ja");
		form.set("file", new Blob([said], { type: "audio/mpeg" }), "said.mp3");
		const answer = await patiently(
			() => request("/v1/audio/transcriptions", "POST", form),
			JOB,
		);
		return String(at(await answer.json(), "text"));
	}
	return { make, speaker, catalog, say, hear };
}
