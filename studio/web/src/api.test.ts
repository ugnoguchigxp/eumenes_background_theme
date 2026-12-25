import { afterEach, describe, expect, it, vi } from "bun:test";
import { z } from "zod";
import { ApiResponseFormatError, ApiStatusError, client, read } from "./api";

const health = z.object({ status: z.literal("ok") });
const answering = (response: Response) => {
	const asked = vi.fn(async (_: RequestInfo | URL) => response);
	vi.stubGlobal("fetch", asked);
	return asked;
};

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("api", () => {
	it("asks the API by the types of its routes and reads the answer", async () => {
		const asked = answering(Response.json({ status: "ok" }));
		expect(await read(await client.health.$get(), health)).toEqual({
			status: "ok",
		});
		expect(String(asked.mock.calls[0]![0])).toBe("/api/health");
	});

	it("tells what the API said was wrong", async () => {
		const error = new ApiStatusError(409, {
			message: "Somebody was faster",
		});
		answering(Response.json(error.problem, { status: 409 }));
		await expect(read(await client.health.$get(), health)).rejects.toEqual(
			error,
		);
	});

	it.each([
		[Response.json({}, { status: 500 })],
		[new Response("<html>", { status: 500 })],
	])("tells the status when the API said nothing of it", async (response) => {
		await expect(read(response, health)).rejects.toThrow("Request failed: 500");
	});

	it.each([[Response.json({ status: "odd" })], [new Response("<html>")]])(
		"does not take an answer of another form",
		async (response) => {
			await expect(read(response, health)).rejects.toBeInstanceOf(
				ApiResponseFormatError,
			);
		},
	);

	it("leaves an answer that breaks off as it is", async () => {
		const broken = new Error("Stream failed");
		const body = new ReadableStream({ start: (it) => it.error(broken) });
		await expect(read(new Response(body), health)).rejects.toThrow(
			broken.message,
		);
	});
});
