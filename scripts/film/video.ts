import { existsSync } from "node:fs";
import { rename, rm } from "node:fs/promises";
const RATE = 48000;
export type VideoTools = { ffmpeg: string; ffprobe: string };

/** Each caller resolves Chromium in its own installation of Playwright. */
export function videoTools(
	executable: string | undefined,
): VideoTools | string {
	const ffmpeg = Bun.which("ffmpeg");
	const ffprobe = Bun.which("ffprobe");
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
function command(ffmpeg: string) {
	return [ffmpeg, "-hide_banner", "-loglevel", "error", "-nostdin", "-n"];
}
function soundInput(audio: string | undefined) {
	return audio
		? [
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
			]
		: [];
}
function mp4(output: string, audio?: string) {
	return [
		...(audio
			? [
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
				]
			: []),
		"-movflags",
		"+faststart",
		"-f",
		"mp4",
		output,
	];
}
function encodeArgs(
	ffmpeg: string,
	{ width, height }: Size,
	audio: string | undefined,
	output: string,
	fps: number,
) {
	return [
		...command(ffmpeg),
		"-f",
		"rawvideo",
		"-pixel_format",
		"rgba",
		"-video_size",
		width + "x" + height,
		"-framerate",
		String(fps),
		"-i",
		"pipe:0",
		...soundInput(audio),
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
		...mp4(output, audio),
	];
}

/** An edit discovers sound only as each shot is opened. Keep its video stream untouched. */
async function addSound(
	ffmpeg: string,
	output: string,
	audio: string,
	signal?: AbortSignal,
) {
	const silent = output + "." + crypto.randomUUID() + ".mp4";
	await rename(output, silent);
	try {
		const mux = Bun.spawn(
			[
				...command(ffmpeg),
				"-i",
				silent,
				...soundInput(audio),
				"-c:v",
				"copy",
				...mp4(output, audio),
			],
			{ stdout: "ignore", stderr: "pipe", signal },
		);
		const [code, message] = await Promise.all([
			mux.exited,
			new Response(mux.stderr).text(),
		]);
		if (code) throw new Error("音を合わせられませんでした。" + message);
	} finally {
		await rm(silent, { force: true });
	}
}

/** Reads the actual file before it can become available for download. */
export async function checkVideo(
	ffprobe: string,
	size: Size,
	frames: number,
	file: string,
	signal?: AbortSignal,
	fps = 30,
	hasSound = true,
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
	const rate = `${fps}/1`;
	const duration = frames / fps;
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
		Math.abs(Number(video.duration) - duration) < 1 / fps &&
		(hasSound
			? audio?.codec_name === "aac" &&
				audio.profile === "LC" &&
				audio.sample_rate === String(RATE) &&
				audio.channel_layout === "stereo" &&
				Number(audio.start_time) === 0 &&
				Math.abs(Number(audio.duration) - duration) < 1 / fps
			: !audio)
	))
		throw new Error("書き出した MP4 の映像・音声の形式が合いません。");
}

/** Read just one frame at a time, and wait for pipe capacity before requesting the next. */
export async function encodeMovie(
	tools: VideoTools,
	size: Size,
	fps: number,
	count: number,
	audio: string | undefined | (() => string | undefined),
	output: string,
	read: (i: number) => Promise<Uint8Array>,
	progress: (n: number) => void,
	signal?: AbortSignal,
) {
	const encoder = Bun.spawn(
		encodeArgs(
			tools.ffmpeg,
			size,
			typeof audio === "string" ? audio : undefined,
			output,
			fps,
		),
		{ stdin: "pipe", stdout: "ignore", stderr: "pipe", signal },
	);
	const error = new Response(encoder.stderr).text();
	try {
		for (let i = 0; i < count; i++) {
			signal?.throwIfAborted();
			const bytes = await read(i);
			if (bytes.length !== size.width * size.height * 4)
				throw new Error("描いたコマの大きさが合いません。");
			encoder.stdin.write(bytes);
			await encoder.stdin.flush();
			progress(i + 1);
		}
		await encoder.stdin.end();
		const [code, details] = await Promise.all([encoder.exited, error]);
		if (code)
			throw new Error("FFmpeg で MP4 を作れませんでした。", { cause: details });
	} finally {
		// FFmpeg can defer SIGTERM indefinitely in a blocking read from an unfinished pipe.
		// At this point a running encoder only owns an incomplete, discarded file.
		if (encoder.exitCode === null) encoder.kill("SIGKILL");
		await encoder.exited;
	}
	const track = typeof audio === "function" ? audio() : audio;
	if (typeof audio === "function" && track)
		await addSound(tools.ffmpeg, output, track, signal);
	await checkVideo(
		tools.ffprobe,
		size,
		count,
		output,
		signal,
		fps,
		Boolean(track),
	);
	const decode = Bun.spawn(
		[
			tools.ffmpeg,
			"-nostdin",
			"-v",
			"error",
			"-xerror",
			"-i",
			output,
			"-f",
			"null",
			"-",
		],
		{ stdout: "ignore", stderr: "pipe", signal },
	);
	const [code, details] = await Promise.all([
		decode.exited,
		new Response(decode.stderr).text(),
	]);
	if (code)
		throw new Error("MP4 を最後まで復号できませんでした。", { cause: details });
}
