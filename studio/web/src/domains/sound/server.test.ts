import { afterEach, expect, it, vi } from "bun:test";
import { bytesOf, voiceServer } from "./server";

const answering = (response: Response) => {
	const asked = vi.fn(
		async (_: RequestInfo | URL, __?: RequestInit) => response,
	);
	vi.stubGlobal("fetch", asked);
	return () => {
		const [url, init] = asked.mock.calls[0]!;
		return [String(url), init?.body && JSON.parse(String(init.body))];
	};
};
afterEach(() => {
	vi.unstubAllGlobals();
});
const line = { name: "lady", pace: 0.9, high: 1, read: "はい。" };
const voice = { name: "voice-1-0.9", seconds: 1.5 };

it("looks for the voices of many lines at once, and has one made at a time", async () => {
	const found = { speaks: true, voices: [voice, null] };
	const looked = answering(Response.json(found));
	expect(await voiceServer.find([line, line])).toEqual(found);
	expect(looked()).toEqual(["/api/voices", { lines: [line, line] }]);
	const made = answering(Response.json(voice));
	expect(await voiceServer.one(line)).toEqual(voice);
	expect(made()).toEqual(["/api/voices/one", line]);
});

it("reads what is to be heard, or says that it is not there", async () => {
	const asked = answering(new Response(new Uint8Array([79, 103, 103, 83])));
	expect([...(await bytesOf("river-1"))]).toEqual([79, 103, 103, 83]);
	expect(asked()[0]).toBe("/api/sounds/river-1");
	answering(new Response(null, { status: 404 }));
	await expect(bytesOf("river-9")).rejects.toThrow("river-9");
});
