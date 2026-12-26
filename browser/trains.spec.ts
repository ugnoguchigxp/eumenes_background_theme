/** Trains made only of values, drawn in three.js: every kind, from the side and from the front quarter. */
import { expect, test, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { trainNames } from "../src/algorithms/train";
import { evidencePath } from "./evidence";
import type { TrainsAsked } from "./trains.fixture";

let directory: string;
test.beforeAll(() => {
	directory = mkdtempSync(join(tmpdir(), "eumenes-trains-"));
	execFileSync(
		"bun",
		[
			"build",
			join(import.meta.dirname, "trains.fixture.ts"),
			`--outfile=${join(directory, "trains.js")}`,
			"--target=browser",
		],
		{ stdio: "pipe" },
	);
});
test.afterAll(() => rmSync(directory, { recursive: true, force: true }));
test.beforeEach(async ({ page }) => {
	await page.route("http://trains.test/**", (route) => {
		const { pathname } = new URL(route.request().url());
		if (pathname === "/")
			return route.fulfill({
				contentType: "text/html",
				body: '<body><script type="module" src="/trains.js"></script></body>',
			});
		if (pathname === "/trains.js")
			return route.fulfill({
				contentType: "text/javascript",
				path: join(directory, "trains.js"),
			});
		return route.fulfill({ status: 204 });
	});
	await page.goto("http://trains.test/");
});

type Shown = {
	url: string;
	error: number;
	long: number;
	children: number;
	colours: number;
};
async function keep(
	page: Page,
	name: string,
	asked: TrainsAsked,
): Promise<Shown> {
	const complaints: string[] = [];
	page.on("console", (message) => {
		if (message.type() === "error") complaints.push(message.text());
	});
	const shown = (await page.evaluate(
		([asked]) =>
			(window as unknown as Record<string, (a: TrainsAsked) => Shown>)
				.showTrains!(asked),
		[asked] as const,
	)) as Shown;
	expect(complaints).toEqual([]);
	const file = evidencePath(`trains/${name}.png`);
	mkdirSync(dirname(file), { recursive: true });
	writeFileSync(file, Buffer.from(shown.url.split(",")[1]!, "base64"));
	return shown;
}

test("every kind is drawn as a formation, from the side and the front", async ({
	page,
}) => {
	for (const name of trainNames) {
		const side = await keep(page, `${name}-side`, {
			name,
			cars: 3,
			view: "side",
		});
		expect(side.children).toBe(3);
		expect(side.long).toBeGreaterThan(50);
		expect(side.colours).toBeGreaterThan(20);
		const front = await keep(page, `${name}-front`, {
			name,
			cars: 3,
			view: "front",
		});
		expect(front.error).toBe(0);
	}
});
