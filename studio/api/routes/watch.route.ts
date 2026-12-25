/** A work to be watched from the studio. */
import { createHash } from "node:crypto";
import { Hono, type Context } from "hono";
import { html } from "hono/html";
import { episodeId } from "../../shared/schemas/episodes";
import { serializeContentSecurityPolicy } from "../app/security-headers";
import { HttpError } from "../app/http-error";
import { patient } from "../middleware/patient";
import type { Voices } from "../modules/sounds/voices";
import {
	episodeDraft,
	listEpisodes,
	openEpisode,
	thumbnailPath,
} from "../modules/works/episodes";
import { pageFor } from "../modules/works/playing";
import {
	watchSource,
	watchStamp,
	type WatchSource,
} from "../modules/works/watching";
import type { Works } from "../modules/works/works";

/** Where it is. Its headers are its own, for all that the page runs is written in it. */
export const isWatch = (path: string) =>
	/^\/(?:works\/[^/]+\/play|episodes\/[^/]+)$/.test(path);

const hashOf = (text: string) =>
	`'sha256-${createHash("sha256").update(text).digest("base64")}'`;
/**
 * Lets run what is written in this page, and nothing else. (A work has no "<" in it there: it can add no script.) Its
 * models are unpacked by WebAssembly that it has with it, which needs leave of its own; no text can be run as a script.
 */
const policyOf = (page: string) =>
	serializeContentSecurityPolicy({
		defaultSrc: ["'none'"],
		baseUri: ["'none'"],
		formAction: ["'none'"],
		frameAncestors: ["'self'"],
		connectSrc: ["data:", "blob:"],
		imgSrc: ["data:", "blob:"],
		scriptSrc: [
			...[
				...page.matchAll(/<script(?: type="module")?>([^]*?)<\/script>/g),
			].map(([, code]) => hashOf(code!)),
			"'wasm-unsafe-eval'",
		],
		styleSrc: ["'unsafe-inline'"],
		workerSrc: ["blob:"],
	});

async function watch(
	c: Context,
	source: WatchSource,
	works: Works,
	voices: Pick<Voices, "track">,
) {
	const opened = await watchSource(source, works, voices);
	const { work, faults, editor } = opened;
	const video = `/videos/${source.kind}/${encodeURIComponent(source.id)}?stamp=${watchStamp(opened)}`;
	const header = await html`<header id="watch-header">
		<div class="watch-title">
			<a href="${editor}">編集画面に戻る</a>
			<a href="/">メニューに戻る</a>
			<h1>${work.title || "（題がありません）"}</h1>
		</div>
		<a class="watch-video" href="${video}">動画に書き出す</a>
	</header>`;
	const page = await pageFor(work, opened.voices, String(header));
	c.header("Cache-Control", "no-store");
	c.header("Content-Security-Policy", policyOf(page));
	// (Of a work with faults the page says what they are.)
	return c.html(page, faults.length ? 409 : 200);
}

export function createEpisodeListRoute(works: Works) {
	return new Hono()
		.get("/", async (c) => {
			c.header("Cache-Control", "no-store");
			return c.json({ episodes: await listEpisodes() });
		})
		.post("/:id/work", async (c) => {
			const id = c.req.param("id");
			const work = await openEpisode(id);
			if (!work) throw new HttpError(404, "このエピソードはありません。");
			return c.json(await works.openEpisode(id, episodeDraft(id, work)));
		})
		.get("/:id/thumbnail", async (c) => {
			const id = c.req.param("id");
			if (!episodeId.safeParse(id).success) return c.notFound();
			const file = Bun.file(thumbnailPath(id));
			if (!(await file.exists())) return c.notFound();
			return c.body(await file.arrayBuffer(), 200, {
				"Cache-Control": "no-store",
				"Content-Type": "image/webp",
			});
		});
}

export function createWatchRoute(works: Works, voices: Voices) {
	return new Hono()
		.get("/works/:id/play", patient, (c) =>
			watch(c, { kind: "works", id: c.req.param("id") }, works, voices),
		)
		.get("/episodes/:id", patient, (c) =>
			watch(c, { kind: "episodes", id: c.req.param("id") }, works, voices),
		);
}
