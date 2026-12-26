import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type {} from "./vision.fixture";

// Without the graphics card the rust alone takes minutes to be made.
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

test.beforeEach(async ({ page }) => {
	const directory = mkdtempSync(join(tmpdir(), "eumenes-vision-"));
	try {
		execFileSync(
			"bun",
			[
				"build",
				join(import.meta.dirname, "vision.fixture.ts"),
				"--target=browser",
				"--format=iife",
				`--outfile=${join(directory, "vision.js")}`,
			],
			{ stdio: "pipe" },
		);
		await page.setContent("<body></body>");
		await page.addScriptTag({ path: join(directory, "vision.js") });
	} finally {
		rmSync(directory, { recursive: true, force: true });
	}
});

/**
 * The eye's place comes to the graphics card in two parts, the smaller below 512 m. Squares wider
 * than that lie over the seam between them: far off, a whole net would jump as one flies across it.
 */
test("the patterns far off go on without a jump where the eye's place starts over", async ({
	page,
}) => {
	for (const vision of [
		"hologram",
		"wireframe",
		"code",
		"voxel",
		"rust",
		"metal",
		"water",
		"earth",
		"wind",
		"thunder",
		"dark",
		"light",
	] as const) {
		const { differences, light, error } = await page.evaluate(
			(vision) => window.crossings(vision, [100, 512, 1024, 1536, 98_304]),
			vision,
		);
		expect(error).toBe(0);
		expect(light, vision).toBeGreaterThan(25);
		// Dust and smoke go a little otherwise for the least that is not the same; a jump would be in a quarter of it.
		const most = vision === "earth" || vision === "dark" ? 0.02 : 0.001;
		for (const difference of differences)
			expect(difference, `${vision}: ${differences}`).toBeLessThan(most);
	}
});

/** An element's patterns come back mirrored every so often; neither its shapes nor its flow may show where. */
test("an element shows no line where its pattern turns back", async ({
	page,
}) => {
	for (const [vision, high] of [
		["water", 6],
		["earth", 7],
		["wind", 5],
		["thunder", 6],
		["dark", 6],
		["light", 5],
	] as const) {
		const { middle, most, error } = await page.evaluate(
			([vision, high]) => window.mirrored(vision, high),
			[vision, high] as const,
		);
		expect(error, vision).toBe(0);
		expect(most, vision).toBeGreaterThan(0.2);
		expect(middle, vision).toBeLessThanOrEqual(most);
	}
});

test("a polished surface doubles its turn, a rougher one spreads the light and grazing rays stay finite", async ({
	page,
}) => {
	const { sharp, soft, angle, finite, error } = await page.evaluate(() =>
		window.metalStrip(),
	);
	expect(error).toBe(0);
	expect(finite).toBe(true);
	expect(Math.abs(angle - 20)).toBeLessThan(0.15);
	expect(sharp.peak).toBeGreaterThan(240);
	expect(soft.peak).toBeLessThan(sharp.peak);
	expect(soft.width).toBeGreaterThan(sharp.width);
});

test("a sign changes the colour of its reflection on the metal floor, leaving the other side alone", async ({
	page,
}) => {
	const { red, blue, again, error } = await page.evaluate(() =>
		window.metalReflection(),
	);
	expect(error).toBe(0);
	expect(red.floor).toEqual(blue.floor);
	expect(red.away).toEqual(blue.away);
	expect(red.below[0]! - blue.below[0]!).toBeGreaterThan(60);
	expect(blue.below[2]! - red.below[2]!).toBeGreaterThan(60);
	expect(again).toEqual(red);
});

test("the stars of a night sky stay white on a manga's ink", async ({
	page,
}) => {
	const { before, after } = await page.evaluate(() => window.starsInInk());
	expect(before).toBeGreaterThan(200);
	expect(after).toBeGreaterThan(before * 0.5);
	// Only they: the sky round them is all ink.
	expect(after).toBeLessThan(before * 1.5);
});
