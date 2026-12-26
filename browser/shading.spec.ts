/** How whoever is on a stage is shaded, in numbers: ../spec/theater-shading-2026-12-25.md has where the lines come from. */
import { expect, type Page, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileAt, workers } from "./files";
import type {} from "./shading.fixture";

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
	directory = mkdtempSync(join(tmpdir(), "eumenes-shading-"));
	execFileSync(
		"bun",
		[
			"build",
			join(import.meta.dirname, "shading.fixture.ts"),
			...workers,
			"--target=browser",
			"--entry-naming=[name].[ext]",
			`--outdir=${directory}`,
		],
		{ stdio: "pipe" },
	);
	await page.route("http://127.0.0.1/**", (route) => {
		const { pathname } = new URL(route.request().url());
		if (pathname === "/shading.fixture.js")
			return route.fulfill({ path: join(directory, pathname) });
		if (pathname === "/people.bin")
			return route.fulfill({ path: join(root, "scripts/people/people.bin") });
		return route.fulfill(
			fileAt(directory, pathname) ?? {
				contentType: "text/html",
				body: '<body></body><script type="module" src="/shading.fixture.js"></script>',
			},
		);
	});
	await page.goto("http://127.0.0.1/");
	await page.waitForFunction(() => "shading" in window);
});
test.afterAll(async () => {
	await page.close();
	rmSync(directory, { recursive: true, force: true });
});
test.afterEach(() => expect(complaints.splice(0)).toEqual([]));

const open = (name: string) =>
	page.evaluate(async (name) => {
		await window.stages.open(name, 7, [1920, 1080]);
		window.stages.picture(1, "wide");
	}, name);
const mean = (all: readonly number[]) =>
	all.reduce((sum, one) => sum + one, 0) / all.length;
type Lit = { way: readonly number[]; bright: number }[];
const towards = (all: Lit, way: readonly number[]) => {
	const along = (o: Lit[number]) =>
		o.way.reduce((sum, k, i) => sum + k * way[i]!, 0);
	const [to, off] = [0.6, -0.6].map((least) =>
		mean(
			all
				.filter((o) => (least > 0 ? along(o) > least : along(o) < least))
				.map(({ bright }) => bright),
		),
	);
	return to! / off!;
};

for (const [name, times] of [
	["garden-pond", [1, 3]],
	["old-house", [1, 3]],
	["river-bank", [0, 1]],
	["station-platform", [1, 3]],
	["stone-square", [1, 3]],
	["temple-veranda", [1, 3]],
	["waterfall-basin", [1, 3]],
] as const)
	test(`${name}: it is dark round shoes, and nowhere else`, async () => {
		await open(name);
		for (const time of times) {
			// (In the old house the second one stands behind the table.)
			const all = await page.evaluate(
				([time, who]) => window.shading.feet(time, who),
				[time, name === "old-house" ? 0 : 1] as const,
			);
			const of = (from: number, to: number) =>
				all.flatMap(({ off, dark }) => (off >= from && off < to ? [dark] : []));
			expect(of(0, 0.05).length).toBeGreaterThan(20);
			expect(mean(of(0, 0.05))).toBeGreaterThan(0.2);
			// (On each side for itself: here darker and there brighter is no whole.)
			for (let side = 0; side < 8; side++) {
				const there = all.filter(
					(o) => o.side === side && o.off >= 0.58 && o.off < 0.8,
				);
				if (there.length < 20) continue;
				expect(Math.abs(mean(there.map(({ dark }) => dark)))).toBeLessThan(
					0.02,
				);
			}
		}
	});

test("on a veranda, where no sun falls, whoever is there has a light and a dark side", async () => {
	await open("temple-veranda");
	const all = await page.evaluate(() => {
		const [x, y, z] = window.shading.stand()[1]!;
		return (["morning", "day", "evening"] as const).map((time) =>
			window.shading.ball(time, [x, y + 1.15, z]),
		);
	});
	for (const lit of all) {
		const sorted = lit.map(({ bright }) => bright).toSorted((a, b) => a - b);
		const [dark, light] = [sorted.slice(0, 40), sorted.slice(-80)].map(mean);
		expect(dark! / light!).toBeLessThan(0.85);
	}
});

test("no edge of a shadow or of the sun goes across a face", async () => {
	await open("station-platform");
	const all = await page.evaluate(() => {
		const { stand, ball } = window.shading;
		const [x, y, z] = stand()[2]!;
		// (The shelter's roof throws its edge somewhere here: over a body, and never over a head.)
		return [0, 0.3, 0.6, 0.9, 1.2].flatMap((off) =>
			(["day", "evening"] as const).map((time) =>
				ball(time, [x + off, y + 1.5, z + off], { head: true }),
			),
		);
	});
	for (const lit of all) {
		// Brow, nose and mouth, one under the other.
		const [brow, mouth] = [0.45, -0.45].map((high) =>
			mean(
				lit
					.filter(
						({ way }) =>
							Math.abs(way[0]!) < 0.25 &&
							Math.abs(way[1]! - high) < 0.15 &&
							way[2]! > 0,
					)
					.map(({ bright }) => bright),
			),
		);
		expect(Math.abs(mouth! / brow! - 1)).toBeLessThan(0.12);
	}
});

/** Without what the stage's lamps give, and as if a shadow of the stage's lay on it. */
const but = {
	lamps: [
		"= stageLamps(vStage, light, way);",
		"= 0.0 * stageLamps(vStage, light, way);",
	],
	sun: ["uShadowStrength * dark;", "uShadowStrength;"],
} as const;

// (Where somebody stands who has a lamp near.)
for (const [name, who] of [
	["garden-pond", 0],
	["old-house", 1],
	["station-platform", 0],
	["stone-square", 4],
	["temple-veranda", 0],
] as const)
	test(`${name}: at night a lamp lights the side that looks to it`, async () => {
		await open(name);
		// Of the lamps' own light alone: without them too one side is brighter, that to the open sky.
		const lit = await page.evaluate(
			([who, but]) => {
				const { stand, ball } = window.shading;
				const [x, y, z] = stand()[who]!;
				return (
					[
						[0, 0.25, 1],
						[1, 0.25, 0],
						[-1, 0.25, 0],
						[0, 0.25, -1],
					] as const
				).flatMap((from) => {
					const at = [x, y + 1.15, z] as const;
					const without = ball("night", at, { from, but });
					return ball("night", at, { from }).map(({ way, bright }, i) => ({
						way,
						bright: bright - without[i]!.bright,
					}));
				});
			},
			[who, but.lamps] as const,
		);
		const best = Math.max(
			...Array.from({ length: 16 }, (_, i) => {
				const a = (i * Math.PI) / 8;
				return towards(lit, [0.917 * Math.sin(a), 0.4, 0.917 * Math.cos(a)]);
			}),
		);
		// (From nowhere in particular it would be 1.4 at the most.)
		expect(best).toBeGreaterThan(1.7);
	});

test("clothes in the shade are two thirds as bright as in the sun", async () => {
	await open("river-bank");
	const all = await page.evaluate((but) => {
		const { stand, ball } = window.shading;
		const [x, y, z] = stand()[0]!;
		return (["morning", "day", "evening"] as const).map((time) =>
			[undefined, but].map((but) => ball(time, [x, y + 1.15, z], { but })),
		);
	}, but.sun);
	for (const [sun, shade] of all) {
		const [bright, dark] = [sun!, shade!].map((lit) =>
			mean(lit.map((o) => o.bright)),
		);
		expect(dark! / bright!).toBeGreaterThan(0.6);
		expect(dark! / bright!).toBeLessThan(0.72);
	}
});

/**
 * How bright the cheeks of the third of them were, morning to night, before there was any shade on anybody. (But for the
 * evenings of three: their sun has been low and red since, and it is by that light that faces are seen there.)
 */
const was = {
	"garden-pond": [132, 139, 133, 100],
	"old-house": [130, 144, 116, 114],
	"river-bank": [125, 139, 115, 99],
	"station-platform": [126, 140, 115, 121],
	"stone-square": [108, 118, 110, 106],
	"temple-veranda": [133, 139, 137, 128],
	"waterfall-basin": [110, 125, 124, 103],
} as const;
/** Of the others the second has the darkest skin that there is. */
const cast = [
	{ seed: 12, sex: -1, age: 72 },
	{ seed: 69, sex: 1, age: 45, origin: { black: 1 } },
	{ seed: 3, sex: -1, age: 18 },
	{ seed: 8, sex: -1, age: 30 },
];
for (const [name, cheeks] of Object.entries(was))
	test(`${name}: every face is made out in every shot, and none is darker than it was`, async () => {
		const all = await page.evaluate(
			async ([name, cast]) => {
				const { stages, shading } = window;
				await stages.open(name, 7, [1920, 1080], cast.length, cast);
				// (Four times of day in each of five weathers.)
				return Array.from({ length: 20 }, (_, time) => time).flatMap((time) =>
					stages
						.shots(name)
						.flatMap((shot) =>
							shading.faces(time, shot).map((one) => ({ time, shot, ...one })),
						),
				);
			},
			[name, cast] as const,
		);
		expect(all.filter(({ who }) => who === 1).length).toBeGreaterThan(4);
		for (const { time, shot, who, top, bright } of all) {
			const said = `${time} ${shot} ${who}`;
			expect.soft(top, said).toBeGreaterThan(60);
			if (who === 2 && shot === "wide" && time < 4)
				expect.soft(bright, said).toBeGreaterThan(0.95 * cheeks[time]!);
		}
	});

test("in the shade no throat is as if the sun fell on it, and no edge goes across a neck", async () => {
	// (Their necks are bare.)
	const bare = [12, 3, 8, 21, 34, 45].map((seed, i) => ({
		seed,
		sex: i % 2 ? 1 : -1,
		age: 25 + 9 * i,
		body: {},
		wear: { top: "tee", over: "none", necklace: "none" },
		hair: { kind: "buzz", hat: "none" },
		look: { beard: "none" },
	}));
	const all = await page.evaluate(async (cast) => {
		const { stages, shading } = window;
		await stages.open("temple-veranda", 7, [1920, 1080], cast.length, cast);
		return shading.throats("day");
	}, bare);
	expect(all).toHaveLength(bare.length);
	for (const [who, down] of all.entries()) {
		// From the chin over the painted shade of the jaw to the middle of the neck, but for the line of the jaw.
		const chin = mean(down.slice(2, 4).map(({ red }) => red));
		for (const { red, bright } of down.slice(4, 10))
			if (bright > 100) expect.soft(red / chin, `${who}`).toBeLessThan(1.1);
		// It only gets darker down the neck. (With an edge it was a quarter brighter there again.)
		if (who < 5)
			expect
				.soft(down[15]!.bright - down[13]!.bright, `${who}`)
				.toBeLessThan(5);
	}
});

test("no shade of the ground's lies on what lies there itself", async () => {
	for (const name of ["old-house", "stone-square"]) {
		await open(name);
		const most = await page.evaluate(() =>
			window.shading.lying("day", window.shading.stand()[1]!),
		);
		expect(most).toBeLessThan(0.01);
	}
});

test("it is dark where the legs of a table stand, and nowhere on the open floor", async () => {
	await open("old-house");
	const [legs, between, before] = await page.evaluate(() => {
		const row = (z: number, ...all: number[]) =>
			window.shading.places(
				"day",
				[0.5, 1.5, 3.4],
				[0.5, 0.2, 0.4],
				all.map((x) => [x, 0, z] as const),
			);
		return [
			row(0.3, 1.5, 1.6, 1.7),
			row(0.3, 0.8, 1, 1.2),
			row(1, 0.8, 1, 1.2),
		];
	});
	// (Without it 0.91: they are in the way of the light besides.)
	expect(mean(legs!) / mean(between!)).toBeLessThan(0.86);
	expect(Math.abs(mean(between!) / mean(before!) - 1)).toBeLessThan(0.05);
});

test("a shadow on somebody has no specks in it", async () => {
	// (On the platform the roof keeps the sun from all but their legs: there is less of it.)
	for (const [name, least, most] of [
		["station-platform", 2000, 15],
		["station-front", 5000, 60],
		["river-bank", 5000, 60],
	] as const) {
		await open(name);
		const { shade, strewn } = await page.evaluate(() =>
			window.shading.specks(1, "medium"),
		);
		expect(shade, name).toBeGreaterThan(least);
		expect(strewn, name).toBeLessThan(most);
	}
});
