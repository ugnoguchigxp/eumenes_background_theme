/** The stages: what is seen of them, and how long a picture takes. */
import { expect, type Page, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileAt, workers } from "./files";
import { styleNames } from "../src/rooms";
import { presets } from "../src/stages/grounds/presets";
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
	"bamboo-path",
	"cockpit",
	"cockpit-classic",
	"garden-pond",
	"kitchen",
	"mountain-trail",
	"old-house",
	"river-bank",
	"station-front",
	"station-hall",
	"station-platform",
	"steam-street",
	"stone-square",
	"temple-veranda",
	"waterfall-basin",
	...styleNames.map((style) => `room-${style}`),
	"room-outside",
	...Object.keys(presets),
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
				// (Those at the top of the bank have their backs to this one, and no face is in it.)
				const backs = shot === "up-the-bank" && when === "night";
				// (And here is hardly anybody but one in a coat that is all but black, or dark blue or red under trees: faces are seen to in ./shading.spec.ts.)
				const coat =
					/^(low-by|close-to)-the-pool$/.test(shot) ||
					/^(at|facing)-the-(grove|trail)-/.test(shot) ||
					(name.endsWith("-pond") && shot === "at-the-water");
				expect
					.soft(bright, said.at(-1))
					.toBeGreaterThan(coat ? 40 : backs ? 45 : 60);
			}
		// A second gone back to is as it was, whatever has been seen in between.
		const again = () =>
			page.evaluate(() => window.stages.picture(1, "medium", 1));
		const first = await again();
		await page.evaluate(() => {
			for (let i = 0; i < 24; i++)
				window.stages.picture(1, "wide", 1.2 + i / 12);
			for (const scene of [3, 9, 13]) window.stages.picture(scene, "above", 2);
		});
		expect((await again()) === first).toBe(true);
		// Nor does it matter whether one comes to it from before or from after, out of another weather and another wind.
		const [before, after] = await page.evaluate(() => {
			const { picture } = window.stages;
			return [7, 12].map((from) => {
				picture(from, "wide", 1);
				return picture(8, "wide", 1);
			});
		});
		expect(before === after).toBe(true);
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

/** Where in a shot open ground is seen, from left to right and from back to front. */
const open = {
	"bamboo-path": ["above", [-3, 3], [-0.9, 0.9]],
	"city-park": ["above", [-3, 3], [1.5, 4]],
	"front-steps": ["above", [-3, 3], [2.5, 5]],
	"garden-pond": ["above", [0.5, 5], [-1.5, 1.5]],
	"mountain-trail": ["above", [-9, -3], [2.5, 5]],
	"old-house": ["wide", [-2.5, 2.5], [2.5, 3.2]],
	"river-bank": ["above", [-3, 4], [-5.5, -2]],
	"lily-pond": ["above", [-3, 3], [1, 2.5]],
	"shopping-street": ["above", [-3, 3], [1.5, 4]],
	"station-front": ["above", [-3, 3], [2, 4]],
	"station-platform": ["above", [-3, 3], [0.6, 2.6]],
	"steam-street": ["above", [3, 6], [2.7, 3.6]],
	"stone-bridge": ["above", [4.2, 7], [-1, 3]],
	"stone-quay": ["above", [-3, 3], [1.5, 4]],
	"stone-square": ["above", [-5, 5], [2.5, 7]],
	"stone-town": ["above", [-3, 3], [1.5, 4]],
	"temple-veranda": ["wide", [-4, 4], [3.2, 6]],
	"waterfall-basin": ["above", [-8, -3.4], [2.8, 5.6]],
} as const;
/** Whoever looks from there to there sees only what is under a roof. */
const under = {
	"station-platform": {
		eye: [-1, 3.1, -1.2],
		to: [-1.6, 1.4, -3],
		fov: 40,
	},
	"old-house": { eye: [0, 1.6, 1.2], to: [1.8, 0, -0.6], fov: 40 },
	"temple-veranda": { eye: [0, 1.4, 1.2], to: [1.5, 0.2, -1.2], fov: 40 },
} as const;
/** Where nothing but sky is seen: no leaves in the wind, no fountain, and no white ground behind the snow. */
const bare = [
	{ eye: [0, 1.6, 4], to: [5, 13, 9], fov: 34 },
	{ eye: [0, 1.6, 4], to: [-5, 13, 9], fov: 34 },
] as const;
/** Where water or leaves move all the time, what falls on the land is seen from here and there. */
const dry = {
	"waterfall-basin": [
		{ eye: [-6, 1.6, -6], to: [-12, 1.4, 1], fov: 34 },
		{ eye: [-6, 7, -3], to: [-13, 1, 7], fov: 34 },
	],
	"city-park": bare,
	"front-steps": bare,
	"lily-pond": bare,
	"shopping-street": bare,
	"stone-bridge": bare,
	"stone-quay": bare,
	"stone-town": bare,
} as const;
/** The numbers of the fixture's scenes: by day under a cloudy sky, in rain and in snow. */
const closed = [5, 9, 13] as const;
for (const [name, [shot, x, z]] of Object.entries(open))
	test(`${name}: the evening is an evening, and it rains and snows where the sky is open`, async () => {
		const got = await page.evaluate(
			async ([name, shot, x, z, under, [far, down], scenes]) => {
				const { stages } = window;
				await stages.open(name, 7, [960, 540]);
				const ground = (scene: number) =>
					stages.ground(name, scene, shot, x, z);
				const stirs = (from: typeof far | typeof down | typeof under) =>
					scenes.map((scene) => (from ? stages.stirs(name, scene, from) : 0));
				return {
					tones: [1, 2, 3].map((scene) => stages.tone(name, scene, "wide")),
					ground: scenes.map(ground),
					open: stirs(far),
					above: stirs(down),
					under: stirs(under),
				};
			},
			[
				name,
				shot,
				x,
				z,
				under[name as keyof typeof under],
				dry[name as keyof typeof dry] ?? (["wide", "above"] as const),
				closed,
			] as const,
		);
		console.log(name, JSON.stringify(got));
		const [day, evening, night] = got.tones;
		if (name === "stone-square") {
			// (No sky is seen there, and its walls are yellow by day: its evening is told by the lamps.)
			expect.soft(evening!.bright).toBeLessThan(0.95 * day!.bright);
			expect.soft(evening!.red).toBeGreaterThan(1.25 * night!.red);
		} else if (name === "steam-street") {
			// (Nor there, and by night it has as many lamps as of an evening: it is no more than darker than by day.)
			expect.soft(evening!.bright).toBeLessThan(day!.bright);
			expect.soft(evening!.red).toBeGreaterThan(night!.red);
		} else expect.soft(evening!.red).toBeGreaterThan(1.25 * day!.red);
		// (Of grass under trees the low sun lights less than of stone.)
		const more = name === "lily-pond" ? 1.2 : 1.3;
		expect.soft(evening!.bright).toBeGreaterThan(more * night!.bright);

		const [dull, wet, white] = got.ground;
		expect.soft(dull!.many).toBeGreaterThan(200);
		expect.soft(wet!.bright).toBeLessThan(0.95 * dull!.bright);
		expect.soft(white!.white).toBeGreaterThan(0.6);
		for (const [still, ...falls] of [got.open, got.above])
			for (const fall of falls)
				expect.soft(fall).toBeGreaterThan(still! + 0.004);
		for (const fall of got.under) expect.soft(fall).toBeLessThan(0.002);
	});
