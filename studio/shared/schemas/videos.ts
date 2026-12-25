import { z } from "zod";

export const VIDEO_FPS = 30;
export const videoKind = z.enum(["episodes", "works"]);
export const videoOrientation = z.enum(["wide", "portrait"]);
export type VideoKind = z.infer<typeof videoKind>;
export type VideoOrientation = z.infer<typeof videoOrientation>;

export const videoSizes = {
	wide: { width: 1920, height: 1080 },
	portrait: { width: 1080, height: 1920 },
} as const;

export const videoRequest = z.strictObject({
	orientation: videoOrientation,
	stamp: z.string().regex(/^[a-f0-9]{64}$/),
});

export const videoJob = z.object({
	id: z.uuid(),
	title: z.string(),
	version: z.int().optional(),
	orientation: videoOrientation,
	state: z.enum([
		"queued",
		"preparing",
		"drawing",
		"checking",
		"done",
		"failed",
		"canceled",
	]),
	frames: z.int().nonnegative(),
	total: z.int().nonnegative(),
	message: z.string().optional(),
});
export type VideoJob = z.infer<typeof videoJob>;
export const videoRunning = ({ state }: VideoJob) =>
	state === "queued" ||
	state === "preparing" ||
	state === "drawing" ||
	state === "checking";

export const videoInfo = z.object({
	title: z.string(),
	stamp: z.string(),
	version: z.int().optional(),
	missingVoices: z.int().nonnegative(),
	missingSounds: z.array(z.string()),
	problem: z.string().optional(),
	job: videoJob.optional(),
});
export type VideoInfo = z.infer<typeof videoInfo>;

export const watchPath = (kind: VideoKind, id: string) =>
	`/${kind}/${encodeURIComponent(id)}${kind === "works" ? "/play" : ""}`;
