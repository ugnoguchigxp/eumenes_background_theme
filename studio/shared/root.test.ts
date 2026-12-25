import { mkdirSync, mkdtempSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "bun:test";
import { buildApi } from "../scripts/build-api";
import { repositoryRoot } from "./root";

const root = join(import.meta.dir, "../..");
const dist = join(import.meta.dir, "../dist");
mkdirSync(dist, { recursive: true });
const build = mkdtempSync(join(dist, "root-test-"));
afterAll(() => rmSync(build, { recursive: true, force: true }));

describe("repositoryRoot", () => {
	it("is the folder above the studio", () => {
		expect(repositoryRoot()).toBe(root);
	});

	it("is the same for the bundle that the development server runs", async () => {
		const entry = join(build, "asks.ts");
		await Bun.write(
			entry,
			`import { repositoryRoot } from ${JSON.stringify(join(import.meta.dir, "root"))};
			console.log(JSON.stringify([repositoryRoot(), import.meta.dir]));`,
		);
		const { outputs } = await buildApi(join(build, "made"), entry);
		const run = Bun.spawnSync([process.execPath, outputs[0]!.path], {
			// Wherever it is started.
			cwd: tmpdir(),
		});
		expect(run.stderr.toString()).toBe("");
		expect(JSON.parse(run.stdout.toString())).toEqual([
			root,
			join(build, "made"),
		]);
	});

	it("says so when the repository is not above", () => {
		const elsewhere = realpathSync(tmpdir());
		expect(() => repositoryRoot(elsewhere)).toThrow(/not above/);
	});
});
