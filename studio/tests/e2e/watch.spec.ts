/** What is exported is what was tried: the page of a work beside the studio's own picture, second by second. */
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { chromium, type Locator, type Page } from "@playwright/test";
import sharp from "sharp";
import type { Work } from "../../shared/play";
import { expect, measured, test } from "./studio";

const SIZE = { width: 640, height: 360 };
/** Five times in each scene of the sample. */
const TIMES = [1.5, 5, 9.5, 14, 18.5, 23, 27, 31, 35, 39];

async function drawn(page: Page, canvas: Locator, second: Locator, t: number) {
	await second.fill(String(t));
	await expect(second).toHaveValue(String(t));
	// (Two frames later it is on the screen.)
	await page.evaluate(
		() =>
			new Promise((done) =>
				requestAnimationFrame(() => requestAnimationFrame(done)),
			),
	);
	return sharp(await canvas.screenshot())
		.removeAlpha()
		.raw()
		.toBuffer();
}
function apart(a: Buffer, b: Buffer) {
	expect(a.length).toBe(b.length);
	let sum = 0;
	let far = 0;
	for (let i = 0; i < a.length; i++) {
		const by = Math.abs(a[i]! - b[i]!);
		sum += by;
		if (by > 12) far++;
	}
	return { mean: sum / a.length, far: far / a.length };
}

test("the page of a work shows the same as the studio, needs no server, and runs under its own rules", async ({
	page,
	answers,
	launchOptions,
}) => {
	test.setTimeout(120_000);
	await page.goto("/");
	await page.getByRole("button", { name: "見本「桃を拾う」" }).click();
	await expect(page.locator(".picture-place")).toHaveAttribute(
		"data-state",
		"ready",
		{ timeout: 40_000 },
	);
	await page.addStyleTag({
		content: `.picture-place { position: fixed !important; inset: 0 auto auto 0; z-index: 9; width: ${SIZE.width}px !important; border-radius: 0 !important } .picture p { display: none }`,
	});
	await expect(page.locator(".picture canvas")).toHaveJSProperty(
		"width",
		SIZE.width,
	);
	const id = new URL(page.url()).pathname.split("/").at(-1)!;
	const { scenes } = (await page.evaluate(
		async (id) => (await fetch(`/api/works/${id}/file`)).json(),
		id,
	)) as Work;
	expect(scenes).toHaveLength(2);
	const tried = [];
	for (const t of TIMES)
		tried.push(
			await drawn(
				page,
				page.locator(".picture canvas"),
				page.getByLabel("時刻（秒）"),
				t,
			),
		);

	// The file, opened from the disk by a browser that nobody answers.
	const file = test.info().outputPath("work.html");
	const exported = await answers(
		new URL(`/api/works/${id}/page`, page.url()),
		{},
	);
	writeFileSync(file, await exported.text());
	const alone = await chromium.launch(launchOptions);
	const other = await alone.newPage({ viewport: { width: 1280, height: 720 } });
	const asked: string[] = [];
	other.on("request", (request) => {
		if (!/^(file|data|blob):/.test(request.url())) asked.push(request.url());
	});
	await other.goto(pathToFileURL(file).href);
	await other.addStyleTag({
		content: `main { width: ${SIZE.width}px } #picture { position: fixed !important; inset: 0 auto auto 0; z-index: 9 } #picture p { display: none }`,
	});
	await other
		.getByRole("button", { name: "止める" })
		.click({ timeout: 40_000 });
	const differences = [];
	for (const [i, t] of TIMES.entries())
		differences.push(
			apart(
				tried[i]!,
				await drawn(
					other,
					other.locator("canvas"),
					other.getByLabel("時刻"),
					t,
				),
			),
		);
	await alone.close();
	expect(asked).toEqual([]);
	measured("page-beside-studio", differences);
	for (const { mean, far } of differences) {
		expect(mean).toBeLessThan(0.5);
		expect(far).toBeLessThan(0.002);
	}

	// The studio shows the same page, and it breaks none of the rules it comes with.
	await page.goto(`/works/${id}/play`);
	await expect(page.getByRole("button", { name: "止める" })).toBeVisible({
		timeout: 40_000,
	});
	await expect(page.locator("#picture p")).toHaveText(/桃が流れてきました/);
});
