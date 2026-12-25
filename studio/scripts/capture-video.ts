/** Draws an embedded theater page and streams full-size RGBA frames to FFmpeg. No server is needed. */
import type { Browser, Page } from "@playwright/test";
import { existsSync } from "node:fs";
import { open, truncate } from "node:fs/promises";
import { pageOf, turn } from "../shared/making";
import type { Track, Work } from "../shared/play";
import { repositoryRoot } from "../shared/root";
import { VIDEO_FPS, type VideoJob } from "../shared/schemas/videos";

const RATE = 48_000;
const SAMPLES_PER_FRAME = RATE / VIDEO_FPS;
const PCM_BATCH = RATE;
const PAGE = "https://theater-capture.invalid/";

export type VideoTools = { ffmpeg: string; ffprobe: string };

export async function videoTools(): Promise<VideoTools | string> {
	const ffmpeg = Bun.which("ffmpeg");
	const ffprobe = Bun.which("ffprobe");
	const playwright = await import("@playwright/test").catch(() => undefined);
	const executable = playwright?.chromium.executablePath();
	const missing = [
		!ffmpeg && "FFmpeg",
		!ffprobe && "ffprobe",
		(!executable || !existsSync(executable)) && "Chromium",
	].filter(Boolean);
	if (missing.length)
		return `動画を書き出すには ${missing.join("、")} が必要です。`;
	const encoders = Bun.spawnSync([ffmpeg!, "-hide_banner", "-encoders"], {
		stderr: "ignore",
	});
	if (
		!encoders.success ||
		!/\blibx264\b/.test(encoders.stdout.toString()) ||
		!/\baac\b/.test(encoders.stdout.toString())
	)
		return "動画を書き出すには H.264（libx264）と AAC を使える FFmpeg が必要です。";
	return { ffmpeg: ffmpeg!, ffprobe: ffprobe! };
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

export function encodeArgs(
	ffmpeg: string,
	{ width, height }: Size,
	audio: string,
	output: string,
) {
	return [
		ffmpeg,
		"-hide_banner",
		"-loglevel",
		"error",
		"-nostdin",
		"-n",
		"-f",
		"rawvideo",
		"-pixel_format",
		"rgba",
		"-video_size",
		`${width}x${height}`,
		"-framerate",
		String(VIDEO_FPS),
		"-i",
		"pipe:0",
		"-f",
		"f32le",
		"-ar",
		String(RATE),
		"-ac",
		"2",
		"-i",
		audio,
		"-map",
		"0:v:0",
		"-map",
		"1:a:0",
		"-vf",
		"setsar=1,setfield=prog",
		"-fps_mode",
		"cfr",
		"-c:v",
		"libx264",
		"-profile:v",
		"high",
		"-pix_fmt",
		"yuv420p",
		"-preset",
		"medium",
		"-crf",
		"18",
		"-c:a",
		"aac",
		"-profile:a",
		"aac_low",
		"-ar",
		String(RATE),
		"-ac",
		"2",
		"-b:a",
		"384k",
		"-movflags",
		"+faststart",
		"-f",
		"mp4",
		output,
	];
}

/** Reads the actual file before it can become available for download. */
export async function checkVideo(
	ffprobe: string,
	size: Size,
	frames: number,
	file: string,
	signal?: AbortSignal,
) {
	const probe = Bun.spawn(
		[
			ffprobe,
			"-v",
			"error",
			"-show_streams",
			"-show_format",
			"-of",
			"json",
			file,
		],
		{
			stdout: "pipe",
			stderr: "ignore",
			signal,
		},
	);
	const [data, code] = await Promise.all([
		new Response(probe.stdout).text(),
		probe.exited,
	]);
	if (code) throw new Error("MP4 を読み直せませんでした。");
	const {
		streams: [video, audio, extra],
		format,
	} = JSON.parse(data);
	const rate = `${VIDEO_FPS}/1`;
	const duration = frames / VIDEO_FPS;
	if (!(
		format.format_name.split(",").includes("mp4") &&
		!extra &&
		video?.codec_name === "h264" &&
		video.profile === "High" &&
		video.field_order === "progressive" &&
		video.pix_fmt === "yuv420p" &&
		video.sample_aspect_ratio === "1:1" &&
		video.width === size.width &&
		video.height === size.height &&
		video.avg_frame_rate === rate &&
		video.r_frame_rate === rate &&
		Number(video.nb_frames) === frames &&
		Number(video.start_time) === 0 &&
		Math.abs(Number(video.duration) - duration) < 1 / VIDEO_FPS &&
		audio?.codec_name === "aac" &&
		audio.profile === "LC" &&
		audio.sample_rate === String(RATE) &&
		audio.channel_layout === "stereo" &&
		Number(audio.start_time) === 0 &&
		Math.abs(Number(audio.duration) - duration) < 1 / VIDEO_FPS
	))
		throw new Error("書き出した MP4 の映像・音声の形式が合いません。");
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
		const encoder = Bun.spawn(encodeArgs(tools.ffmpeg, size, audio, output), {
			stdin: "pipe",
			stdout: "ignore",
			stderr: "pipe",
			signal,
		});
		const error = new Response(encoder.stderr).text();
		try {
			progress({ state: "drawing", frames: 0, total });
			for (let frame = 0; frame < total; frame++) {
				signal.throwIfAborted();
				const rgba = await page.evaluate(
					({ second, width, height }) =>
						window.capture!.frame(second, width, height),
					{ second: frame / VIDEO_FPS, ...size },
				);
				const bytes = Buffer.from(rgba, "base64");
				if (bytes.length !== size.width * size.height * 4)
					throw new Error("描いたコマの大きさが合いません。");
				encoder.stdin.write(bytes);
				await encoder.stdin.flush();
				progress({ state: "drawing", frames: frame + 1, total });
			}
			progress({ state: "checking", frames: total, total });
			await encoder.stdin.end();
			const [code, details] = await Promise.all([encoder.exited, error]);
			if (code)
				throw new Error("FFmpeg で MP4 を作れませんでした。", {
					cause: details,
				});
		} finally {
			if (encoder.exitCode === null) encoder.kill();
			await encoder.exited;
		}
		await checkVideo(tools.ffprobe, size, total, output, signal);
	} finally {
		signal.removeEventListener("abort", close);
		try {
			await browser?.close();
		} finally {
			leave?.();
		}
	}
}
