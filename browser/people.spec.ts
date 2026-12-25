import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { expect, test } from "@playwright/test";
import { validateBytes } from "gltf-validator";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

test.use({
	acceptDownloads: true,
	launchOptions: {
		args: [
			"--mute-audio",
			"--use-gl=angle",
			process.platform === "darwin"
				? "--use-angle=metal"
				: "--use-angle=swiftshader",
			"--enable-unsafe-swiftshader",
		],
	},
});

const root = join(import.meta.dirname, "..");

test("the page makes a person, goes back, comes again by its address, and gives a file with bones and motions", async ({
	page,
}) => {
	test.setTimeout(120_000);
	execFileSync("bun", ["scripts/people/creator.ts"], { cwd: root });
	const url = pathToFileURL(
		join(root, "verification-reports/people/creator.html"),
	).href;
	const bad: string[] = [];
	page.on("pageerror", (e) => bad.push(e.message));
	page.on("console", (m) => m.type() === "error" && bad.push(m.text()));
	page.on("request", (r) => {
		if (!/^(file|data|blob):/.test(r.url())) bad.push(`asks ${r.url()}`);
	});
	await page.goto(url);
	await page.waitForSelector("body.ready");
	const address = () => page.evaluate(() => location.hash);

	await page.locator("#dice").click();
	const one = await address();
	await page.locator("#dice").click();
	expect(await address()).not.toBe(one);
	await page.locator("#undo").click();
	expect(await address()).toBe(one);
	await page.goto("about:blank");
	await page.goto(url + one);
	await page.waitForSelector("body.ready");
	expect(await address()).toBe(one);

	const [given] = await Promise.all([
		page.waitForEvent("download"),
		page.locator("#glb").click(),
	]);
	const bytes = new Uint8Array(readFileSync(await given.path()));
	const { issues } = await validateBytes(bytes);
	expect(issues.messages.filter(({ severity }) => severity === 0)).toEqual([]);
	expect(bytes.length).toBeLessThan(2 * 1024 * 1024);
	const file = await new NodeIO()
		.registerExtensions(ALL_EXTENSIONS)
		.readBinary(bytes);
	expect(
		file
			.getRoot()
			.listAnimations()
			.map((it) => it.getName())
			.sort(),
	).toEqual(["idle", "nod", "run", "talk", "walk", "wave"]);
	// Drawn: no lamp changes its colours, and there is a line round it.
	const drawn = file.getRoot().listMaterials();
	expect(drawn.every((it) => it.getExtension("KHR_materials_unlit"))).toBe(
		true,
	);
	expect(drawn.map((it) => it.getName())).toContain("line");
	const joints = file.getRoot().listSkins()[0]!.listJoints();
	expect(joints.length).toBeGreaterThan(60);
	expect(new Set(joints.map((it) => it.getName())).size).toBe(joints.length);
	// The eyes do shut.
	const lids = file
		.getRoot()
		.listMeshes()
		.flatMap((mesh) => mesh.listPrimitives())
		.flatMap((part) => part.listTargets())
		.flatMap((target) => target.listAttributes());
	expect(lids.some((it) => it.getArray()!.some((v) => v !== 0))).toBe(true);
	expect(bad).toEqual([]);
});
