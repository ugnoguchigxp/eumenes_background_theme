/** Studio video jobs survive navigation. Only a checked MP4 is published to the exports folder. */
import { mkdir, mkdtemp, rename, rmdir, unlink } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import {
	captureVideo,
	videoTools,
	type VideoTools,
} from "../../../scripts/capture-video";
import { pageOf } from "../../../shared/making";
import type { Track, Work } from "../../../shared/play";
import { repositoryRoot } from "../../../shared/root";
import {
	VIDEO_FPS,
	videoRunning,
	videoSizes,
	type VideoJob,
	type VideoOrientation,
} from "../../../shared/schemas/videos";
import { HttpError } from "../../app/http-error";
import {
	createStructuredLogRecord,
	errorLogFields,
	writeStructuredLog,
} from "../../app/structured-log";

type Input = {
	key: string;
	stamp: string;
	version?: number;
	work: Work;
	track: Track | undefined;
	orientation: VideoOrientation;
};
type Job = {
	view: VideoJob;
	stop: AbortController;
	stamp: string;
};

export function createVideos(
	database: string,
	stopping: AbortSignal,
	render = captureVideo,
	check: () => VideoTools | string | Promise<VideoTools | string> = videoTools,
) {
	const folder = join(dirname(resolve(database)), "exports", "videos");
	const saved = (id: string) => join(folder, `${id}.mp4`);
	const all = new Map<string, Job>();
	const last = new Map<string, Job>();
	let tools: Promise<VideoTools | string> | undefined;
	let tail = Promise.resolve();
	const available = () => (tools ??= Promise.resolve(check()));

	async function run(job: Job, input: Input, tools: VideoTools) {
		const { view } = job;
		const signal = AbortSignal.any([job.stop.signal, stopping]);
		const progress: Parameters<typeof captureVideo>[0]["progress"] = (
			state,
		) => {
			if (!signal.aborted) Object.assign(view, state);
		};
		try {
			signal.throwIfAborted();
			view.state = "preparing";
			await mkdir(folder, { recursive: true });
			const work = await mkdtemp(join(folder, ".video-"));
			const output = join(work, "output.part.mp4");
			const audio = join(work, "mix.f32");
			try {
				const html = await pageOf(
					input.work,
					repositoryRoot(),
					input.track,
					'<meta id="capture-mode">',
				);
				signal.throwIfAborted();
				await render({
					html,
					size: videoSizes[view.orientation],
					tools,
					audio,
					output,
					signal,
					progress,
				});
				signal.throwIfAborted();
				await rename(output, saved(view.id));
				view.state = "done";
			} finally {
				for (const name of [audio, output])
					await unlink(name).catch((error: NodeJS.ErrnoException) => {
						if (error.code !== "ENOENT") throw error;
					});
				await rmdir(work);
			}
		} catch (error) {
			if (view.state !== "done") {
				const state = view.state;
				view.state = signal.aborted ? "canceled" : "failed";
				if (!signal.aborted)
					view.message =
						state === "checking"
							? "MP4 の変換または形式の検査に失敗しました。"
							: state === "drawing"
								? "動画のコマを描く途中で失敗しました。"
								: "動画の舞台や音を準備できませんでした。";
			}
			if (!signal.aborted)
				writeStructuredLog(
					createStructuredLogRecord("error", "video_error", {
						jobId: view.id,
						...errorLogFields(error),
					}),
				);
		}
	}

	function open(id: string) {
		const job = all.get(id);
		if (!job)
			throw new HttpError(404, "この動画の書き出しは見つかりませんでした。");
		return job;
	}
	return {
		async problem() {
			const found = await available();
			return typeof found === "string" ? found : undefined;
		},
		latest: (key: string) => last.get(key)?.view,
		async start(input: Input) {
			const found = await available();
			if (typeof found === "string") throw new HttpError(503, found);
			const active = last.get(input.key);
			if (active && videoRunning(active.view)) {
				if (
					active.stamp === input.stamp &&
					active.view.orientation === input.orientation
				)
					return active.view;
				throw new HttpError(
					409,
					"この作品の動画を書き出しています。準備ができたら別の形式も選べます。",
				);
			}
			const id = crypto.randomUUID();
			const view: VideoJob = {
				id,
				title: input.work.title || "作品",
				version: input.version,
				orientation: input.orientation,
				state: "queued",
				frames: 0,
				total: 0,
			};
			const job = {
				view,
				stop: new AbortController(),
				stamp: input.stamp,
			};
			all.set(id, job);
			last.set(input.key, job);
			tail = tail.then(() => run(job, input, found));
			return view;
		},
		get: (id: string) => open(id).view,
		cancel(id: string) {
			const { view, stop } = open(id);
			if (videoRunning(view)) {
				stop.abort();
				if (view.state === "queued") view.state = "canceled";
			}
			return view;
		},
		async file(id: string) {
			const { view } = open(id);
			if (view.state !== "done")
				throw new HttpError(409, "動画の書き出しが完了してから保存できます。");
			const file = Bun.file(saved(id));
			if (!(await file.exists()))
				throw new HttpError(404, "保存した MP4 が見つかりませんでした。");
			return {
				file,
				title: `${view.title}_${view.orientation === "wide" ? "通常" : "ショート"}_${VIDEO_FPS}fps`,
			};
		},
	};
}

export type Videos = ReturnType<typeof createVideos>;
