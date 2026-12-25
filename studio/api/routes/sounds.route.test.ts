import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "bun:test";
import { linesOf, samples, type Asked, type Work } from "../../shared/play";
import { secondsOfMp3 } from "../../shared/making";
import { speakerOf, type Speak } from "../modules/sounds/voices";
import { openApp } from "../test/app";
import { wavOf } from "../test/tone";

const tale = samples[1]!;
const json = (body: unknown) => ({
	method: "POST",
	headers: { "Content-Type": "application/json" },
	body: JSON.stringify(body),
});
const line: Asked = { name: "lady", pace: 1, high: 1, read: "こんにちは。" };
const lines = linesOf(tale).map(({ asked }) => asked);

let close: (() => Promise<void>) | undefined;
afterEach(async () => {
	await close?.();
	close = undefined;
});
async function open(speak?: Speak) {
	const app = await openApp({}, undefined, speak);
	({ close } = app);
	const find = async (lines: Asked[]) =>
		(await app.request("/api/voices", json({ lines }))).json();
	const one = (asked: unknown) => app.request("/api/voices/one", json(asked));
	return { ...app, find, one };
}

describe("the sounds and voices of works", () => {
	it("has every voice of the peach's play, and none of a line that nobody has said", async () => {
		const { find, request } = await open();
		const { speaks, voices } = await find([...lines, line]);
		expect(speaks).toBe(false);
		expect(voices).toHaveLength(11);
		expect(voices.at(-1)).toBeNull();
		for (const { name, seconds } of voices.slice(0, -1)) {
			expect(seconds).toBeGreaterThan(0.5);
			const answer = await request(`/api/sounds/${name}`);
			expect(answer.headers.get("Content-Type")).toBe("audio/mpeg");
			expect(secondsOfMp3(await answer.bytes())).toBeCloseTo(seconds, 3);
		}
		expect((await request("/api/sounds/river-1")).status).toBe(200);
	});

	it("reads no more than a work could ask for", async () => {
		const { one } = await open();
		const long = await one({ ...line, read: "あ".repeat(500_000) });
		expect(long.status).toBe(413);
		expect((await long.json()).message).toContain("1 MB");
	});

	it("gives nothing away but sounds", async () => {
		const { request, databaseUrl } = await open();
		expect(existsSync(databaseUrl)).toBe(true);
		for (const name of [
			"nobody",
			"..%2Fstudio.sqlite",
			"..%2F..%2F..%2F..%2Fpackage.json",
			"track.json%00",
			"%2Fetc%2Fhosts",
		])
			expect((await request(`/api/sounds/${name}`)).status, name).toBe(404);
	});

	it("makes no voice without anybody who speaks, and none that nobody knows", async () => {
		const { one } = await open();
		expect((await one(line)).status).toBe(503);
		expect((await one({ ...line, name: "nobody" })).status).toBe(422);
		expect((await one({ ...line, read: "" })).status).toBe(422);
	});

	it("has a line said once, cuts the silence round it, and keeps it", async () => {
		const speak = vi.fn<Speak>(async () => wavOf(1.5));
		const { find, one, request, folder } = await open(speak);
		const [a, b] = await Promise.all([one(line), one(line)]);
		expect([a.status, b.status]).toEqual([200, 200]);
		const { name, seconds } = await a.json();
		expect(speak.mock.calls).toEqual([
			["こんにちは。", expect.objectContaining({ voice: "lady" })],
		]);
		expect(seconds).toBeCloseTo(1.57, 1);
		expect(await find([line])).toEqual({
			speaks: true,
			voices: [{ name, seconds }],
		});
		expect((await one(line)).status).toBe(200);
		expect((await one({ ...line, read: "さようなら。" })).status).toBe(200);
		expect(speak).toHaveBeenCalledTimes(2);
		expect(readdirSync(join(folder, "voices"))).toHaveLength(2);
		expect((await request(`/api/sounds/${name}`)).status).toBe(200);
		// (Slower, it is another: as long as that takes.)
		const slow = await (await one({ ...line, pace: 0.75 })).json();
		expect(slow.seconds).toBeCloseTo(2.07, 1);
		// As slow and as high as can be asked for: ffmpeg does that in two steps.
		const slowest = await one({ ...line, pace: 0.6, high: 1.4 });
		expect((await slowest.json()).seconds).toBeCloseTo(2.57, 0);
	});

	it("puts the voices that were made into the page of a work", async () => {
		const { one, request } = await open(async () => wavOf(1));
		const work: Work = structuredClone(tale);
		const [first] = work.scenes[0]!.beats[0]!.events;
		Object.assign(first!, { text: "むかし、川で。" });
		const { id } = await (await request("/api/works", json({ work }))).json();
		const track = async () => {
			const page = await (await request(`/api/works/${id}/page`)).text();
			const [, found] =
				/<script type="application\/json" id="track">([^]*?)<\/script>/.exec(
					page,
				)!;
			return JSON.parse(found!);
		};
		expect((await track()).voices).toHaveLength(9);
		await one(linesOf(work)[0]!.asked);
		const { voices, clips } = await track();
		expect(voices).toHaveLength(10);
		expect(clips[voices[0].clip].data.length).toBeGreaterThan(1000);
	});

	it("tells nobody where LARM is, nor its key, whatever goes wrong", async () => {
		const said: string[] = [];
		const spies = (["log", "error", "warn"] as const).map((level) =>
			vi
				.spyOn(console, level)
				.mockImplementation((...it) => void said.push(it.join(" "))),
		);
		const base = "http://larm.secret.test:47391";
		const refusing = vi
			.spyOn(globalThis, "fetch")
			.mockImplementation((async () => {
				throw new Error(`Unable to connect to ${base} with topsecret`);
			}) as unknown as typeof fetch);
		try {
			const { one, find, request } = await open(
				speakerOf({ base, key: "topsecret", busy: 0 }),
			);
			const { id } = await (
				await request("/api/works", json({ work: tale }))
			).json();
			const answers = [await one(line)];
			expect(answers[0]!.status).toBe(502);
			refusing.mockImplementation((async () =>
				Response.json(
					{ error: `no ${base} topsecret` },
					{ status: 429 },
				)) as unknown as typeof fetch);
			answers.push(await one(line));
			expect(answers[1]!.status).toBe(503);
			expect(await answers[1]!.clone().text()).toContain("混んでいます");
			expect(refusing).toHaveBeenCalledTimes(2);
			said.push(
				...(await Promise.all(answers.map((it) => it.text()))),
				JSON.stringify(await find([line])),
				await (await request(`/api/works/${id}/page`)).text(),
			);
			const all = said.join("\n");
			expect(all.includes('"errorStatus":429')).toBe(true);
			for (const secret of ["larm.secret", "47391", "topsecret"])
				expect(all.includes(secret), secret).toBe(false);
		} finally {
			for (const spy of [...spies, refusing]) spy.mockRestore();
		}
	});
});
