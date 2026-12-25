/** Starts exports from both playback addresses, then checks the downloaded tracks. */
import type { Page } from "@playwright/test";
import type { Work } from "../../shared/play";
import { openWork } from "../../shared/schemas/works";
import { checkVideo, videoTools } from "../../scripts/capture-video";
import { expect, test } from "./studio";

const title = "動画の試験";
const text = "映像と音";
const voice = { name: "older-man-kind" };
const short: Work = {
	format: 2,
	title,
	seed: 17,
	cast: [
		{ id: "actor", name: "役者", person: { seed: 1, age: 40, sex: 1 }, voice },
	],
	props: [],
	sound: { prelude: 0 },
	scenes: [
		{
			id: "reel",
			title: "台の前",
			stage: "old-house",
			time: "day",
			begins: { at: { actor: "table" } },
			beats: [
				{
					id: "line",
					events: [
						{
							id: "says",
							do: "say",
							who: "actor",
							text,
							voice: { after: 0.25 },
						},
					],
				},
			],
		},
	],
};

async function exported(page: Page, kind: "wide" | "portrait", file: string) {
	const link = page.getByRole("link", { name: "動画に書き出す" });
	await expect(link).toBeVisible();
	const position = (await link.boundingBox())!;
	expect(position.y).toBeLessThan(20);
	expect(position.x + position.width).toBeGreaterThan(
		page.viewportSize()!.width - 20,
	);
	await link.click();
	await page
		.getByRole("button", {
			name:
				kind === "wide"
					? "通常（16:9）で書き出す"
					: "ショート（9:16）で書き出す",
		})
		.click();
	await expect(
		page.getByRole("region", { name: "書き出し状況" }),
	).toBeVisible();
	await page.reload();
	const download = page.getByRole("link", { name: "MP4 を保存" });
	await expect(download).toBeVisible({ timeout: 100_000 });
	const received = page.waitForEvent("download");
	await download.click();
	const result = await received;
	expect(result.suggestedFilename()).toContain(
		kind === "wide" ? "通常_30fps.mp4" : "ショート_30fps.mp4",
	);
	await result.saveAs(file);
}

test("exports a work and an episode at 30 fps with the saved audio", async ({
	page,
	answers,
	baseURL,
}) => {
	test.setTimeout(160_000);
	const tools = await videoTools();
	test.skip(typeof tools === "string", String(tools));
	if (typeof tools === "string") return;
	const post = async (path: string, body?: unknown) => {
		const response = await answers(new URL(path, baseURL), {
			method: "POST",
			...(body !== undefined && {
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(body),
			}),
		});
		const value = await response.json();
		expect(response.ok, JSON.stringify(value)).toBe(true);
		return value;
	};
	const { id } = openWork.parse(await post("/api/works", { work: short }));
	const episode = "only-the-name";
	const draft = openWork.parse(await post(`/api/episodes/${episode}/work`));
	await post(`/api/works/${draft.id}/edits`, {
		revision: draft.revision,
		edits: [
			...draft.work.scenes.map(({ id }) => ({ op: "remove", id })),
			...draft.work.cast.map(({ id }) => ({ op: "remove", id, deeds: true })),
			...draft.work.props.map(({ id }) => ({ op: "remove", id, deeds: true })),
			{ op: "change", set: { title, sound: short.sound } },
			{ op: "addCast", person: short.cast[0] },
			{ op: "addScene", scene: short.scenes[0] },
		],
	});
	await page.goto(`/works/${id}/play`);
	await page.getByRole("link", { name: "動画に書き出す" }).click();
	await expect(page.getByText("声が未作成の台詞が1件あります。")).toBeVisible();
	await post("/api/voices/one", { ...voice, pace: 1, high: 1, read: text });

	await page.addInitScript(() => {
		const decode = AudioContext.prototype.decodeAudioData;
		const inspected = new Promise<void>((ready) => {
			document.addEventListener("resume-audio-decoding", () => ready(), {
				once: true,
			});
		});
		AudioContext.prototype.decodeAudioData = function (...args) {
			return inspected.then(() => decode.apply(this, args));
		};
	});
	for (const [kind, path, viewport, size] of [
		[
			"wide",
			`/works/${id}/play`,
			{ width: 1280, height: 720 },
			{ width: 1920, height: 1080 },
		],
		[
			"portrait",
			`/episodes/${episode}`,
			{ width: 390, height: 844 },
			{ width: 1080, height: 1920 },
		],
	] as const) {
		await page.setViewportSize(viewport);
		await page.goto(path);
		await expect(page.getByRole("status")).toHaveText("音声を読み込み中…", {
			timeout: 40_000,
		});
		const bar = page.getByRole("progressbar", { name: "再生の準備" });
		await expect(bar).toBeInViewport({ ratio: 1 });
		await expect(bar).toHaveJSProperty("value", 3);
		await page.evaluate(() =>
			document.dispatchEvent(new Event("resume-audio-decoding")),
		);
		await page.waitForFunction(() => window.play?.heard, undefined, {
			timeout: 40_000,
		});
		await expect(bar).toBeHidden();
		const timeline = await page.evaluate(() => {
			const { clock } = window.play!.show;
			const { cues, sound } = window.play!.heard!;
			const cue = cues.find(({ kind }) => kind === "voice")!;
			const clip = sound.clip(cue.clip)!;
			const first = clip
				.getChannelData(0)
				.findIndex((sample) => Math.abs(sample) > 0.08);
			return {
				frames: Math.ceil(clock.seconds() * 30),
				voice: cue.from + first / clip.sampleRate,
			};
		});
		const output = test.info().outputPath(`${kind}.mp4`);
		await exported(page, kind, output);
		await checkVideo(tools.ffprobe, size, timeline.frames, output);
		const pcm = Bun.spawnSync([
			tools.ffmpeg,
			"-v",
			"error",
			"-i",
			output,
			"-map",
			"0:a:0",
			"-f",
			"f32le",
			"pipe:1",
		]);
		expect(pcm.exitCode).toBe(0);
		const floats = new Float32Array(Uint8Array.from(pcm.stdout).buffer);
		const first = floats.findIndex((sample) => Math.abs(sample) > 0.08);
		expect(first).toBeGreaterThan(0);
		expect(
			Math.abs(Math.floor(first / 2) / 48_000 - timeline.voice),
		).toBeLessThan(1 / 30);
	}
});
