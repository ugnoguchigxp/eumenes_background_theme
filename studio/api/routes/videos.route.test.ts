import { afterAll, beforeAll, expect, test, vi } from "bun:test";
import { Hono } from "hono";
import { emptyWork, sample } from "../../shared/play";
import { videoInfo, videoJob } from "../../shared/schemas/videos";
import { openWork } from "../../shared/schemas/works";
import { createVoices } from "../modules/sounds/voices";
import { createVideos } from "../modules/videos/jobs";
import { createWorks } from "../modules/works/works";
import { openApp, site } from "../test/app";
import { createVideoRoute } from "./videos.route";

let app: Awaited<ReturnType<typeof openApp>>;
beforeAll(async () => {
	vi.spyOn(console, "log").mockImplementation(() => {});
	app = await openApp();
});
afterAll(async () => {
	await app.close();
	vi.restoreAllMocks();
});

const post = (path: string, content: unknown) =>
	app.request(path, {
		method: "POST",
		headers: { "Content-Type": "application/json", Origin: site },
		body: JSON.stringify(content),
	});

test("uses the same script stamp as Watch and rejects a stale or invalid request", async () => {
	const { id, revision } = openWork.parse(
		await (await post("/api/works", { work: sample })).json(),
	);
	const path = `/api/videos/works/${id}`;
	const info = videoInfo.parse(await (await app.request(path)).json());
	const html = await (await app.request(`/works/${id}/play`)).text();
	expect(html).toContain(`/videos/works/${id}?stamp=${info.stamp}`);
	await post(`/api/works/${id}/edits`, {
		revision,
		edits: [{ op: "change", set: { title: "もう一つの版" } }],
	});
	const stale = await post(path, { orientation: "wide", stamp: info.stamp });
	expect(stale.status).toBe(409);
	expect(await stale.json()).toMatchObject({
		message: expect.stringContaining("開き直して"),
	});
	expect(
		(await post(path, { orientation: "square", stamp: info.stamp })).status,
	).toBe(422);
	expect((await app.request("/api/videos/films/something")).status).toBe(404);
	expect((await app.request("/api/videos/jobs/unknown/file")).status).toBe(404);
}, 15_000);

test("opens the episode source and explains an empty work before accepting an export", async () => {
	const episode = await app.request("/api/videos/episodes/only-the-name");
	expect(episode.status).toBe(200);
	const { title } = videoInfo.parse(await episode.json());
	expect(title).toBe("五日間の恋（ロミオとジュリエット）");
	const { id } = openWork.parse(
		await (await post("/api/works", { work: emptyWork() })).json(),
	);
	const url = `/api/videos/works/${id}`;
	const empty = videoInfo.parse(await (await app.request(url)).json());
	expect(empty.problem).toBe("書き出す場面がありません。");
	expect(
		(await post(url, { orientation: "portrait", stamp: empty.stamp })).status,
	).toBe(409);
}, 15_000);

test("accepts a video job and serves the checked file as an attachment", async () => {
	const { id } = openWork.parse(
		await (await post("/api/works", { work: sample })).json(),
	);
	const controller = new AbortController();
	try {
		const jobs = createVideos(
			app.databaseUrl,
			controller.signal,
			async ({ output }) => {
				await Bun.write(output, "the checked video");
			},
			() => ({ ffmpeg: "ffmpeg", ffprobe: "ffprobe" }),
		);
		const route = new Hono().route(
			"/",
			createVideoRoute(
				createWorks(app.dbRuntime.client),
				createVoices({ folder: app.folder, speak: undefined }),
				jobs,
			),
		);
		const { stamp } = videoInfo.parse(
			await (await route.request(`/works/${id}`)).json(),
		);
		const started = await route.request(`/works/${id}`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ stamp, orientation: "portrait" }),
		});
		expect(started.status).toBe(202);
		const { id: job } = videoJob.parse(await started.json());
		for (let i = 0; i < 500 && jobs.get(job).state !== "done"; i++)
			await Bun.sleep(10);
		const status = await route.request(`/jobs/${job}`);
		expect(videoJob.parse(await status.json()).state).toBe("done");
		const download = await route.request(`/jobs/${job}/file`);
		expect(download.headers.get("Content-Type")).toBe("video/mp4");
		expect(download.headers.get("Content-Disposition")).toContain(
			encodeURIComponent("桃を拾う_ショート_30fps.mp4"),
		);
		expect(await download.text()).toBe("the checked video");
	} finally {
		controller.abort();
	}
}, 15_000);
