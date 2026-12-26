/** What the cleaning (scripts/clean.ts) deletes of a repository, and what it never does. */
import { afterAll, beforeAll, expect, test } from "bun:test";
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	realpathSync,
	rmSync,
	symlinkSync,
	utimesSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { deleteAll, planOf } from "../scripts/clean";

const root = realpathSync(mkdtempSync(join(tmpdir(), "clean-")));
const outside = realpathSync(mkdtempSync(join(tmpdir(), "clean-outside-")));
const TWO_DAYS = 2 * 24 * 60 * 60;
const put = (file: string, text = file, old = true) => {
	const path = join(root, file);
	mkdirSync(dirname(path), { recursive: true });
	writeFileSync(path, text);
	const then = Date.now() / 1000 - (old ? TWO_DAYS : 0);
	utimesSync(path, then, then);
};
const git = (...args: string[]) => {
	const { exitCode, stderr } = Bun.spawnSync(["git", "-C", root, ...args]);
	if (exitCode) throw new Error(stderr.toString());
};
const old = [
	"verification-reports/play/a.webp",
	"verification-reports/play/deep/er/b.png",
	"verification-reports/page.html",
	"verification-reports/sound/tale/listen.html",
	"verification-reports/models/look/same.blend",
	"test-results/of/one.txt",
	"studio/dist/root-test-x/hono.js",
	"scripts/house/__pycache__/kit.pyc",
	"scripts/house/chair.blend1",
];
const kept = [
	"verification-reports/new.webp",
	"verification-reports/sound/play.html",
	"verification-reports/sound/tale/play.html",
	"verification-reports/models/.turn/blender-0.lock",
	"verification-reports/models/STOP",
	"verification-reports/models/only.blend",
	"verification-reports/cars/KEEP.md",
	"verification-reports/cars/deep/body.ts",
	"verification-reports/forced.webp",
	"downloads/city/models.gml",
	"scripts/house/chair.blend",
	"scripts/play/tales/tale/voices/voice-1.mp3",
	"studio/data/sqlite.db",
	"studio/dist/dev-x/hono.js",
	"src/index.ts",
];

beforeAll(() => {
	for (const file of old) put(file);
	for (const file of kept) put(file);
	put("verification-reports/new.webp", "new", false);
	put("verification-reports/cars/KEEP.md", "# waits for an answer\nmore");
	put("verification-reports/models/look/same.blend", "a chair");
	put("scripts/house/chair.blend", "a chair");
	writeFileSync(join(outside, "theirs.txt"), "theirs");
	symlinkSync(outside, join(root, "verification-reports/play/link"));
	git("init", "-q");
	git("add", "-f", "scripts/house/chair.blend", "src");
	git("add", "-f", "verification-reports/forced.webp");
});
afterAll(() => {
	for (const it of [root, outside]) rmSync(it, { recursive: true });
});
const names = (files: { file: string }[]) => files.map(({ file }) => file);

test("what is left behind goes, and nothing else", async () => {
	const { go, stay, recent } = await planOf(root, {
		// (A link cannot be made to look old.)
		now: Date.now(),
	});
	expect(names(go).sort()).toEqual([...old].sort());
	expect(names(recent).sort()).toEqual([
		"verification-reports/new.webp",
		"verification-reports/play/link",
	]);
	expect(
		stay
			.map(({ path, why, files }) => `${path} ${why} ${files.length}`)
			.toSorted(),
	).toEqual([
		"verification-reports Blender とブラウザーの順番待ち 2",
		"verification-reports できあがったエピソード 2",
		"verification-reports/cars waits for an answer 2",
		"verification-reports/models/only.blend git に無い .blend 1",
	]);
});

test("only what is asked for goes, and only of the reports", async () => {
	expect(names((await planOf(root, { only: ["play/deep"] })).go)).toEqual([
		"verification-reports/play/deep/er/b.png",
	]);
	expect(names((await planOf(root, { only: ["cars/deep"] })).go)).toEqual([]);
	for (const name of ["../src", ".", "", "no-such", "play/../../src"])
		await expect(planOf(root, { only: [name] })).rejects.toThrow(
			"はありません",
		);
	// Where a disk takes one spelling for another, what is to stay stays all the same.
	if (existsSync(join(root, "verification-reports/SOUND")))
		expect(names((await planOf(root, { only: ["SOUND"] })).go)).toEqual([
			"verification-reports/sound/tale/listen.html",
		]);
});

test("what was fetched goes only where that is said", async () => {
	put("downloads/half/new.gml", "new", false);
	put("downloads/ours/KEEP.md", "nowhere to be had any more");
	const { go, stay, recent } = await planOf(root, { fetched: true });
	expect(names(go).filter((it) => it.startsWith("downloads"))).toEqual([
		"downloads/city/models.gml",
	]);
	expect(names(recent)).toContain("downloads/half/new.gml");
	expect(stay.map(({ path }) => path)).toContain("downloads/ours");
});

test("deleting takes the emptied folders along and follows no link", async () => {
	const { go } = await planOf(root, { all: true });
	deleteAll(root, go);
	for (const file of old)
		expect(existsSync(join(root, file)), file).toBe(false);
	for (const file of kept.filter((it) => !it.endsWith("new.webp")))
		expect(existsSync(join(root, file)), file).toBe(true);
	expect(existsSync(join(root, "verification-reports/new.webp"))).toBe(false);
	expect(existsSync(join(root, "verification-reports/play"))).toBe(false);
	expect(existsSync(join(outside, "theirs.txt"))).toBe(true);
	expect((await planOf(root, { all: true })).go).toEqual([]);
});
