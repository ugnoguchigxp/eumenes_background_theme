import { existsSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "bun:test";
import { sample } from "../../shared/play";
import * as playing from "../modules/works/playing";
import { openApp, site } from "../test/app";

const token = "a-token-for-the-tests-of-the-studio";
let app: Awaited<ReturnType<typeof openApp>>;
const logged: string[] = [];

beforeAll(async () => {
	for (const way of ["log", "error"] as const)
		vi.spyOn(console, way).mockImplementation((line) => {
			logged.push(String(line));
		});
	app = await openApp({ MCP_TOKEN: token });
});
afterAll(async () => {
	await app.close();
	vi.restoreAllMocks();
	expect(logged.join("\n")).not.toContain(token);
});

const send = (
	method: string,
	params: object = {},
	headers: Record<string, string> = {},
) =>
	app.request("/mcp", {
		method: "POST",
		headers: {
			Authorization: `Bearer ${token}`,
			"Content-Type": "application/json",
			Accept: "application/json, text/event-stream",
			...headers,
		},
		body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
	});
/** What came back, as one JSON or as an event of a stream. */
async function resultOf(method: string, params?: object) {
	const response = await send(method, params);
	expect(response.status).toBe(200);
	const body = await response.text();
	const { result } = JSON.parse(/^data: (.+)$/m.exec(body)?.[1] ?? body);
	return result;
}
async function call(name: string, args: object = {}) {
	const { content, isError } = await resultOf("tools/call", {
		name,
		arguments: args,
	});
	return { text: content[0].text as string, failed: isError === true };
}
async function done(name: string, args?: object) {
	const { text, failed } = await call(name, args);
	expect(failed, text).toBe(false);
	return JSON.parse(text);
}
async function refused(name: string, args: object) {
	const { text, failed } = await call(name, args);
	expect(failed).toBe(true);
	return JSON.parse(text);
}

describe("/mcp", () => {
	it("is open only to who knows the token, and to no page from elsewhere", async () => {
		const status = async (headers: Record<string, string>) =>
			(await send("ping", {}, headers)).status;
		expect(await status({})).toBe(200);
		for (const Authorization of ["", "Bearer ", `Bearer ${token}x`, token]) {
			const response = await send("ping", {}, { Authorization });
			expect(response.status).toBe(401);
			expect(response.headers.get("WWW-Authenticate")).toBe("Bearer");
			expect(await response.text()).not.toContain(token);
		}
		const { port } = new URL(site);
		for (const Origin of [site, `http://127.0.0.1:${port}`])
			expect(await status({ Origin })).toBe(200);
		for (const Origin of ["http://evil.example", "http://localhost:80", "null"])
			expect(await status({ Origin })).toBe(403);
		expect(await status({ Host: `evil.example:${port}` })).toBe(403);
	});

	it("is not there without a token", async () => {
		const closed = await openApp();
		for (const method of ["GET", "POST"])
			expect((await closed.request("/mcp", { method })).status).toBe(404);
		await closed.close();
	});

	it("says what it is and what it can do, in few words", async () => {
		const { serverInfo, instructions } = await resultOf("initialize", {
			protocolVersion: "2025-06-18",
			capabilities: {},
			clientInfo: { name: "test", version: "1" },
		});
		expect(serverInfo.name).toBe("theater-studio");
		expect(instructions).toContain("list_parts");
		const { tools } = await resultOf("tools/list");
		expect(tools.map(({ name }: { name: string }) => name)).toEqual([
			"list_parts",
			"list_works",
			"read_work",
			"create_work",
			"edit_work",
			"undo_work",
			"export_work",
		]);
		// (Two of them have all twenty things that can happen in a work.)
		expect(JSON.stringify(tools).length).toBeLessThan(17_500);
	});

	it("makes, changes, takes back and exports a work", async () => {
		const parts = await call("list_parts");
		expect(parts.text).toContain("giant-peach");
		const empty = await done("create_work");
		expect(empty).toMatchObject({ revision: 1, faults: [], seconds: 0 });
		expect(
			(await refused("export_work", { id: empty.id })).faults,
		).toHaveLength(1);

		const { id, ...first } = await done("create_work", { work: sample });
		expect(first).toMatchObject({ revision: 1, faults: [] });
		expect(first.seconds).toBeGreaterThan(20);
		expect(first.url).toBe(`${site}/works/${id}/play`);
		expect((await done("list_works")).works[0]).toMatchObject({
			title: sample.title,
			faults: 0,
		});

		const longer = await done("edit_work", {
			id,
			revision: 1,
			edits: [
				{ op: "addEvent", to: "b7", event: { do: "wait", long: "long" } },
			],
			says: "間を足した",
		});
		expect(longer).toMatchObject({ revision: 2, made: ["e12"], faults: [] });
		const broken = await done("edit_work", {
			id,
			revision: 2,
			edits: [{ op: "remove", id: "b2" }],
		});
		expect(broken.faults[0]).toMatchObject({
			of: "e5",
			why: expect.any(String),
		});
		expect(broken.faults[0]).not.toHaveProperty("kind");
		expect(broken.seconds).toBeLessThan(longer.seconds);
		const unfit = await refused("export_work", { id });
		expect(unfit.faults).toEqual(broken.faults);

		const back = await done("undo_work", { id, revision: 3 });
		expect(back).toMatchObject({ revision: 4, faults: [] });
		expect(back.seconds).toBe(longer.seconds);
		const { path } = await done("export_work", { id });
		expect(path).toBe(join(app.folder, "exports", `${id}.html`));
		expect(existsSync(path)).toBe(true);
		expect(await Bun.file(path).text()).toContain("おじいさんと、いっしょに");

		const { versions } = await (
			await app.request(`/api/works/${id}/versions`)
		).json();
		expect(
			versions.map(({ by, says }: Record<string, string>) => [by, says]),
		).toEqual([
			["mcp", ""],
			["mcp", "間を足した"],
			["mcp", ""],
		]);
	}, 30_000);

	it("reads a whole work, or one scene of it", async () => {
		const { id } = await done("create_work", { work: sample });
		const whole = await done("read_work", { id });
		expect(whole).toMatchObject({ revision: 1, faults: [], work: sample });
		const { work } = await done("read_work", { id, scene: "home" });
		expect(work).toEqual({ ...sample, scenes: [sample.scenes[1]!] });
		const { faults } = await refused("read_work", { id, scene: "attic" });
		expect(faults[0].may).toEqual(["river", "home"]);
	});

	it("says why something is not done, so that it can be put right", async () => {
		const { id } = await done("create_work", { work: sample });
		const edits = [{ op: "remove", id: "nobody" }];
		const wrong = await refused("edit_work", { id, revision: 1, edits });
		expect(wrong.faults[0].why).toContain("nobody");
		await done("edit_work", {
			id,
			revision: 1,
			edits: [{ op: "change", set: { title: "先" } }],
		});
		const late = await refused("edit_work", { id, revision: 1, edits });
		expect(late.now).toMatchObject({ revision: 2, work: { title: "先" } });
		const formless = await call("edit_work", {
			id,
			revision: 2,
			edits: [{ op: "addBeat", to: "home", beat: {} }],
		});
		expect(formless.failed).toBe(true);
		expect(formless.text).toContain("events");
		expect((await refused("read_work", { id: "wnothere" })).message).toBe(
			"この作品はありません。",
		);
	});

	it("leaves what has been watched of a work as it is, and writes on what comes after it", async () => {
		const { id } = await done("create_work", { work: sample });
		const played = { scene: "river", beat: "b2" };
		const say = { do: "say", who: "grandmother", text: "おや。" };
		const put = (after: string) => ({
			id,
			revision: 1,
			played,
			edits: [
				{
					op: "addBeat",
					to: "river",
					beat: { events: [say] },
					place: { after },
				},
			],
		});
		const seen = await refused("edit_work", put("b1"));
		expect(seen.faults).toMatchObject([
			{ step: 1, why: expect.stringContaining("has been played") },
		]);
		expect(await done("edit_work", put("b2"))).toMatchObject({
			revision: 2,
			faults: [],
		});
	});

	it("keeps to its log what goes wrong in the studio itself", async () => {
		const { id } = await done("create_work", { work: sample });
		const fails = vi
			.spyOn(playing, "exportWork")
			.mockRejectedValueOnce(new Error("no room on /secret/disk"));
		const { message } = await refused("export_work", { id });
		fails.mockRestore();
		expect(message).toBe("the studio failed");
		expect(logged.join("\n")).toContain("no room on /secret/disk");
	});
});
