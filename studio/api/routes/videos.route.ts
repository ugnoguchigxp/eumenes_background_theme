import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import {
	videoKind,
	videoRequest,
	type VideoInfo,
} from "../../shared/schemas/videos";
import { HttpError } from "../app/http-error";
import { patient } from "../middleware/patient";
import type { Voices } from "../modules/sounds/voices";
import { videoInput } from "../modules/videos/input";
import type { Videos } from "../modules/videos/jobs";
import type { Works } from "../modules/works/works";
import { namedAfter, sent, unread } from "./sent";

export function createVideoRoute(works: Works, voices: Voices, videos: Videos) {
	async function input(kind: string, id: string) {
		const read = videoKind.safeParse(kind);
		if (!read.success)
			throw new HttpError(404, "書き出す作品が見つかりませんでした。");
		return videoInput(
			{ kind: read.data, id },
			works,
			voices,
			await videos.problem(),
		);
	}
	const route = new Hono()
		.use(async (c, next) => {
			c.header("Cache-Control", "no-store");
			await next();
		})
		.get("/jobs/:job/file", async (c) => {
			const { file, title } = await videos.file(c.req.param("job"));
			return new Response(file, {
				headers: {
					"Content-Type": "video/mp4",
					"Content-Length": String(file.size),
					"Content-Disposition": namedAfter(title, "mp4"),
				},
			});
		})
		.get("/jobs/:job", (c) => c.json(videos.get(c.req.param("job"))))
		.delete("/jobs/:job", (c) => c.json(videos.cancel(c.req.param("job"))))
		.get("/:kind/:id", patient, async (c) => {
			const { info, key } = await input(c.req.param("kind"), c.req.param("id"));
			return c.json({ ...info, job: videos.latest(key) } satisfies VideoInfo);
		})
		.post(
			"/:kind/:id",
			patient,
			bodyLimit({ maxSize: 4096 }),
			sent(videoRequest),
			async (c) => {
				const { stamp, orientation } = c.req.valid("json");
				const { work, track, faults, key, info } = await input(
					c.req.param("kind"),
					c.req.param("id"),
				);
				if (info.stamp !== stamp)
					throw new HttpError(
						409,
						"作品が変わりました。再生画面を開き直してから書き出してください。",
					);
				if (info.problem) throw new HttpError(409, info.problem, { faults });
				return c.json(
					await videos.start({
						work,
						track,
						key,
						stamp,
						orientation,
						version: info.version,
					}),
					202,
				);
			},
		);
	route.onError(unread);
	return route;
}
