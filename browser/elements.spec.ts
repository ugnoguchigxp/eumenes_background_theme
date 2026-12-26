import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { elements } from "../src/parts/elements/kinds";
import type { ThingName } from "./elements.fixture";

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

let directory: string;
test.beforeAll(() => {
	directory = mkdtempSync(join(tmpdir(), "eumenes-elements-"));
	execFileSync(
		"bun",
		[
			"build",
			join(import.meta.dirname, "elements.fixture.ts"),
			"--target=browser",
			"--format=iife",
			`--outfile=${join(directory, "elements.js")}`,
		],
		{ stdio: "pipe" },
	);
});
test.afterAll(() => rmSync(directory, { recursive: true, force: true }));

for (const element of elements)
	test(`things of every kind are made anew of ${element}, and given back`, async ({
		page,
	}) => {
		const complaints: string[] = [];
		page.on("console", (message) => {
			if (message.type() === "error") complaints.push(message.text());
		});
		await page.setContent("<body></body>");
		await page.addScriptTag({ path: join(directory, "elements.js") });
		for (const name of [
			"standard",
			"bare",
			"many",
			"boned",
		] satisfies ThingName[]) {
			const seen = await page.evaluate(
				([element, name]) => window.madeAnew(element, name),
				[element, name] as const,
			);
			expect(seen.error, name).toBe(0);
			expect(seen.covered, name).toBeGreaterThan(0.05);
			expect(seen.whole, name).toBeGreaterThan(6);
			expect(seen.black, name).toBe(0);
			// Stone stays as it is; all else moves.
			if (element === "earth") expect(seen.moved, name).toBe(0);
			else expect(seen.moved, name).toBeGreaterThan(0.05);
			// (Through the levels of the screen and back it may be off by a step.)
			expect(seen.none, name).toBeLessThan(1);
			expect(seen.after, name).toBe(0);
			expect(seen.again, name).toBe(0);
			expect(seen.off, name).toBeLessThan(1);
		}
		expect(complaints).toEqual([]);
	});
