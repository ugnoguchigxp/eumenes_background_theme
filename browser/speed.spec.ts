import { expect, test, type BrowserContext } from "@playwright/test";
import { execFileSync } from "node:child_process";
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { flightCountries } from "../src/themes/flight/environment";
import { walkLands } from "../src/themes/walk/environment";
import { fileAt, workers } from "./files";

/**
 * How fast each theme is at Full HD: until its first picture, the same on coming back, and how long a
 * picture takes. Other programs on the machine only ever make it slower. So a scene that is fast enough
 * is fast enough; one that is not is measured again as long as work that is always the same, done between
 * its pictures, takes too long as well, and at last it is not judged. The numbers go to verification-reports/speed/table.md.
 */
const scenes = [
	"space",
	"train",
	"submarine",
	...["bridge", "foot", "stairs", "nave", "gardens"].map(
		(place) => `mont-${place}`,
	),
	...flightCountries.map((land) => `flight-${land}`),
	...walkLands.map((land) => `walk-${land}`),
];
/** What a picture may take, for 24 of them a second. */
const MOST = 1000 / 24;
/** So many times as long as at best, and the card is busy with something else. */
const BUSY = 1.35;
const TRIES = 3;

const folder = join(import.meta.dirname, "../verification-reports/speed");
type Row = {
	name: string;
	first: number;
	again: number;
	middle: number;
	slow: number;
	busy: number;
};
const at = (list: readonly number[], share: number) =>
	[...list].sort((a, b) => a - b)[Math.floor((list.length - 1) * share)]!;

test.use({
	viewport: { width: 1920, height: 1080 },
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
	mkdirSync(folder, { recursive: true });
	directory = mkdtempSync(join(tmpdir(), "eumenes-speed-"));
	execFileSync(
		"bun",
		[
			"build",
			join(import.meta.dirname, "speed.fixture.ts"),
			...workers,
			`--outdir=${directory}`,
			"--entry-naming=[name].js",
			"--target=browser",
			"--minify",
		],
		{ stdio: "pipe" },
	);
});
test.afterAll(() => {
	rmSync(directory, { recursive: true, force: true });
	const rows = readdirSync(folder)
		.filter((file) => file.endsWith(".row.json"))
		.map((file) => JSON.parse(readFileSync(join(folder, file), "utf8")) as Row)
		.sort((a, b) => scenes.indexOf(a.name) - scenes.indexOf(b.name));
	writeFileSync(
		join(folder, "table.md"),
		[
			"| 場面 | 最初の表示（秒） | 開き直し（秒） | 1コマの中央値（ms） | 遅い1割（ms） | GPU の混み具合（1 が最良。混むほど、ほかの値も遅く出る） |",
			"| --- | --: | --: | --: | --: | --: |",
			...rows.map(
				({ name, first, again, middle, slow, busy }) =>
					`| ${name} | ${(first / 1000).toFixed(1)} | ${(again / 1000).toFixed(1)} | ${middle.toFixed(1)} | ${slow.toFixed(1)} | ${busy.toFixed(2)} |`,
			),
			"",
		].join("\n"),
	);
});

async function open(context: BrowserContext) {
	const page = await context.newPage();
	await page.route("http://127.0.0.1/**", (route) => {
		const path = new URL(route.request().url()).pathname;
		if (path === "/speed.js")
			return route.fulfill({ path: join(directory, "speed.fixture.js") });
		return route.fulfill(
			fileAt(directory, path) ?? {
				contentType: "text/html; charset=utf-8",
				body: '<body></body><script type="module" src="/speed.js"></script>',
			},
		);
	});
	await page.goto("http://127.0.0.1/");
	await page.waitForFunction(() => "speed" in window);
	return page;
}
/** The best that the fixed work ever took on this card, kept from one run to the next. */
function best(card: string, took: number) {
	const file = join(folder, "yardstick.json");
	const all: Record<string, number> = existsSync(file)
		? JSON.parse(readFileSync(file, "utf8"))
		: {};
	const least = Math.min(all[card] ?? took, took);
	writeFileSync(file, JSON.stringify({ ...all, [card]: least }, null, "\t"));
	return least;
}

/** One measurement, with nothing kept from earlier visits. */
async function measure(context: BrowserContext, name: string): Promise<Row> {
	const page = await open(context);
	const first = await page.evaluate((n) => window.speed.open(n), name);
	// (What is still made after the first picture has its time.)
	await page.evaluate(() => window.speed.pictures(700));
	const { pictures, fixed } = await page.evaluate(() =>
		window.speed.pictures(2500),
	);
	const { size, url } = await page.evaluate(() => window.speed.look());
	const card = await page.evaluate(() => window.speed.card());
	writeFileSync(
		join(folder, `${name}.webp`),
		Buffer.from(url.split(",")[1]!, "base64"),
	);
	expect(size).toEqual([1920, 1080]);
	await page.close();
	const next = await open(context);
	const again = await next.evaluate((n) => window.speed.open(n), name);
	await next.close();
	const took = at(fixed, 0.5);
	return {
		name,
		first,
		again,
		middle: at(pictures, 0.5),
		slow: at(pictures, 0.9),
		busy: took / best(card, took),
	};
}

for (const name of scenes)
	test(`${name}: 24 pictures a second at Full HD`, async ({ browser }) => {
		test.setTimeout(120_000);
		let row: Row;
		let tries = 0;
		do {
			const context = await browser.newContext({
				viewport: { width: 1920, height: 1080 },
			});
			row = await measure(context, name);
			await context.close();
		} while (row.middle >= MOST && row.busy > BUSY && ++tries < TRIES);
		writeFileSync(join(folder, `${name}.row.json`), JSON.stringify(row));
		test.skip(
			row.middle >= MOST && row.busy > BUSY,
			`the card is busy: the fixed work took ${row.busy.toFixed(2)} times its best`,
		);
		expect(row.middle).toBeLessThan(MOST);
	});
