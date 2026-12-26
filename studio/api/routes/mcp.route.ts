import { createHash, timingSafeEqual } from "node:crypto";
import { Hono } from "hono";
import type { AppEnv } from "../app/env";
import { HttpError } from "../app/http-error";
import { patient } from "../middleware/patient";
import { createMcp } from "../modules/mcp/tools";
import type { Voices } from "../modules/sounds/voices";
import type { Works } from "../modules/works/works";

const digest = (text: string) => createHash("sha256").update(text).digest();

/** Open only to programs that know the token. */
export function createMcpRoute(works: Works, env: AppEnv, voices: Voices) {
	const { mcpToken } = env;
	if (!mcpToken) return new Hono().all("/", (c) => c.notFound());
	const expected = digest(`Bearer ${mcpToken}`);
	let mcp: ReturnType<typeof createMcp> | undefined;
	return new Hono().all("/", patient, async (c) => {
		// (Of one length whatever was sent, so the time it takes to compare them tells nothing.)
		if (
			!timingSafeEqual(digest(c.req.header("authorization") ?? ""), expected)
		) {
			c.header("WWW-Authenticate", "Bearer");
			throw new HttpError(401, "合言葉が違います。");
		}
		mcp ??= createMcp(works, env, voices);
		return (await mcp).fetch(c.req.raw);
	});
}
