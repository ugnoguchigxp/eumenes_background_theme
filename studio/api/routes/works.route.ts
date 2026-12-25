import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { HTTPException } from "hono/http-exception";
import type { ZodType } from "zod";
import { askFor, goTo, newWork, someEdits } from "../../shared/schemas/works";
import { HttpError } from "../app/http-error";
import { patient } from "../middleware/patient";
import { pageFor, sizesOf } from "../modules/works/playing";
import { formFault, playable, type Works } from "../modules/works/works";
import type { Writer } from "../modules/works/writer";

const LARGEST = 4 * 1024 * 1024;

const sent = <S extends ZodType>(schema: S) =>
	zValidator("json", schema, (result) => {
		if (!result.success)
			throw new HttpError(422, "送られた物の形が合いません。", {
				faults: result.error.issues.map(({ path, message }) =>
					formFault(path.join(".") || "the request", message),
				),
			});
	});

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

export function createWorksRoute(works: Works, writer: Writer) {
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
			const work = playable(works.open(c.req.param("id")));
			return c.body(await pageFor(work), 200, {
				"Content-Type": "text/html; charset=UTF-8",
				"Content-Disposition": namedAfter(work.title, "html"),
			});
		})
		.get("/:id/page/size", patient, async (c) =>
			c.json(await sizesOf(playable(works.open(c.req.param("id"))))),
		)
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
	route.onError((error) => {
		// (The validator throws this of its own when it cannot read the JSON.)
		if (error instanceof HTTPException && error.status === 400)
			throw new HttpError(400, "送られた物を JSON として読めません。");
		throw error;
	});
	return route;
}
