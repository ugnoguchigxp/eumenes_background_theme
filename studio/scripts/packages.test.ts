import { dirname, join } from "node:path";
import { describe, expect, it } from "bun:test";
import { repositoryRoot } from "../shared/root";

const root = repositoryRoot();
const studio = join(import.meta.dir, "..");
const copiesOf = (name: string) =>
	[
		...new Bun.Glob(`node_modules/**/${name}/package.json`).scanSync(studio),
	].filter((path) => path.endsWith(`node_modules/${name}/package.json`));
const versionOf = async (folder: string, name: string) =>
	(await Bun.file(Bun.resolveSync(`${name}/package.json`, folder)).json())
		.version;

describe("packages that the studio shares with the repository", () => {
	it("has one Zod, of the repository's version, for the MCP server too", async () => {
		expect(copiesOf("zod")).toEqual(["node_modules/zod/package.json"]);
		expect(await versionOf(studio, "zod")).toBe(await versionOf(root, "zod"));
		const server = dirname(
			Bun.resolveSync("@modelcontextprotocol/server", studio),
		);
		expect(Bun.resolveSync("zod", server)).toBe(Bun.resolveSync("zod", studio));
	});

	it("has no three.js of its own: it draws with the one that the stages use", () => {
		expect(copiesOf("three")).toEqual([]);
		const used = Bun.resolveSync("three", join(studio, "web/src"));
		expect(used).toStartWith(join(root, "node_modules/three/"));
		expect(used).toBe(Bun.resolveSync("three", join(root, "src/stages")));
	});
});
