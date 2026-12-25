/** The stages that are cut out of places (../src/stages/cut.ts): what is seen of them, and how long a picture takes. */
import { expect, type Page, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileAt, workers } from "./files";
import type {} from "./stages.fixture";

test.use({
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
const folder = join(root, "verification-reports/stages");
const times = ["morning", "day", "evening", "night"] as const;

let page: Page;
let directory: string;
const complaints: string[] = [];
test.beforeAll(async ({ browser }) => {
	mkdirSync(folder, { recursive: true });
	page = await browser.newPage();
	page.on("pageerror", (e) => complaints.push(e.message));
	page.on("console", (e) => {
		if (e.type() === "error" || /GL_INVALID|WebGL:|THREE\./.test(e.text()))
			complaints.push(e.text());
	});
	directory = mkdtempSync(join(tmpdir(), "eumenes-stages-"));
	execFileSync(
		"bun",
		[
			"build",
			join(import.meta.dirname, "stages.fixture.ts"),
			...workers,
			"--target=browser",
			"--entry-naming=[name].[ext]",
			`--outdir=${directory}`,
		],
		{ stdio: "pipe" },
	);
	await page.route("http://127.0.0.1/**", (route) => {
		const { pathname } = new URL(route.request().url());
		if (pathname === "/stages.fixture.js")
			return route.fulfill({ path: join(directory, pathname) });
		if (pathname === "/people.bin")
			return route.fulfill({ path: join(root, "scripts/people/people.bin") });
		return route.fulfill(
			fileAt(directory, pathname) ?? {
				contentType: "text/html",
				body: '<body></body><script type="module" src="/stages.fixture.js"></script>',
			},
		);
	});
	await page.goto("http://127.0.0.1/");
	await page.waitForFunction(() => "stages" in window);
});
test.afterAll(async () => {
	await page.close();
	rmSync(directory, { recursive: true, force: true });
});
test.afterEach(() => expect(complaints.splice(0)).toEqual([]));

for (const name of [
	"garden-pond",
	"station-platform",
	"stone-square",
	"temple-veranda",
])
	test(`${name}: people are made out in every shot at any time of day, 24 pictures a second at Full HD`, async () => {
		test.setTimeout(120_000);
		await page.evaluate(
			(name) => window.stages.open(name, 7, [1920, 1080]),
			name,
		);
		const shots = await page.evaluate(
			(name) => window.stages.shots(name),
			name,
		);
		const said: string[] = [];
		for (const [time, when] of times.entries())
			for (const shot of shots) {
				const { url, share, bright } = await page.evaluate(
					([time, shot]) => ({
						url: window.stages.picture(time, shot),
						...window.stages.people(time, shot),
					}),
					[time, shot] as const,
				);
				writeFileSync(
					join(folder, `${name}-${when}-${shot}.png`),
					Buffer.from(url.split(",")[1]!, "base64"),
				);
				said.push(
					`${when} ${shot} ${(100 * share).toFixed(1)} % ${bright.toFixed(0)}`,
				);
				expect.soft(share, said.at(-1)).toBeGreaterThan(0.01);
				expect.soft(bright, said.at(-1)).toBeGreaterThan(60);
			}
		// A second gone back to is as it was, whatever has been seen in between.
		const again = () =>
			page.evaluate(() => window.stages.picture(1, "medium", 1));
		const first = await again();
		await page.evaluate(() => {
			for (let i = 0; i < 24; i++)
				window.stages.picture(1, "wide", 1.2 + i / 12);
			window.stages.picture(3, "above", 2);
		});
		expect((await again()) === first).toBe(true);
		for (const [time, shot] of [
			[1, "wide"],
			[3, "medium"],
		] as const) {
			const [middling] = await page.evaluate(
				([time, shot]) => window.stages.pace(time, shot),
				[time, shot] as const,
			);
			said.push(`${times[time]} ${shot} ${middling.toFixed(1)} ms`);
			expect.soft(middling, said.at(-1)).toBeLessThan(1000 / 24);
		}
		console.log(`${name}: ${said.join(", ")}`);
		expect(await page.evaluate(() => window.stages.error())).toBe(0);
	});
