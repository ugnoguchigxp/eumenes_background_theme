import { createMiddleware } from "hono/factory";
import { HttpError } from "../app/http-error";

/** What this machine calls itself, with the port of the studio, as browsers write it. */
export const ownHosts = (port: number) =>
	["localhost", "127.0.0.1", "[::1]"].map(
		(name) => new URL(`http://${name}:${port}`).host,
	);

type Server = {
	requestIP?: (request: Request) => { address: string } | null;
};
const isHere = (address: string) =>
	address === "::1" || /^(::ffff:)?127\./.test(address);

/**
 * Answers only who is on this machine, whatever address it listens at, and called it by a name of its own: a page from
 * elsewhere that has its name lead here still says that name. A page that asks says where it is from too, unless it
 * only reads what is its own: the studio's pages alone are answered. (Another port is another place.)
 */
export function createHostGuard(port: number) {
	const own = ownHosts(port);
	const origins = own.map((host) => `http://${host}`);
	return createMiddleware(async (c, next) => {
		// (Bun gives its server along with each request. In tests there is none.)
		const from = (c.env as Server | undefined)?.requestIP?.(c.req.raw);
		if (from && !isHere(from.address))
			throw new HttpError(403, "この番地からは使えません。");
		const origin = c.req.header("origin");
		if (
			!own.includes(c.req.header("host") ?? new URL(c.req.url).host) ||
			(origin !== undefined && !origins.includes(origin))
		)
			throw new HttpError(403, "この番地からは使えません。");
		await next();
	});
}
