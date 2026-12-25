/** Draws an embedded theater page and streams full-size RGBA frames to FFmpeg. No server is needed. */
import type { Browser, Page } from "@playwright/test";
import { open, truncate } from "node:fs/promises";
import {
	pageOf,
	turn,
	encodeMovie,
	videoTools as findTools,
	type VideoTools,
} from "../shared/making";
import type { Track, Work } from "../shared/play";
import { repositoryRoot } from "../shared/root";
import { VIDEO_FPS, type VideoJob } from "../shared/schemas/videos";

const RATE = 48_000;
const SAMPLES_PER_FRAME = RATE / VIDEO_FPS;
const PCM_BATCH = RATE;
const PAGE = "https://theater-capture.invalid/";

export { checkVideo, type VideoTools } from "../shared/making";

export async function videoTools(): Promise<VideoTools | string> {
	const playwright = await import("@playwright/test").catch(() => undefined);
	return findTools(playwright?.chromium.executablePath());
}

type Size = { width: number; height: number };
type Progress = Pick<VideoJob, "state" | "frames" | "total">;

async function saveAudio(
	page: Page,
	file: string,
	samples: number,
	hasSound: boolean,
	signal: AbortSignal,
) {
	if (!hasSound) {
		await Bun.write(file, "");
		await truncate(file, samples * 2 * 4);
		return;
	}
	await page.evaluate((samples) => window.capture!.mix(samples), samples);
	const pcm = await open(file, "wx");
	try {
		for (let start = 0; start < samples; start += PCM_BATCH) {
			signal.throwIfAborted();
			const count = Math.min(PCM_BATCH, samples - start);
			const data = await page.evaluate(
				({ start, count }) => window.capture!.pcm(start, count),
				{ start, count },
			);
			const bytes = Buffer.from(data, "base64");
			if (bytes.length !== count * 2 * 4)
				throw new Error("合成した音声の長さが合いません。");
			await pcm.writeFile(bytes);
		}
	} finally {
		await pcm.close();
	}
}

export async function captureVideo({
	work,
	track,
	size,
	tools,
	audio,
	output,
	signal,
	progress,
}: {
	work: Work;
	track: Track | undefined;
	size: Size;
	tools: VideoTools;
	audio: string;
	output: string;
	signal: AbortSignal;
	progress: (state: Progress) => void;
}) {
	signal.throwIfAborted();
	const html = await pageOf(
		work,
		repositoryRoot(),
		track,
		'<meta id="capture-mode">',
	);
	const leave =
		process.platform === "darwin"
			? await turn("browser", 2, signal)
			: undefined;
	let browser: Browser | undefined;
	const close = () => {
		void browser?.close().catch(() => {});
	};
	signal.addEventListener("abort", close, { once: true });
	try {
		const { chromium } = await import("@playwright/test");
		signal.throwIfAborted();
		browser = await chromium.launch({
			args: [
				"--mute-audio",
				"--use-gl=angle",
				process.platform === "darwin"
					? "--use-angle=metal"
					: "--use-angle=swiftshader",
				"--enable-unsafe-swiftshader",
			],
		});
		signal.throwIfAborted();
		const page = await browser.newPage({
			viewport: size,
			deviceScaleFactor: 1,
		});
		await page.route("**/*", (route) =>
			route.request().url() === PAGE
				? route.fulfill({ contentType: "text/html", body: html })
				: route.abort(),
		);
		await page.goto(PAGE);
		await page.waitForFunction(
			() =>
				window.capture ||
				document
					.querySelector("#wait")
					?.textContent?.includes("描けませんでした"),
			undefined,
			{ timeout: 90_000 },
		);
		const timing = await page.evaluate(() => {
			if (!window.capture) return;
			const { seconds, hasSound } = window.capture;
			return { seconds, hasSound };
		});
		const total = Math.ceil((timing?.seconds ?? 0) * VIDEO_FPS);
		if (!timing || !Number.isSafeInteger(total) || total < 1)
			throw new Error("上演の映像を用意できませんでした。");
		await saveAudio(
			page,
			audio,
			total * SAMPLES_PER_FRAME,
			timing.hasSound,
			signal,
		);
		signal.throwIfAborted();
		progress({ state: "drawing", frames: 0, total });
		await encodeMovie(
			tools,
			size,
			VIDEO_FPS,
			total,
			audio,
			output,
			async (frame) => {
				const rgba = await page.evaluate(
					({ second, width, height }) =>
						window.capture!.frame(second, width, height),
					{ second: frame / VIDEO_FPS, ...size },
				);
				return Buffer.from(rgba, "base64");
			},
			(frames) =>
				progress({
					state: frames === total ? "checking" : "drawing",
					frames,
					total,
				}),
			signal,
		);
	} finally {
		signal.removeEventListener("abort", close);
		try {
			await browser?.close();
		} finally {
			leave?.();
		}
	}
}
