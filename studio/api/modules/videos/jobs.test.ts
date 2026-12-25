import { expect, test, vi } from "bun:test";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { captureVideo } from "../../../scripts/capture-video";
import { sample } from "../../../shared/play";
import { createVideos } from "./jobs";

const tools = () => ({
	ffmpeg: "ffmpeg",
	ffprobe: "ffprobe",
});
const input = (key: string) => ({
	key,
	stamp: "shown",
	version: 7,
	work: sample,
	track: undefined,
	orientation: "wide" as const,
});

async function until(check: () => boolean) {
	for (let i = 0; i < 500; i++) {
		if (check()) return;
		await Bun.sleep(10);
	}
	throw new Error("The export did not reach the expected state");
}

test("publishes a finished file and queues another source until the first one is done", async () => {
	const folder = await mkdtemp(join(tmpdir(), "studio-video-job-"));
	const stopping = new AbortController();
	const allow = Promise.withResolvers<void>();
	try {
		const render = vi.fn<typeof captureVideo>(
			async ({ html, output, progress }) => {
				expect(html).toContain('<meta id="capture-mode">');
				progress({ state: "drawing", frames: 0, total: 15 });
				await allow.promise;
				progress({ state: "checking", frames: 15, total: 15 });
				await Bun.write(output, "a finished file");
			},
		);
		const jobs = createVideos(
			join(folder, "studio.sqlite"),
			stopping.signal,
			render,
			tools,
		);
		const first = await jobs.start(input("one"));
		expect(first).toMatchObject({ title: sample.title, version: 7 });
		expect((await jobs.start(input("one"))).id).toBe(first.id);
		await expect(
			jobs.start({ ...input("one"), orientation: "portrait" }),
		).rejects.toThrow("この作品の動画を書き出しています");
		const next = await jobs.start(input("two"));
		const skipped = await jobs.start(input("three"));
		expect(jobs.cancel(skipped.id).state).toBe("canceled");
		await until(() => jobs.get(first.id).state === "drawing");
		expect(jobs.latest("one")?.total).toBe(15);
		expect(jobs.get(next.id).state).toBe("queued");
		await expect(jobs.file(first.id)).rejects.toThrow("完了してから");
		allow.resolve();
		await until(() => jobs.get(next.id).state === "done");
		expect(render).toHaveBeenCalledTimes(2);
		const { file, title } = await jobs.file(first.id);
		expect(await file.text()).toBe("a finished file");
		expect(title).toEndWith("_通常_30fps");
		await until(() => jobs.get(skipped.id).state === "canceled");
		expect(() => jobs.get("another-id")).toThrow("見つかりません");
	} finally {
		allow.resolve();
		stopping.abort();
		await rm(folder, { recursive: true, force: true });
	}
});

test("removes partial files on cancellation and on failure", async () => {
	const folder = await mkdtemp(join(tmpdir(), "studio-video-job-"));
	const stopping = new AbortController();
	const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
	try {
		const jobs = createVideos(
			join(folder, "studio.sqlite"),
			stopping.signal,
			async ({ audio, output, progress, signal }) => {
				await Promise.all([
					Bun.write(audio, "temporary audio"),
					Bun.write(output, "partial video"),
				]);
				progress({ state: "drawing", frames: 1, total: 15 });
				await new Promise<void>((_, reject) => {
					signal.addEventListener("abort", () => reject(signal.reason), {
						once: true,
					});
				});
			},
			tools,
		);
		const one = await jobs.start(input("cancel"));
		await until(() => jobs.get(one.id).state === "drawing");
		jobs.cancel(one.id);
		await until(() => jobs.get(one.id).state === "canceled");
		const faulty = createVideos(
			join(folder, "studio.sqlite"),
			stopping.signal,
			async ({ output, progress }) => {
				await Bun.write(output, "bad file");
				progress({ state: "checking", frames: 15, total: 15 });
				throw new Error("broken stream");
			},
			tools,
		);
		const two = await faulty.start(input("fail"));
		await until(() => faulty.get(two.id).state === "failed");
		expect(faulty.get(two.id).message).toContain("形式の検査");
		await expect(faulty.file(two.id)).rejects.toThrow("完了してから");
		expect(await readdir(join(folder, "exports", "videos"))).toEqual([]);
		const unavailable = createVideos(
			join(folder, "studio.sqlite"),
			stopping.signal,
			undefined,
			() => "Chromium が必要です。",
		);
		expect(await unavailable.problem()).toBe("Chromium が必要です。");
		await expect(unavailable.start(input("cannot"))).rejects.toThrow(
			"Chromium が必要です",
		);
	} finally {
		stopping.abort();
		quiet.mockRestore();
		await rm(folder, { recursive: true, force: true });
	}
});
