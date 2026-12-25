/** A work to be watched: the page that is exported, straight from the studio. */
import { createHash } from "node:crypto";
import { Hono } from "hono";
import { serializeContentSecurityPolicy } from "../app/security-headers";
import { patient } from "../middleware/patient";
import { pageFor } from "../modules/works/playing";
import { judgedOf, type Works } from "../modules/works/works";

/** Where it is. Its headers are its own, for all that the page runs is written in it. */
export const isWatch = (path: string) => /^\/works\/[^/]+\/play$/.test(path);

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

export function createWatchRoute(works: Works) {
	return new Hono().get("/:id/play", patient, async (c) => {
		const { work, faults } = judgedOf(works.open(c.req.param("id")));
		const page = await pageFor(work);
		c.header("Cache-Control", "no-store");
		c.header("Content-Security-Policy", policyOf(page));
		// (Of a work with faults the page says what they are.)
		return c.html(page, faults.length ? 409 : 200);
	});
}
