import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

test.use({ launchOptions: { args: ["--mute-audio"] } });
const glbPath = "verification-reports/animals/glb/shiba.glb";
const creatorPath = "verification-reports/animals/creator.html";

test("shiba.glb loads with plain GLTFLoader and creator.html opens cleanly", async ({
	page,
}) => {
	test.skip(
		!existsSync(glbPath) || !existsSync(creatorPath),
		"Run scripts/animals.ts verify-glb & creator first",
	);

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

	const errors: string[] = [];
	page.on("pageerror", (e) => errors.push(e.message));
	// Creator HTML smoke check
	const html = readFileSync(creatorPath, "utf8");
	await page.setContent(html, { waitUntil: "domcontentloaded" });
	await expect(page.locator("#hud")).toContainText("柴犬");
	await page.getByRole("button", { name: "lie", exact: true }).click();
	await page.getByRole("button", { name: "イエネコ", exact: true }).click();
	await expect(page.locator("#hud")).toContainText("イエネコ");
	await page.evaluate(
		() =>
			new Promise<void>((resolve) =>
				requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
			),
	);
	expect(errors).toEqual([]);
});
