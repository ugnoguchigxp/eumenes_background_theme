import fs from "node:fs/promises";
import { HTTPException } from "hono/http-exception";
import { beforeEach, describe, expect, it, vi } from "bun:test";
import { HttpError } from "./http-error";

vi.mock("../db", () => ({
	createSqliteDbRuntime: vi.fn().mockReturnValue({
		client: { read: {}, write: { execute: vi.fn(), close: vi.fn() } },
		close: vi.fn(),
	}),
}));

vi.mock("./env", () => ({
	readAppEnv: vi.fn().mockReturnValue({
		nodeEnv: "test",
		host: "127.0.0.1",
		port: 5173,
		databaseUrl: "mock.db",
		larm: {},
	}),
}));

const { createApp, getAppRuntime } = await import("./hono");
const app = createApp(await getAppRuntime());
app.post("/api/test-app-error", () => {
	throw new HttpError(400, "Bad request");
});
app.post("/api/test-app-error-500", () => {
	throw new HttpError(500, "Persisted write failed");
});
app.post("/api/test-http-error", () => {
	throw new HTTPException(409, { message: "Conflict" });
});
app.post("/api/test-http-error-500", () => {
	throw new HTTPException(500, { message: "Upstream failed" });
});
app.post("/api/test-http-error-status-text", () => {
	throw new HTTPException(500, {
		res: new Response(null, {
			status: 500,
			statusText: "Upstream unavailable",
		}),
	});
});
app.post("/api/test-error", () => {
	throw new Error("Broken");
});

describe("hono app", () => {
	beforeEach(() => vi.restoreAllMocks());

	it("serves health with security headers", async () => {
		const response = await app.request("http://localhost:5173/api/health");
		expect(response.status).toBe(200);
		expect(response.headers.get("Content-Security-Policy")).toContain(
			"default-src 'self'",
		);
		// (Else the pictures of a model would not be read, and nobody would be told.)
		expect(response.headers.get("Content-Security-Policy")).toContain(
			"connect-src 'self' blob:;",
		);
	});

	it("answers only who calls this machine by a name of its own", async () => {
		const status = async (url: string, host?: string) =>
			(await app.request(url, host === undefined ? {} : { headers: { host } }))
				.status;
		const health = "http://localhost:5173/api/health";
		for (const host of ["localhost:5173", "127.0.0.1:5173", "[::1]:5173"]) {
			expect(await status(`http://${host}/api/health`)).toBe(200);
			expect(await status("http://evil.example/api/health", host)).toBe(200);
		}
		for (const host of [
			"evil.example",
			"evil.example:5173",
			"localhost",
			"localhost:5174",
			"localhost.evil.example:5173",
			"",
		])
			expect(await status(health, host)).toBe(403);
		for (const path of ["/", "/assets/main.js", "/favicon.ico", "/mcp"])
			expect(await status(`http://evil.example:5173${path}`)).toBe(403);
	});

	it("answers nobody on another machine, whatever they call this one", async () => {
		const from = async (address: string) => {
			const requestIP = () => ({ address });
			const url = "http://localhost:5173/api/health";
			return (await app.request(url, {}, { requestIP })).status;
		};
		for (const here of ["127.0.0.1", "::1", "::ffff:127.0.0.1"])
			expect(await from(here)).toBe(200);
		for (const other of ["203.0.113.9", "::ffff:203.0.113.9", "2001:db8::1"])
			expect(await from(other)).toBe(403);
	});

	it("reuses runtime dependencies", async () => {
		expect(await getAppRuntime()).toBe(await getAppRuntime());
	});

	it("retries runtime initialization after the first attempt fails", async () => {
		const { createSqliteDbRuntime } = await import("../db");
		const previous = globalThis.__studioRuntime__;
		globalThis.__studioRuntime__ = undefined;
		vi.mocked(createSqliteDbRuntime).mockImplementationOnce(() => {
			throw new Error("Database unavailable");
		});
		try {
			await expect(getAppRuntime()).rejects.toThrow("Database unavailable");
			const runtime = await getAppRuntime();
			expect(await getAppRuntime()).toBe(runtime);
		} finally {
			globalThis.__studioRuntime__ = previous;
		}
	});

	it("answers only the pages of its own port", async () => {
		const app = createApp({
			...(await getAppRuntime()),
			env: { ...(await getAppRuntime()).env, port: 5180 },
		});
		const status = async (method: string, Origin?: string) =>
			(
				await app.request("http://localhost:5180/api/health", {
					method,
					headers: {
						"Content-Type": "application/json",
						...(Origin !== undefined && { Origin }),
					},
				})
			).status;
		for (const own of [
			undefined,
			"http://localhost:5180",
			"http://127.0.0.1:5180",
		]) {
			expect(await status("GET", own)).toBe(200);
			expect(await status("POST", own)).toBe(404);
		}
		// (What runs at the usual port may be anything, once the studio is at another.)
		for (const other of [
			"http://localhost:5173",
			"https://localhost:5180",
			"http://evil.example",
			"null",
			"",
		])
			for (const method of ["GET", "POST", "OPTIONS"])
				expect(await status(method, other)).toBe(403);
	});

	it("serves the frontend and reports a missing build", async () => {
		vi.spyOn(fs, "readFile").mockResolvedValueOnce("<html>studio</html>");
		expect(await (await app.request("http://localhost:5173/")).text()).toBe(
			"<html>studio</html>",
		);
		vi.spyOn(fs, "readFile").mockRejectedValueOnce(new Error("missing"));
		expect(
			(await app.request("http://localhost:5173/missing-build")).status,
		).toBe(404);
	});

	it("rejects unknown API paths", async () => {
		expect(
			(await app.request("http://localhost:5173/api/missing")).status,
		).toBe(404);
	});

	it("handles application, Hono, and generic errors", async () => {
		const request = (path: string) =>
			app.request(`http://localhost:5173${path}`, {
				method: "POST",
				headers: { Origin: "http://localhost:5173" },
			});
		const applicationError = await request("/api/test-app-error");
		expect(applicationError.status).toBe(400);
		expect(await applicationError.json()).toEqual({ message: "Bad request" });
		expect((await request("/api/test-http-error")).status).toBe(409);
		const generic = await request("/api/test-error");
		expect(generic.status).toBe(500);
		expect(JSON.stringify(await generic.json())).not.toContain("Broken");
	});

	it("uses the exception message when reading its body fails", async () => {
		const composedApp = createApp(await getAppRuntime());
		composedApp.post("/api/unreadable", () => {
			const body = new ReadableStream({
				start: (controller) => controller.error(new Error("Stream failed")),
			});
			throw new HTTPException(409, {
				message: "Conflict",
				res: new Response(body, { status: 409 }),
			});
		});
		const response = await composedApp.request(
			"http://localhost:5173/api/unreadable",
			{ method: "POST", headers: { Origin: "http://localhost:5173" } },
		);
		expect(response.status).toBe(409);
		expect(await response.json()).toEqual({ message: "Conflict" });
	});

	it("logs server errors while preserving their public messages", async () => {
		const consoleError = vi
			.spyOn(console, "error")
			.mockImplementation(() => {});
		const request = (path: string) =>
			app.request(`http://localhost:5173${path}`, {
				method: "POST",
				headers: { Origin: "http://localhost:5173" },
			});

		try {
			const appError = await request("/api/test-app-error-500");
			expect(appError.status).toBe(500);
			expect(await appError.json()).toEqual({
				message: "Persisted write failed",
			});

			const httpError = await request("/api/test-http-error-500");
			expect(httpError.status).toBe(500);
			expect(await httpError.json()).toEqual({ message: "Upstream failed" });

			const statusTextError = await request("/api/test-http-error-status-text");
			expect(statusTextError.status).toBe(500);
			expect(await statusTextError.json()).toEqual({
				message: "Request failed",
			});
			expect(consoleError).toHaveBeenCalled();
		} finally {
			consoleError.mockRestore();
		}
	});
});
