import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "bun:test";
import { larmOfEumenes } from "../scripts/sound/neighbour";

let folder: string;
beforeEach(() => {
	folder = mkdtempSync(join(tmpdir(), "sound-neighbour-"));
});
afterEach(() => rmSync(folder, { recursive: true, force: true }));
/** An Eumenes whose settings are read so. */
function eumenes(reads: string) {
	mkdirSync(join(folder, "api/domains/settings"), { recursive: true });
	writeFileSync(
		join(folder, "api/domains/settings/index.ts"),
		`export function readStoredLarm(path: string) { ${reads} }`,
	);
}

it("asks the Eumenes beside it where LARM is", async () => {
	eumenes(
		`if (path !== "./data/eumenes.sqlite3") throw new Error(path); return { baseUrl: "http://larm.test:1" };`,
	);
	expect(await larmOfEumenes(folder)).toBe("http://larm.test:1");
});

it("goes on without one that is not there, does not know, or does not answer", async () => {
	expect(await larmOfEumenes(folder)).toBeUndefined();
	for (const reads of [
		"return { baseUrl: null };",
		`return { baseUrl: "file:///etc/hosts" };`,
		`throw new Error("no such table");`,
	]) {
		eumenes(reads);
		expect(await larmOfEumenes(folder), reads).toBeUndefined();
	}
	eumenes("while (true);");
	expect(await larmOfEumenes(folder, 300)).toBeUndefined();
});
