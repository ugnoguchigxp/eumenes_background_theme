import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { askFor, goTo, newWork, someEdits } from "../../shared/schemas/works";
import { HttpError } from "../app/http-error";
import { patient } from "../middleware/patient";
import { preparedAudio } from "../modules/works/episodes";
import { heardBy, pageFor, sizesOf } from "../modules/works/playing";
import type { Voices } from "../modules/sounds/voices";
import { playable, type Works } from "../modules/works/works";
import type { Writer } from "../modules/works/writer";
import { sent, unread } from "./sent";

const LARGEST = 4 * 1024 * 1024;

/** The header that has a browser keep an answer as a file named after the work, whatever its title is made of. */
function namedAfter(title: string, ending: "json" | "html") {
	const name =
		title
			.replace(/[\s\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}\\/:*?"<>|]+/gu, " ")
			.replace(/^[. ]+/, "")
			.trim() || "作品";
	const coded = encodeURIComponent(`${name}.${ending}`).replace(
		/['()*]/g,
		(c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
	);
	return `attachment; filename="work.${ending}"; filename*=UTF-8''${coded}`;
}

export function createWorksRoute(works: Works, writer: Writer, voices: Voices) {
	const route = new Hono()
		.use(async (c, next) => {
			if (c.req.method === "GET") c.header("Cache-Control", "no-store");
			await next();
		})
		.use(
			bodyLimit({
				maxSize: LARGEST,
				onError: () => {
					throw new HttpError(413, "送られた物が大き過ぎます（4 MB まで）。");
				},
			}),
		)
		.get("/", (c) => c.json({ works: works.list() }))
		.post("/", sent(newWork), async (c) =>
			c.json(await works.create(c.req.valid("json").work, "person"), 201),
		)
		.get("/:id", (c) => c.json(works.open(c.req.param("id"))))
		.post("/:id/save", async (c) => c.json(await works.save(c.req.param("id"))))
		.get("/:id/audio", async (c) => {
			const { episode } = works.open(c.req.param("id"));
			return c.json(episode ? ((await preparedAudio(episode)) ?? null) : null);
		})
		.delete("/:id", async (c) => {
			await works.remove(c.req.param("id"));
			return c.body(null, 204);
		})
		.get("/:id/revision", (c) =>
			c.json({ revision: works.revision(c.req.param("id")) }),
		)
		.get("/:id/versions", (c) => c.json(works.versions(c.req.param("id"))))
		.get("/:id/file", (c) => {
			const { work } = works.open(c.req.param("id"));
			return c.body(JSON.stringify(work, null, "\t"), 200, {
				"Content-Type": "application/json; charset=UTF-8",
				"Content-Disposition": namedAfter(work.title, "json"),
			});
		})
		.get("/:id/page", patient, async (c) => {
			const open = works.open(c.req.param("id"));
			const work = playable(open);
			return c.body(await pageFor(work, heardBy(voices, open.episode)), 200, {
				"Content-Type": "text/html; charset=UTF-8",
				"Content-Disposition": namedAfter(work.title, "html"),
			});
		})
		.get("/:id/page/size", patient, async (c) => {
			const open = works.open(c.req.param("id"));
			return c.json(
				await sizesOf(playable(open), heardBy(voices, open.episode)),
			);
		})
		.post("/:id/edits", sent(someEdits), async (c) => {
			const { revision, edits, says, key, played } = c.req.valid("json");
			return c.json(
				await works.edit(c.req.param("id"), revision, edits, {
					by: "person",
					says,
					key,
					played,
				}),
			);
		})
		.post("/:id/head", sent(goTo), async (c) => {
			const { revision, to } = c.req.valid("json");
			return c.json(await works.goTo(c.req.param("id"), revision, to));
		})
		.post("/:id/ask", patient, sent(askFor), async (c) =>
			c.json(
				await writer(c.req.param("id"), c.req.valid("json"), c.req.raw.signal),
			),
		);
	route.onError(unread);
	return route;
}
