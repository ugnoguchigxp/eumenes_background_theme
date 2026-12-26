import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

test.use({ launchOptions: { args: ["--mute-audio", "--use-angle=metal"] } });
const glbPath = "verification-reports/animals/glb/shiba.glb";
const creatorPath = "verification-reports/animals/creator.html";

test("shiba.glb loads with plain GLTFLoader", async ({ page }) => {
	test.skip(!existsSync(glbPath), "Run scripts/animals.ts verify-glb first");

	const pageJs = execFileSync(
		"bun",
		[
			"build",
			join(process.cwd(), "browser/animals-page.ts"),
			"--target=browser",
			"--minify",
		],
		{ encoding: "utf8" },
	);
	const glbBuf = readFileSync(glbPath);

	await page.route("http://127.0.0.1/**", (route) => {
		const path = new URL(route.request().url()).pathname;
		if (path === "/shiba.glb")
			return route.fulfill({ contentType: "model/gltf-binary", body: glbBuf });
		if (path === "/page.js")
			return route.fulfill({ contentType: "text/javascript", body: pageJs });
		return route.fulfill({
			contentType: "text/html",
			body: '<script type="module" src="/page.js"></script>',
		});
	});
	await page.goto("http://127.0.0.1/");
	await page.waitForFunction(() => "loadGlbCheck" in window);

	const info = await page.evaluate(() =>
		(
			window as unknown as {
				loadGlbCheck: (u: string) => Promise<{
					meshCount: number;
					boneCount: number;
					clipNames: string[];
					walkSpeed: number;
				}>;
			}
		).loadGlbCheck("/shiba.glb"),
	);
	expect(info.meshCount).toBeGreaterThanOrEqual(1);
	expect(info.boneCount).toBe(45);
	expect(info.clipNames).toEqual([
		"idle",
		"walk",
		"trot",
		"run",
		"sit",
		"graze",
	]);
	expect(info.walkSpeed).toBeGreaterThan(0);
});

test("creator.html switches pets, poses and coat type, including both retrievers", async ({
	page,
}) => {
	test.skip(!existsSync(creatorPath), "Run scripts/animals.ts creator first");
	const errors: string[] = [];
	page.on("pageerror", (e) => errors.push(e.message));

	const html = readFileSync(creatorPath, "utf8");
	await page.setContent(html, { waitUntil: "domcontentloaded" });
	await expect(page.locator("#hud")).toContainText("柴犬");
	const lie = page.getByRole("button", { name: "lie", exact: true });
	await lie.click();
	await expect(lie).toHaveClass(/active/);
	await page.getByRole("button", { name: "イエネコ", exact: true }).click();
	await expect(page.locator("#hud")).toContainText("イエネコ");
	await page.evaluate(
		() =>
			new Promise<void>((resolve) =>
				requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
			),
	);
	const kind = page.locator("#coat-kind");
	await expect(kind).toHaveValue("smooth");
	await kind.selectOption("long");
	await expect(kind).toHaveValue("long");
	await page
		.getByRole("button", { name: "ゴールデン・レトリーバー", exact: true })
		.click();
	await expect(page.locator("#hud")).toContainText("ゴールデン・レトリーバー");
	await expect(kind).toHaveValue("long");
	const walk = page.getByRole("button", { name: "walk", exact: true });
	await walk.click();
	await expect(walk).toHaveClass(/active/);
	await page.evaluate(
		() =>
			new Promise<void>((resolve) =>
				requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
			),
	);
	const samples = page
		.getByRole("group", { name: "毛色見本" })
		.getByRole("button");
	await expect(samples).toHaveCount(3);
	await page.locator("#dial-eye_size").fill("0.3");
	await samples.nth(1).click();
	await expect(samples.nth(1)).toHaveAttribute("aria-pressed", "true");
	await expect(page.locator("#col-base")).toHaveValue("#dfbd87");
	await expect(page.locator("#col-sub")).toHaveValue("#f2dfbc");
	await expect(page.locator("#dial-eye_size")).toHaveValue("0.3");
	await expect(kind).toHaveValue("long");
	await kind.selectOption("smooth");
	await page.getByRole("button", { name: "レトリバー", exact: true }).click();
	await expect(kind).toHaveValue("long");
	await expect(page.locator("#hud")).toContainText("レトリバー");
	expect(errors).toEqual([]);
});

test("creator previews dog moods, exports ten clips and returns to ordinary poses", async ({
	page,
}) => {
	test.skip(!existsSync(creatorPath), "Run scripts/animals.ts creator first");
	const errors: string[] = [];
	page.on("pageerror", (err) => errors.push(err.message));
	await page.setContent(readFileSync(creatorPath, "utf8"));
	await page
		.getByRole("button", { name: "ゴールデン・レトリーバー", exact: true })
		.click();
	const group = page.getByRole("group", { name: "犬の気分" });
	for (const name of [
		"喜・うきうき",
		"怒・むすっ",
		"哀・しょんぼり",
		"楽・遊ぼう",
	]) {
		const mood = group.getByRole("button", { name });
		await mood.click();
		await expect(mood).toHaveAttribute("aria-pressed", "true");
		await expect(group.getByRole("button", { pressed: true })).toHaveCount(1);
	}
	await page.getByRole("slider", { name: "気分の強さ" }).fill("45");
	await expect(page.locator("#mood-level")).toHaveText("45%");
	const saved = page.waitForEvent("download");
	await page.locator("#btn-moods").click();
	const file = await saved;
	expect(file.suggestedFilename()).toBe("golden-moods.glb");
	const bytes = readFileSync(await file.path());
	const doc = JSON.parse(
		bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString("utf8"),
	);
	expect(doc.animations.map((clip: { name: string }) => clip.name)).toEqual([
		"idle",
		"walk",
		"trot",
		"run",
		"sit",
		"graze",
		"joy",
		"anger",
		"sadness",
		"play",
	]);
	await page.getByRole("button", { name: "walk", exact: true }).click();
	await expect(group.getByRole("button", { pressed: true })).toHaveCount(0);
	await group.getByRole("button", { name: "喜・うきうき" }).click();
	await page.getByRole("button", { name: "イエネコ", exact: true }).click();
	await expect(group).toBeHidden();
	await expect(page.locator("#btn-moods")).toBeHidden();
	await expect(
		page.getByRole("button", { name: "walk", exact: true }),
	).toHaveAttribute("aria-pressed", "true");
	expect(errors).toEqual([]);
});
