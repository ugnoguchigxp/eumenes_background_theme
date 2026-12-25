/** What is painted on a face stays where it belongs while lids shut and a mouth opens, whoever it is of. */
import { expect, type Page, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileAt, workers } from "./files";
import type {} from "./faces.fixture";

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
let page: Page;
let directory: string;
const complaints: string[] = [];
test.beforeAll(async ({ browser }) => {
	page = await browser.newPage();
	page.on("pageerror", (e) => complaints.push(e.message));
	page.on("console", (e) => {
		if (e.type() === "error" || /GL_INVALID|WebGL:|THREE\./.test(e.text()))
			complaints.push(e.text());
	});
	directory = mkdtempSync(join(tmpdir(), "eumenes-faces-"));
	execFileSync(
		"bun",
		[
			"build",
			join(import.meta.dirname, "faces.fixture.ts"),
			...workers,
			"--target=browser",
			"--entry-naming=[name].[ext]",
			`--outdir=${directory}`,
		],
		{ stdio: "pipe" },
	);
	await page.route("http://127.0.0.1/**", (route) => {
		const { pathname } = new URL(route.request().url());
		if (pathname === "/faces.fixture.js")
			return route.fulfill({ path: join(directory, pathname) });
		if (pathname === "/people.bin")
			return route.fulfill({ path: join(root, "scripts/people/people.bin") });
		return route.fulfill(
			fileAt(directory, pathname) ?? {
				contentType: "text/html",
				body: '<body></body><script type="module" src="/faces.fixture.js"></script>',
			},
		);
	});
	await page.goto("http://127.0.0.1/");
	await page.waitForFunction(() => "face" in window);
});
test.afterAll(async () => {
	await page.close();
	rmSync(directory, { recursive: true, force: true });
});
test.afterEach(() => expect(complaints.splice(0)).toEqual([]));

const people = [
	{ seed: 27, sex: -1, age: 19 },
	{ seed: 47, sex: 1, age: 27 },
	{ seed: 27, sex: -1, age: 72 },
	{ seed: 9, sex: 1, age: 8 },
];
/** Glad, laughing, surprised, angry, troubled, and the two mouths. */
const calm = [0, 0, 0, 0, 0, 0, 0];
const laughing = [0, 1, 0, 0, 0, 0, 0];

for (const who of people)
	test(`${who.age}: eyes that shut leave a line, and nothing black over them`, async () => {
		const seen = await page.evaluate(
			([who, ...moods]) => {
				const face = window.face(who);
				return moods.map((mood) =>
					[0, 0.5, 1].map(
						(blink) => face.counted(440, "eyes", blink, mood).dark,
					),
				);
			},
			[who, calm, laughing] as const,
		);
		for (const [open, ...less] of seen) {
			expect(open).toBeGreaterThan(0.02);
			expect(Math.max(...less)).toBeLessThan(open! * 1.05);
		}
		// (Whoever laughs does not shut them wholly.)
		const [[open, , shut]] = seen as [number[]];
		expect(shut).toBeLessThan(open! * 0.6);
	});

for (const who of people)
	test(`${who.age}: a laugh shows its teeth from afar as from near`, async () => {
		const [afar, near] = await page.evaluate(
			([who, laughing]) => {
				const face = window.face(who);
				return [12, 300].map(
					(wide) => face.counted(wide, "mouth", 0, laughing).white,
				);
			},
			[who, laughing] as const,
		);
		expect(near).toBeGreaterThan(0.05);
		expect(afar).toBeGreaterThan(near! * 0.4);
	});

for (const who of people)
	test(`${who.age}: eyes stay within their lids wherever they look`, async () => {
		const seen = await page.evaluate(
			([who, ...moods]) => {
				const face = window.face(who);
				// (As far down, up and aside as anybody turns them.)
				const turns = [
					[26, 0],
					[-26, 0],
					[0, 34],
					[26, -34],
				] as const;
				return moods.flatMap((mood) =>
					turns.map((turn) => face.covered(turn, mood)),
				);
			},
			[who, calm, laughing] as const,
		);
		expect(Math.max(...seen)).toBeLessThan(0.004);
	});
