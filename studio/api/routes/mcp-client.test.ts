/** The studio, used by the official client as an app would, with no port open. */
import { afterAll, beforeAll, expect, it, vi } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import {
	Client,
	StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";
import { sample } from "../../shared/play";
import { openApp, site } from "../test/app";

const token = "a-token-for-the-tests-of-the-studio";
let app: Awaited<ReturnType<typeof openApp>>;
beforeAll(async () => {
	vi.spyOn(console, "log").mockImplementation(() => {});
	app = await openApp({ MCP_TOKEN: token });
});
afterAll(async () => {
	await app.close();
	vi.restoreAllMocks();
});

const connected = async (authorization: string) => {
	const client = new Client({ name: "test", version: "1.0.0" });
	await client.connect(
		new StreamableHTTPClientTransport(new URL("/mcp", site), {
			requestInit: { headers: { Authorization: authorization } },
			fetch: (url, init) => app.request(String(url), init),
		}),
	);
	return client;
};

it("makes a work, changes it, takes that back and exports it", async () => {
	const client = await connected(`Bearer ${token}`);
	const { tools } = await client.listTools();
	expect(tools.map(({ name }) => name).toSorted()).toEqual([
		"create_work",
		"edit_work",
		"export_work",
		"list_parts",
		"list_works",
		"read_work",
		"undo_work",
	]);
	const call = async (name: string, args: Record<string, unknown>) => {
		const { content, isError } = (await client.callTool({
			name,
			arguments: args,
		})) as { content: { text: string }[]; isError?: boolean };
		expect(isError, content[0]!.text).toBeFalsy();
		return JSON.parse(content[0]!.text);
	};
	const made = await call("create_work", { work: sample });
	expect(made).toMatchObject({ revision: 1, faults: [] });
	const { id } = made;
	const edited = await call("edit_work", {
		id,
		revision: 1,
		edits: [{ op: "change", id: "e6", set: { text: "まあ！" } }],
		says: "短くした",
	});
	expect(edited).toMatchObject({ revision: 2, faults: [], made: [] });
	expect(edited.seconds).toBeLessThan(made.seconds);
	const read = async () =>
		JSON.stringify((await call("read_work", { id })).work);
	expect(await read()).toContain("まあ！");
	await call("undo_work", { id, revision: 2 });
	expect(await read()).toBe(JSON.stringify(sample));
	const { path } = await call("export_work", { id });
	expect(existsSync(path)).toBe(true);
	expect(readFileSync(path, "utf8")).toContain("桃を拾う");
	await client.close();
}, 20_000);

it("lets nobody in who does not know the token", async () => {
	await expect(connected("Bearer another")).rejects.toThrow();
});
