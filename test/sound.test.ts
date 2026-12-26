import { expect, spyOn, test } from "bun:test";
import { heardIn, phrasesOf } from "../scripts/sound/cut";
import { createLarm, secondsOf } from "../scripts/sound/larm";

/** The first bytes of an MP3 file that says something of itself. */
const mp3 = Uint8Array.of(
	0x49,
	0x44,
	0x33,
	4,
	0,
	0,
	0,
	0,
	0,
	2,
	9,
	9,
	0xff,
	0xfb,
);
const done = {
	id: "music_1",
	audioUrl: "/v1/music/generations/music_1/audio",
	model: "some-model",
	durationSeconds: 3,
};
const wanted = {
	task: "sound-effect",
	prompt: "a stream",
	seconds: 3,
	seed: 7,
} as const;

/** A WAV file of silence: 16 bits, 8000 times a second. */
function wavOf(seconds: number) {
	const wav = new Uint8Array(44 + seconds * 16_000);
	wav.set(new TextEncoder().encode("RIFF"));
	new DataView(wav.buffer).setUint32(28, 16_000, true);
	return wav;
}

/** A LARM that goes through these states, and a list of what it was asked. */
function larmOf(states: object[], instead?: Record<string, Response>) {
	const asked: { what: string; key: string | null; body?: unknown }[] = [];
	const larm = createLarm({
		base: "http://larm.test:1",
		key: "secret",
		pause: 0,
		fetch: async (url, { method, headers, body }) => {
			const what = `${method} ${url.pathname}`;
			asked.push({
				what,
				key: new Headers(headers).get("Authorization"),
				...(body && { body: JSON.parse(body as string) }),
			});
			if (instead?.[what]) return instead[what];
			if (method === "DELETE") return new Response(null, { status: 204 });
			if (method === "POST")
				return Response.json({ jobId: "music_1" }, { status: 202 });
			if (url.pathname.endsWith("/audio")) return new Response(mp3);
			return Response.json(states.shift());
		},
	});
	return { larm, asked };
}

test("a sound is asked for once, waited for, fetched, and taken out of the owner's music", async () => {
	const { larm, asked } = larmOf([
		{ status: "queued" },
		{ status: "generating" },
		{ status: "completed", result: done },
	]);
	expect(await larm.make(wanted)).toEqual({
		bytes: mp3,
		seconds: 3,
		model: "some-model",
	});
	const job = "GET /v1/music/generations/music_1";
	expect(asked.map(({ what }) => what)).toEqual([
		"POST /v1/music/generations",
		job,
		job,
		job,
		`${job}/audio`,
		"DELETE /v1/music/tracks/music_1",
	]);
	expect(asked[0]!.body).toEqual({
		model: "auto",
		task: "sound-effect",
		prompt: "a stream",
		durationSeconds: 3,
		seed: 7,
		outputFormat: "mp3",
	});
	expect(new Set(asked.map(({ key }) => key))).toEqual(
		new Set(["Bearer secret"]),
	);
});

test("what is made is not lost when LARM keeps it as well", async () => {
	const { larm } = larmOf([{ status: "completed", result: done }], {
		"DELETE /v1/music/tracks/music_1": new Response(null, { status: 500 }),
	});
	const warned = spyOn(console, "warn").mockImplementation(() => {});
	try {
		expect((await larm.make(wanted)).bytes).toEqual(mp3);
		expect(warned).toHaveBeenCalledTimes(1);
	} finally {
		warned.mockRestore();
	}
});

test("music is asked for without anybody singing", async () => {
	const { larm, asked } = larmOf([{ status: "completed", result: done }]);
	await larm.make({ ...wanted, task: "music", bpm: 70 });
	expect(asked[0]!.body).toMatchObject({ instrumental: true, bpm: 70 });
	expect(asked[0]!.body).not.toHaveProperty("lyrics");
});

test("music with words is a song that somebody sings", async () => {
	const { larm, asked } = larmOf([{ status: "completed", result: done }]);
	const lyrics = "Tell me where is fancy bred";
	await larm.make({ ...wanted, task: "music", lyrics, language: "en" });
	expect(asked[0]!.body).toMatchObject({
		instrumental: false,
		lyrics,
		language: "en",
	});
});

test("what goes wrong is told, without the key, and not asked for again", async () => {
	const failed = larmOf([{ status: "failed" }]);
	await expect(failed.larm.make(wanted)).rejects.toThrow("the job is failed");
	const full = larmOf([], {
		"POST /v1/music/generations": Response.json(
			{ error: { code: "resource_exhausted", message: "secret" } },
			{ status: 503 },
		),
	});
	await expect(full.larm.make(wanted)).rejects.toThrow(
		/^LARM: 503 resource_exhausted$/,
	);
	expect(full.asked).toHaveLength(1);
});

test("a sound is asked for again while LARM is full, or is being started anew", async () => {
	const answers = [
		() => {
			throw Object.assign(new Error("no way in"), { code: "ECONNREFUSED" });
		},
		() => Response.json({ error: { code: "queue_full" } }, { status: 429 }),
		() => Response.json({ jobId: "music_1" }, { status: 202 }),
		() => Response.json({ status: "completed", result: done }),
		() => new Response(mp3),
		() => new Response(null, { status: 204 }),
	];
	const larm = createLarm({
		base: "http://larm.test:1",
		key: "secret",
		pause: 0,
		fetch: async () => answers.shift()!(),
	});
	expect((await larm.make(wanted)).bytes).toEqual(mp3);
	expect(answers).toHaveLength(0);
});

test("the key goes nowhere but to LARM, and only a sound is taken for one", async () => {
	const away = larmOf([
		{
			status: "completed",
			result: { ...done, audioUrl: "http://elsewhere.test/audio" },
		},
	]);
	await expect(away.larm.make(wanted)).rejects.toThrow("not its own");
	const other = larmOf([{ status: "completed", result: done }], {
		"GET /v1/music/generations/music_1/audio": new Response("<html>"),
	});
	await expect(other.larm.make(wanted)).rejects.toThrow("no MP3 file");
	// (It stays where it is while it is not here.)
	expect(other.asked.some(({ what }) => what.startsWith("DELETE"))).toBe(false);
});

test("LARM is asked who speaks, and says a text at once", async () => {
	const wav = wavOf(0.6);
	const { larm, asked } = larmOf([], {
		"GET /v3/agent-profiles": Response.json({
			profiles: [
				{ providers: [{ capability: "speech.stt", model: "ears" }] },
				{ providers: [{ capability: "speech.tts", model: "mouth" }] },
			],
		}),
		"POST /v1/audio/speech": new Response(wav),
	});
	const model = await larm.speaker();
	expect(await larm.say("まあ", { model, voice: "lady" })).toEqual(wav);
	expect(asked.at(-1)!.body).toEqual({
		model: "mouth",
		voice: "lady",
		input: "まあ",
		response_format: "wav",
	});
});

test("LARM tells who can speak with a model, and is asked again while it has too much to do", async () => {
	const lad = {
		id: "lad",
		display_name: "少年",
		group: "children",
		age: "7〜10歳",
		description: "元気。",
	};
	const answers = [
		Response.json({ error: { code: "queue_full" } }, { status: 429 }),
		Response.json({
			model: "stage voices",
			revision: "1",
			sample_rate: 24_000,
			voices: [{ ...lad, styles: [] }],
		}),
		new Response(null, { status: 503 }),
		new Response(wavOf(0.6)),
		Response.json({ model: "stage voices", revision: "1", voices: [] }),
		new Response(null, { status: 404 }),
	];
	const asked: string[] = [];
	const larm = createLarm({
		base: "http://larm.test:1",
		key: "secret",
		pause: 0,
		fetch: async (url) => {
			asked.push(`${url.pathname}${url.search}`);
			return answers.shift()!;
		},
	});
	const who = await larm.catalog("stage voices");
	expect(who).toEqual({ model: "stage voices", revision: "1", voices: [lad] });
	expect(asked).toEqual(Array(2).fill("/v1/audio/voices?model=stage%20voices"));
	const how = { model: who.model, voice: "lad" };
	expect(secondsOf(await larm.say("まあ", how))).toBeCloseTo(0.6);
	expect(asked).toHaveLength(4);
	await expect(larm.catalog("none")).rejects.toThrow("nobody who speaks");
	await expect(larm.catalog("none")).rejects.toThrow("404");
	expect(answers).toEqual([]);
});

test("a voice that breaks off is asked again, but not for ever", async () => {
	const said: number[] = [];
	const larmThat = (seconds: number[]) =>
		createLarm({
			base: "http://larm.test:1",
			key: "secret",
			fetch: async () => {
				said.push(seconds[0]!);
				return new Response(
					wavOf(seconds.length > 1 ? seconds.shift()! : seconds[0]!),
				);
			},
		});
	const text = "二つで帰るのか。";
	const how = { model: "mouth", voice: "butler" };
	const bytes = await larmThat([0.2, 1.5]).say(text, how);
	expect(secondsOf(bytes)).toBeCloseTo(1.5);
	expect(said).toHaveLength(2);
	await expect(larmThat([0.2]).say(text, how)).rejects.toThrow("breaks off");
	expect(said).toHaveLength(6);
});

test("a sound begins where it is first nearly as loud as it gets, and not with a click before it", () => {
	const all = new Float32Array(24_000);
	all.fill(0.01, 2400, 2640);
	all.fill(0.5, 7200, 12_000);
	const { from, to, loudest, peak } = heardIn(all, 10);
	expect(from).toBeCloseTo(0.3);
	expect(to).toBeCloseTo(0.5);
	expect(loudest).toBeCloseTo(-6.02);
	expect(peak).toBeCloseTo(-6.02);
	expect(heardIn(all, 40).from).toBeCloseTo(0.1);
});

test("a voice falls into its phrases at each pause, and a moment of noise is none", () => {
	const told = `[silencedetect @ 0x1] silence_start: -0.01
[silencedetect @ 0x1] silence_end: 0.2 | silence_duration: 0.21
silence_start: 1.5
silence_end: 1.9 | silence_duration: 0.4
silence_start: 2
silence_end: 2.4 | silence_duration: 0.4`;
	expect(phrasesOf(told, 3)).toEqual([
		{ from: 0.2, to: 1.5 },
		{ from: 2.4, to: 3 },
	]);
	expect(phrasesOf("", 3)).toEqual([{ from: 0, to: 3 }]);
});
