import { createMiddleware } from "hono/factory";

type Server = { timeout?: (request: Request, seconds: number) => void };

/** Bun ends a connection on which nothing has come for ten seconds. What takes longer to answer is waited for. */
export const patient = createMiddleware(async (c, next) => {
	// (Bun gives its server along with each request. In tests there is none.)
	(c.env as Server | undefined)?.timeout?.(c.req.raw, 0);
	await next();
});
