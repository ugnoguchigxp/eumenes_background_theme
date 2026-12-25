import fs from "node:fs/promises";
import path from "node:path";
import { serveStatic } from "@hono/bun";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { secureHeaders } from "hono/secure-headers";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import type { DbRuntime } from "../db";
import { createSqliteDbRuntime } from "../db";
import { createHostGuard } from "../middleware/own-host";
import { createRequestLogger } from "../middleware/request-logger";
import { larmOfEumenes } from "../modules/sounds/neighbour";
import {
	createVoices,
	speakerOf,
	type Speak,
	type Voices,
} from "../modules/sounds/voices";
import { createThumbnails, takeThumbnail } from "../modules/works/thumbnails";
import { createVideos } from "../modules/videos/jobs";
import { createWorks, type Works } from "../modules/works/works";
import { createWriter } from "../modules/works/writer";
import { claude, type Ask } from "../../shared/making";
import { createHealthRoute } from "../routes/health.route";
import { createMcpRoute } from "../routes/mcp.route";
import { createSoundsRoute, createVoicesRoute } from "../routes/sounds.route";
import { createVideoRoute } from "../routes/videos.route";
import {
	createEpisodeListRoute,
	createWatchRoute,
	isWatch,
} from "../routes/watch.route";
import { createWorksRoute } from "../routes/works.route";
import { readAppEnv, type AppEnv } from "./env";
import { HttpError } from "./http-error";
import { appContentSecurityPolicy } from "./security-headers";
import {
	createStructuredLogRecord,
	errorLogFields,
	writeStructuredLog,
} from "./structured-log";

export type AppDeps = {
	env: AppEnv;
	dbRuntime: DbRuntime;
	/** Whoever writes on works when the page asks for it. */
	ask: Ask;
	/** Whoever says the lines of works; without them no voices are made. */
	speak?: Speak;
	/** Aborted when the server is to stop: nobody writes on. */
	stopping: AbortController;
};

declare global {
	var __studioRuntime__: Promise<AppDeps> | undefined;
}

export async function createDefaultAppDeps(): Promise<AppDeps> {
	const env = readAppEnv();
	// (What is only for the studio is not for whoever writes.)
	const {
		MCP_TOKEN: _token,
		DATABASE_URL: _works,
		LARM_BASE_URL: _larm,
		LARM_API_TOKEN: _key,
		...others
	} = process.env;
	const { key } = env.larm;
	const cuts = Bun.which("ffmpeg") && Bun.which("ffprobe");
	// (No test asks the real one by itself.)
	const base =
		env.larm.base ??
		(key && cuts && env.nodeEnv !== "test" ? await larmOfEumenes() : undefined);
	return {
		env,
		dbRuntime: createSqliteDbRuntime(env),
		ask: claude("claude-opus-5-6", { env: others }),
		...(base && key && cuts && { speak: speakerOf({ base, key }) }),
		stopping: new AbortController(),
	};
}

export async function getAppRuntime(): Promise<AppDeps> {
	if (!globalThis.__studioRuntime__) {
		globalThis.__studioRuntime__ = createDefaultAppDeps().catch((error) => {
			globalThis.__studioRuntime__ = undefined;
			throw error;
		});
	}
	return globalThis.__studioRuntime__;
}

export function createApiRoutes(deps: AppDeps, works: Works, voices: Voices) {
	const thumbnail = createThumbnails(works, (work) =>
		takeThumbnail(work, deps.stopping.signal),
	);
	return new Hono()
		.route("/health", createHealthRoute())
		.route("/episodes", createEpisodeListRoute(works))
		.route("/sounds", createSoundsRoute(voices))
		.route(
			"/videos",
			createVideoRoute(
				works,
				voices,
				createVideos(deps.env.databaseUrl, deps.stopping.signal),
			),
		)
		.route("/voices", createVoicesRoute(voices))
		.route(
			"/works",
			createWorksRoute(
				works,
				createWriter(works, deps.ask, deps.stopping.signal),
				voices,
				thumbnail,
			),
		);
}

export function createApp(deps: AppDeps) {
	const app = new Hono();
	const distWebRoot = path.resolve(process.env.STUDIO_WEB_ROOT ?? "dist-web");
	const distWebIndex = path.resolve(distWebRoot, "index.html");
	// (It is only ever reached as http://localhost, for which the others mean nothing.)
	const headers = {
		crossOriginOpenerPolicy: false,
		originAgentCluster: false,
		strictTransportSecurity: false,
	} as const;

	app.use("*", createRequestLogger());
	const secured = secureHeaders({
		...headers,
		contentSecurityPolicy: appContentSecurityPolicy,
	});
	// (What says here what may run says it last: to one page, which says it for itself, it does not.)
	const watched = secureHeaders(headers);
	app.use("*", (c, next) =>
		isWatch(c.req.path) ? watched(c, next) : secured(c, next),
	);
	app.use("*", createHostGuard(deps.env.port));

	app.onError(async (error, c) => {
		if (error instanceof HttpError) {
			if (error.status >= 500) {
				writeStructuredLog(
					createStructuredLogRecord("error", "request_error", {
						requestId: c.get("requestId"),
						status: error.status,
						...errorLogFields(error),
					}),
				);
			}
			return c.json(
				{ message: error.message, ...error.details },
				error.status as ContentfulStatusCode,
			);
		}
		if (error instanceof HTTPException) {
			const response = error.getResponse();
			if (response.status >= 500) {
				writeStructuredLog(
					createStructuredLogRecord("error", "request_error", {
						requestId: c.get("requestId"),
						status: response.status,
						...errorLogFields(error),
					}),
				);
			}
			const message =
				(await response
					.clone()
					.text()
					.catch(() => "")) ||
				error.message ||
				response.statusText ||
				"Request failed";
			return c.json(
				{ message },
				error.status as 400 | 401 | 403 | 404 | 409 | 429 | 500,
			);
		}
		writeStructuredLog(
			createStructuredLogRecord("error", "request_error", {
				requestId: c.get("requestId"),
				status: 500,
				...errorLogFields(error),
			}),
		);
		return c.json(
			{
				message:
					"サーバーで思わぬ間違いが起きました。詳しくは、サーバーの記録にあります。",
			},
			500,
		);
	});

	const works = createWorks(deps.dbRuntime.client);
	const voices = createVoices({
		folder: path.join(
			path.dirname(path.resolve(deps.env.databaseUrl)),
			"voices",
		),
		speak: deps.speak,
	});
	app.route("/api", createApiRoutes(deps, works, voices));
	app.route("/mcp", createMcpRoute(works, deps.env, voices));
	app.route("/", createWatchRoute(works, voices));
	app.use("/assets/*", serveStatic({ root: distWebRoot }));
	app.use("/favicon.ico", serveStatic({ root: distWebRoot }));
	app.get("*", async (c) => {
		if (c.req.path.startsWith("/api/")) return c.notFound();
		try {
			return c.html(await fs.readFile(distWebIndex, "utf8"));
		} catch {
			return c.text(
				"Frontend is not built. Run `bun run build:web` or `bun run dev`.",
				404,
			);
		}
	});
	return app;
}

export type AppType = ReturnType<typeof createApiRoutes>;
