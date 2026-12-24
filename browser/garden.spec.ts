import { expect, type Page, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { evidencePath } from "./evidence";
import { fileAt, workers } from "./files";
import type {} from "./garden.fixture";

test.setTimeout(120_000);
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
	directory = mkdtempSync(join(tmpdir(), "eumenes-garden-"));
	execFileSync(
		"bun",
		[
			"build",
			join(import.meta.dirname, "garden.fixture.ts"),
			...workers,
			"--target=browser",
			"--entry-naming=[name].[ext]",
			`--outdir=${directory}`,
		],
		{ stdio: "pipe" },
	);
});
test.afterAll(() => rmSync(directory, { recursive: true, force: true }));

const classic = { theme: "islands", fence: "earth", bed: "rows" } as const;
async function open(
	page: Page,
	size: [number, number],
	what: Parameters<typeof window.garden.start>[2] = classic,
	seed = 7,
	bare = false,
) {
	const errors: string[] = [];
	page.on("console", (message) => {
		if (["error", "warning"].includes(message.type()))
			errors.push(message.text());
	});
	page.on("pageerror", (error) => errors.push(String(error)));
	await page.route("http://127.0.0.1/**", (route) => {
		const { pathname } = new URL(route.request().url());
		if (pathname === "/garden.fixture.js")
			return route.fulfill({ path: join(directory, pathname) });
		return route.fulfill(
			fileAt(directory, pathname) ?? {
				contentType: "text/html",
				body: '<body></body><script type="module" src="/garden.fixture.js"></script>',
			},
		);
	});
	await page.goto("http://127.0.0.1/");
	await page.waitForFunction(() => "garden" in window);
	await page.evaluate(
		([size, seed, what, bare]) => window.garden.start(size, seed, what, bare),
		[size, seed, what, bare] as const,
	);
	return errors;
}

const spring = { season: "spring", weather: "clear", time: "morning" } as const;
const out = { right: -0.4, turn: 0.12, down: 0.13 };
/** Down the veranda. */
const along = { right: -9.5, turn: 1.05, down: 0.12 };
const looks = {
	morning: { ...out, ...spring, sun: [24, 70] },
	noon: { ...out, ...spring, time: "day", sun: [58, 150] },
	against: { ...out, ...spring, time: "evening", sun: [22, 20] },
	rain: { ...out, ...spring, time: "day", weather: "rain" },
	snow: { ...out, ...spring, time: "day", season: "winter", weather: "snow" },
	along: { ...along, ...spring, sun: [30, 60] },
	"along-snow": {
		...along,
		...spring,
		time: "day",
		season: "winter",
		weather: "snow",
	},
	"along-rain": { ...along, ...spring, time: "day", weather: "rain" },
	sand: {
		right: -1,
		turn: 0.1,
		down: 0.62,
		away: 0.3,
		...spring,
		sun: [26, 80],
	},
	// As one sits at the back of the veranda: its floor before one, and the eaves above.
	seated: {
		right: 0,
		turn: 0,
		down: -0.09,
		away: -2.7,
		up: 2,
		...spring,
		sun: [48, -150],
	},
	pine: {
		right: 4,
		turn: 0.45,
		down: -0.02,
		away: 1,
		...spring,
		sun: [35, -110],
	},
} as const;

function keep(name: string, url: string) {
	const path = evidencePath(`avatar-walk-garden-2026-12-24/${name}.png`);
	mkdirSync(dirname(path), { recursive: true });
	writeFileSync(path, Buffer.from(url.split(",")[1]!, "base64"));
}

test("the court by morning, noon, against the sun, in rain and in snow", async ({
	page,
}) => {
	const errors = await open(page, [1920, 1080]);
	for (const [name, state] of Object.entries(looks)) {
		const { url, error } = await page.evaluate(
			(state) => window.garden.shot(state),
			state,
		);
		keep(name, url);
		expect({ name, error, errors }).toEqual({ name, error: 0, errors: [] });
	}
});

/** One garden of each sort, ended and raked in all the ways there are. */
const gardens = [
	{ theme: "islands", fence: "bamboo", bed: "scales" },
	{ theme: "shore", fence: "earth", bed: "waves" },
	{ theme: "cape", fence: "hedge", bed: "surf" },
	{ theme: "coast", fence: "open", bed: "scales" },
	{ theme: "heap", fence: "open", bed: "bands" },
	{ theme: "lawn", fence: "bamboo", bed: "rows" },
	{ theme: "brook", fence: "open", bed: "waves" },
	{ theme: "pool", fence: "open", bed: "rows" },
	{ theme: "moss", fence: "open", bed: "rows" },
	{ theme: "board", fence: "white", bed: "rows" },
	{ theme: "empty", fence: "white", bed: "checks" },
] as const;
const wide = {
	...spring,
	right: -7,
	turn: 0.35,
	down: 0.14,
	sun: [38, -130],
} as const;
for (const garden of gardens)
	test(`a garden of the sort "${garden.theme}", from its middle and along the veranda`, async ({
		page,
	}) => {
		const errors = await open(page, [1920, 1080], garden);
		for (const [name, state] of Object.entries({
			wide,
			"wide-left": { ...wide, right: 7, turn: -0.35 },
			along: { ...looks.along, right: -20 },
			snow: { ...looks.snow, right: 3 },
		})) {
			const { url, error } = await page.evaluate(
				(state) => window.garden.shot(state),
				state,
			);
			keep(`${garden.theme}-${name}`, url);
			expect({ name, error, errors }).toEqual({ name, error: 0, errors: [] });
		}
	});

test("the court on a telephone held upright", async ({ page }) => {
	const errors = await open(page, [590, 1280]);
	const { url, error } = await page.evaluate(
		(state) => window.garden.shot(state),
		looks.morning,
	);
	keep("upright", url);
	expect({ error, errors }).toEqual({ error: 0, errors: [] });
});

/** What a walker goes in a picture, at 24 of them a second, and what the head goes up or down in one at the most. */
const STEP = 0.98 / 24;
const BOB = 0.004;
test("the raked sand does not flicker as one walks by, however fine its lines are", async ({
	page,
}) => {
	// (A small picture is the hardest: its lines are the finest.)
	const errors = await open(page, [960, 540]);
	const by = { ...looks.morning, right: 3.6, turn: 0, down: 0.2 };
	/** Nothing but sand far off, before the wall. */
	const far = [0.33, 0.46] as const;
	for (const [name, sun] of Object.entries({
		aslant: [24, 70],
		against: [22, 10],
		high: [58, 150],
	} as const)) {
		const [faded, raw] = await page.evaluate(
			([state, move, band]) =>
				[false, true].map((raw) =>
					window.garden.flicker(state, 12, move, band, raw),
				),
			[{ ...by, sun }, [STEP, BOB], far] as const,
		);
		// As they are, the lines far off weave a pattern that swims as the head goes up and down.
		expect(faded!.usual, name).toBeLessThan(raw!.usual / 3);
		expect(faded!.usual, name).toBeLessThan(0.3);
		expect(faded!.most, name).toBeLessThan(4);
	}
	expect(errors).toEqual([]);
	keep("flicker", (await page.evaluate((s) => window.garden.shot(s), by)).url);
});

test("no way of raking flickers more than its lines do by passing", async ({
	page,
}) => {
	const by = { ...looks.morning, right: 3.6, turn: 0, down: 0.2 };
	for (const look of [
		{ theme: "islands", fence: "earth", bed: "waves" },
		{ theme: "islands", fence: "earth", bed: "scales" },
		{ theme: "cape", fence: "hedge", bed: "surf" },
		{ theme: "empty", fence: "earth", bed: "bands" },
		{ theme: "empty", fence: "earth", bed: "checks" },
	] as const) {
		// Lines that run away from one go by at every step, and that is to be seen. The same drawn nine times as fine shows how much.
		const found = [];
		for (const finer of [1, 3]) {
			const errors = await open(
				page,
				[960 * finer, 540 * finer],
				look,
				7,
				true,
			);
			found.push(
				await page.evaluate(
					([state, move, block]) =>
						window.garden.flicker(state, 8, move, [0.3, 0.46], false, block),
					[by, [STEP, BOB], 8 * finer] as const,
				),
			);
			expect(errors).toEqual([]);
		}
		const [drawn, fine] = found;
		expect.soft(drawn!.usual, look.bed).toBeLessThan(1.2 * fine!.usual + 0.1);
		expect.soft(drawn!.most, look.bed).toBeLessThan(1.2 * fine!.most + 0.3);
	}
});

test("the furrows before one are told apart at every hour, in the rain, and under a little snow", async ({
	page,
}) => {
	const errors = await open(page, [1920, 1080]);
	/** Sand by the picture's lower edge, on the right: there is no stone there. */
	const box = [0.55, 0.02, 0.75, 0.12] as const;
	for (const [name, least] of [
		["morning", 0.5],
		["noon", 0.25],
		["against", 0.5],
		["rain", 0.35],
		["snow", 0.04],
	] as const) {
		const relief = await page.evaluate(
			([state, box]) => window.garden.relief(state, box),
			[{ ...looks[name], away: 0 }, box] as const,
		);
		expect(relief, name).toBeGreaterThan(least);
	}
	expect(errors).toEqual([]);
});

for (const garden of gardens)
	test(`a picture of the sort "${garden.theme}" is done in time`, async ({
		page,
	}) => {
		const errors = await open(page, [1920, 1080], garden);
		for (const [name, state] of Object.entries({
			wide,
			rain: looks.rain,
			along: { ...looks.along, right: -20 },
		}))
			expect(
				await page.evaluate((state) => window.garden.time(state, 24), state),
				name,
			).toBeLessThan(1000 / 24);
		expect(errors).toEqual([]);
	});
