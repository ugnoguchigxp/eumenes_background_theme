import { afterEach, beforeEach, expect, it } from "bun:test";
import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { launchDevBuild } from "./dev-cache";

let root: string;
let studio: string;
let builds: number;
const put = (name: string, value = "one") => Bun.write(join(root, name), value);
const dependencies = [
	"src/parts/tree-worker.ts",
	"src/props/assets/one.glb",
	"scripts/workshop.ts",
	"scripts/people/people.bin",
	"scripts/play/tale.json",
	"studio/node_modules/library/index.js",
];
const make = async (build: string, inputs: Set<string>) => {
	builds++;
	for (const file of dependencies)
		if (existsSync(join(root, file))) inputs.add(join(root, file));
	await Bun.write(join(build, "server.js"), "api");
	await Bun.write(join(build, "web/index.html"), "page");
	await Bun.write(join(build, "web/assets/editor.js"), "editor");
};
const start = async (build: string) => {
	expect(await Bun.file(join(build, "server.js")).text()).toBe("api");
};
const launch = () => launchDevBuild(studio, true, make, start);

beforeEach(async () => {
	root = mkdtempSync(join(tmpdir(), "studio-cache-"));
	studio = join(root, "studio");
	builds = 0;
	await put("package.json", JSON.stringify({ name: "@eumenes/backdrops" }));
	await put("studio/package.json", "{}");
	await put("studio/web/index.html");
	await put("studio/api/app/server.ts");
	for (const file of dependencies) await put(file);
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

it("uses a successful build again across launches, but rebuilds on apply", async () => {
	const first = await launch();
	await put("studio/data/sqlite.db");
	await put("studio/.env", "PORT=6413");
	await put("verification-reports/check/result.txt");
	await put("scripts/another-tool/main.ts");
	await put("src/unused/theme.ts");
	expect(await launch()).toBe(first);
	expect(builds).toBe(1);
	const applied = await launchDevBuild(studio, false, make, start);
	expect(applied).not.toBe(first);
	expect(existsSync(first)).toBe(false);
	expect(await launch()).toBe(applied);
	expect(builds).toBe(2);
});

it("notices additions, same-length edits and removals on both sides of the studio", async () => {
	let previous = await launch();
	for (const file of [
		"studio/web/index.html",
		"studio/api/app/server.ts",
		"studio/shared/play.ts",
		"studio/scripts/build-web.ts",
		...dependencies,
		"browser/files.js",
		"studio/bun.lock",
		"bun.lock",
		"studio/tsconfig.json",
	]) {
		await put(file, "two");
		const next = await launch();
		expect(next).not.toBe(previous);
		previous = next;
	}
	rmSync(join(root, "src/parts/tree-worker.ts"));
	expect(await launch()).not.toBe(previous);
});

it("rebuilds when an asset is lost, the server is overwritten or the marker is broken", async () => {
	const first = await launch();
	rmSync(join(first, "web/assets/editor.js"));
	const second = await launch();
	await Bun.write(join(second, "server.js"), "bad");
	const third = await launch();
	await Bun.write(join(third, ".ready"), "partial");
	await launch();
	expect(builds).toBe(4);
});

it("keeps the last working build on failed builds and failed starts", async () => {
	const good = await launch();
	const fail = async () => {
		throw new Error("failed");
	};
	await expect(launchDevBuild(studio, true, make, fail)).rejects.toThrow(
		"failed",
	);
	expect(builds).toBe(1);
	await expect(launchDevBuild(studio, false, fail, start)).rejects.toThrow(
		"failed",
	);
	await expect(launchDevBuild(studio, false, make, fail)).rejects.toThrow(
		"failed",
	);
	expect(readdirSync(join(studio, "dist/dev-cache"))).toHaveLength(1);
	expect(await launch()).toBe(good);
});

it("does not reuse a build that overlapped a save", async () => {
	const mixed = await launchDevBuild(
		studio,
		true,
		async (build, inputs) => {
			await make(build, inputs);
			await put("scripts/people/people.bin", "updated");
			await put("studio/web/new.ts");
		},
		start,
	);
	expect(await launch()).not.toBe(mixed);
});
