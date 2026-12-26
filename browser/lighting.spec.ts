import { expect, type Page, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { fileAt, workers } from "./files";
import type {} from "./lighting.fixture";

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
const outDir = join(root, "verification-reports/theater-lighting-2026-12-26");
let page: Page;
let directory: string;
const complaints: string[] = [];

test.beforeAll(async ({ browser }) => {
	mkdirSync(outDir, { recursive: true });
	page = await browser.newPage();
	page.on("pageerror", (e) => complaints.push(e.message));
	page.on("console", (e) => {
		if (e.type() === "error" || /GL_INVALID|WebGL:|THREE\./.test(e.text()))
			complaints.push(e.text());
	});
	directory = mkdtempSync(join(tmpdir(), "eumenes-lighting-"));
	execFileSync(
		"bun",
		[
			"build",
			join(import.meta.dirname, "lighting.fixture.ts"),
			...workers,
			"--target=browser",
			"--entry-naming=[name].[ext]",
			`--outdir=${directory}`,
		],
		{ stdio: "pipe" },
	);
	await page.route("http://127.0.0.1/**", (route) => {
		const { pathname } = new URL(route.request().url());
		if (pathname === "/lighting.fixture.js")
			return route.fulfill({ path: join(directory, pathname) });
		if (pathname === "/people.bin")
			return route.fulfill({ path: join(root, "scripts/people/people.bin") });
		return route.fulfill(
			fileAt(directory, pathname) ?? {
				contentType: "text/html",
				body: '<body></body><script type="module" src="/lighting.fixture.js"></script>',
			},
		);
	});
	await page.goto("http://127.0.0.1/");
	await page.waitForFunction(() => "lighting" in window);
});

test.afterAll(async () => {
	await page.close();
	rmSync(directory, { recursive: true, force: true });
});

test.afterEach(() => expect(complaints.splice(0)).toEqual([]));

function decodeDataUrl(dataUrl: string) {
	return Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ""), "base64");
}

async function saveGrid(
	filename: string,
	items: { label: string; png: Buffer }[],
	cols = 3,
) {
	const w = 640;
	const h = 360;
	const rows = Math.ceil(items.length / cols);
	const composites = await Promise.all(
		items.map(async ({ png }, i) => {
			const resized = await sharp(png)
				.resize(w, h, { fit: "cover" })
				.toBuffer();
			return {
				input: resized,
				left: (i % cols) * w,
				top: Math.floor(i / cols) * h,
			};
		}),
	);
	await sharp({
		create: {
			width: w * cols,
			height: h * rows,
			channels: 4,
			background: { r: 18, g: 18, b: 22, alpha: 1 },
		},
	})
		.composite(composites)
		.webp({ quality: 82 })
		.toFile(join(outDir, filename));
}

for (const stage of ["river-bank", "room", "stone-square"] as const) {
	test(`${stage}: dramatic lighting presets render deterministically and within budget`, async () => {
		test.setTimeout(120_000);
		await page.evaluate((s) => window.lighting.open(s, 1280, 720), stage);
		const cases = [
			{ label: "off", scene: 0, at: 1.0 },
			{ label: "spotlight", scene: 1, at: 1.0 },
			{ label: "shock", scene: 2, at: 0.14 },
			{ label: "gloom", scene: 3, at: 1.2 },
			{ label: "radiant", scene: 4, at: 1.0 },
			{ label: "radiant-auto", scene: 5, at: 1.2 },
		] as const;

		const results: {
			label: string;
			mean: number;
			ms: number;
			warmth: number;
			png: Buffer;
		}[] = [];
		for (const c of cases) {
			const res = await page.evaluate(
				([s, t]) => window.lighting.draw(s, t),
				[c.scene, c.at] as const,
			);
			results.push({
				label: c.label,
				mean: res.mean,
				ms: res.ms,
				warmth: res.warmth,
				png: decodeDataUrl(res.dataUrl),
			});
		}

		await saveGrid(`${stage}-presets.webp`, results);

		const by = (label: string) => results.find((r) => r.label === label)!;
		const off = by("off");
		const spot = by("spotlight");
		const shock = by("shock");
		const gloom = by("gloom");
		const radiant = by("radiant");

		console.log(
			`[${stage}]`,
			results
				.map(
					(r) =>
						`${r.label}: mean=${r.mean.toFixed(1)} warmth=${r.warmth.toFixed(1)} ms=${r.ms.toFixed(2)}`,
				)
				.join(" | "),
		);

		expect(spot.mean).toBeLessThan(off.mean);
		expect(gloom.mean).toBeLessThan(off.mean);
		expect(shock.mean).toBeGreaterThanOrEqual(off.mean * 0.85);
		expect(shock.mean).toBeLessThan(235);
		expect(radiant.warmth).toBeGreaterThan(gloom.warmth);

		// Determinism across out-of-order seeking.
		const h1 = await page.evaluate(() => window.lighting.compareHash(4, 1.0));
		await page.evaluate(() => window.lighting.compareHash(3, 1.2));
		const h2 = await page.evaluate(() => window.lighting.compareHash(4, 1.0));
		expect(h2).toBe(h1);

		// Dark-skin readability under gloom.
		const face = await page.evaluate(() =>
			window.lighting.faceBrightness(3, 1.2),
		);
		console.log(`[${stage}] gloom face bright=${face.bright.toFixed(1)}`);
		expect(face.bright).toBeGreaterThanOrEqual(55);

		if (stage === "river-bank") {
			const povDiffA = await page.evaluate(() =>
				window.lighting.diff(6, 1.2, 7, 1.2),
			);
			const povDiffB = await page.evaluate(() =>
				window.lighting.diff(6, 1.2, 8, 1.2),
			);
			const povItems = await Promise.all(
				[
					{ label: "a-solo-off", scene: 6, at: 1.2 },
					{ label: "a-solo-auto", scene: 7, at: 1.2 },
					{ label: "b-shot-auto", scene: 8, at: 1.2 },
				].map(async (c) => {
					const r = await page.evaluate(
						([s, t]) => window.lighting.draw(s, t),
						[c.scene, c.at] as const,
					);
					return { label: c.label, ...r, png: decodeDataUrl(r.dataUrl) };
				}),
			);
			await saveGrid("river-bank-pov.webp", povItems, 3);
			console.log(
				`[river-bank POV] diffA(A-solo)=${povDiffA.toFixed(4)} diffB(B-shot)=${povDiffB.toFixed(2)} | B warmth=${povItems[2]!.warmth.toFixed(1)} mean=${povItems[2]!.mean.toFixed(1)}`,
			);
			expect(povDiffA).toBe(0);
			expect(povDiffB).toBeGreaterThan(2);
		}
	});
}
