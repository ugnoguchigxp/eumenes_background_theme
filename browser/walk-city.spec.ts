import { expect, test, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import {
	beforeDistrict,
	beginningOf,
	SHORT_OF,
} from "../src/themes/walk/beginning";
import { createStreet } from "../src/themes/walk/street";
import { evidencePath } from "./evidence";
import { fileAt, workers } from "./files";
import {
	AREA,
	RING,
	createRingRoad,
	type District,
} from "../src/parts/ringtown/kinds";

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
	directory = mkdtempSync(join(tmpdir(), "eumenes-walk-city-"));
	execFileSync(
		"bun",
		[
			"build",
			join(import.meta.dirname, "walk-city.fixture.ts"),
			...workers,
			`--outdir=${directory}`,
			"--entry-naming=[name].js",
			"--target=browser",
		],
		{ stdio: "pipe" },
	);
});
test.afterAll(() => rmSync(directory, { recursive: true, force: true }));

/** Opens the page; what it gives back waits for the picture, keeps it, and says what is known of the walk. */
async function open(page: Page) {
	const complaints: string[] = [];
	page.on("pageerror", (e) => complaints.push(e.message));
	page.on("console", (e) => {
		if (e.type() === "error" || /GL_INVALID|WebGL:/.test(e.text()))
			complaints.push(e.text());
	});
	await page.route("http://127.0.0.1/**", (route) => {
		const path = new URL(route.request().url()).pathname;
		if (path === "/walk-city.js")
			return route.fulfill({ path: join(directory, "walk-city.fixture.js") });
		const own = fileAt(directory, path);
		if (own) return route.fulfill(own);
		return route.fulfill({
			contentType: "text/html; charset=utf-8",
			body: '<body></body><script type="module" src="/walk-city.js"></script>',
		});
	});
	await page.goto("http://127.0.0.1/");
	await page.waitForFunction(() => "walkCity" in window);
	return async (name: string) => {
		expect(await page.evaluate(() => window.walkCity.shown())).toBe(true);
		const { url, ...seen } = await page.evaluate(() => window.walkCity.look());
		const file = evidencePath(`walk-city/${name}.png`);
		mkdirSync(dirname(file), { recursive: true });
		writeFileSync(file, Buffer.from(url.split(",")[1]!, "base64"));
		expect(complaints).toEqual([]);
		expect(seen.error).toBe(0);
		expect(seen.lost).toBe(false);
		return seen;
	};
}

/** A walk just begun, the one of number `seed`: a little on from the place where that one sets out. */
function expectBegun(walked: number, seed: number, from = beginningOf(seed)) {
	expect(walked).toBeGreaterThanOrEqual(from);
	expect(walked).toBeLessThan(from + 30);
}
/** The same through the city's stations: it sets out before the first of them. */
function expectAtStation(walked: number, seed: number) {
	const past = beginningOf(seed);
	const road = createStreet(seed, "station", past);
	const from = beforeDistrict(road, "station", past);
	expectBegun(walked, seed, from);
	expect(walked).toBeLessThan(from + SHORT_OF);
}

test("the walk goes into the city and out into the country again, on one canvas", async ({
	page,
}) => {
	test.setTimeout(180_000);
	const look = await open(page);
	await page.evaluate(() =>
		window.walkCity.begin(
			{ land: "cyberpunk", time: "night", weather: "drizzle" },
			4,
			60,
			[1280, 720],
		),
	);
	const night = await look("city-night");
	expect(night.walked).toBeGreaterThan(60);
	expect(night.gait!.speed).toBeGreaterThan(0.5);
	// The lamps fall on the figure, dimly and not in the sun's place.
	expect(night.light[3]).toBeGreaterThan(0.05);
	expect(night.light[3]).toBeLessThan(0.4);

	await page.evaluate(() => window.walkCity.choose({ land: "nature" }));
	await page.evaluate(() => window.walkCity.go(14));
	const nature = await look("nature");
	expectBegun(nature.walked, 6);
	await page.evaluate(() => window.walkCity.choose({ land: "cyberpunk" }));
	await page.evaluate(() => window.walkCity.go(14));
	const again = await look("city-again");
	// Nothing of nature is kept.
	expect(again.held.textures).toBe(night.held.textures);
	expect(
		Math.abs(again.held.geometries! - night.held.geometries!),
	).toBeLessThan(30);
	// Another area of it is come to the same way, and drawn by the scene that is there.
	await page.evaluate(() => window.walkCity.choose({ cyberpunk: "station" }));
	await page.evaluate(() => window.walkCity.go(14));
	const station = await look("city-station");
	expectAtStation(station.walked, 8);
	expect(station.held.textures).toBe(night.held.textures);
	// What is chosen for a place where one does not walk now changes nothing.
	await page.evaluate(() => window.walkCity.choose({ nature: "seaside" }));
	await page.evaluate(() => window.walkCity.go(30));
	const on = await look("city-station-on");
	expect(on.walked).toBeGreaterThan(station.walked);
	expect(on.walked).toBeLessThan(station.walked + 10);
	// The same area once more is another walk to it.
	await page.evaluate(() => window.walkCity.again());
	await page.evaluate(() => window.walkCity.go(14));
	const anew = await look("city-station-again");
	expectAtStation(anew.walked, 9);
	expect(anew.held.textures).toBe(night.held.textures);
	expect(await page.evaluate(() => window.walkCity.end())).toEqual({});
});

test("the walk goes through the old town, on into the city and back, and keeps nothing of either", async ({
	page,
}) => {
	test.setTimeout(180_000);
	const look = await open(page);
	await page.evaluate(() =>
		window.walkCity.begin(
			{ land: "steampunk", time: "dusk", weather: "drizzle" },
			4,
			60,
			[1280, 720],
		),
	);
	const dusk = await look("town-dusk");
	expect(dusk.walked).toBeGreaterThan(60);
	expect(dusk.gait!.speed).toBeGreaterThan(0.5);
	expect(dusk.light[3]).toBeGreaterThan(0.05);
	await page.evaluate(() =>
		window.walkCity.choose({ time: "day", weather: "fine" }),
	);
	await page.evaluate(() => window.walkCity.go(200));
	await look("town-day");
	await page.evaluate(() => window.walkCity.choose({ land: "cyberpunk" }));
	await page.evaluate(() => window.walkCity.go(14));
	await look("city-after-town");
	await page.evaluate(() => window.walkCity.choose({ land: "steampunk" }));
	await page.evaluate(() => window.walkCity.go(14));
	const again = await look("town-again");
	expectBegun(again.walked, 7);
	expect(again.held.textures).toBe(dusk.held.textures);
	expect(Math.abs(again.held.geometries! - dusk.held.geometries!)).toBeLessThan(
		60,
	);
	expect(await page.evaluate(() => window.walkCity.end())).toEqual({});
});

test("the walk goes round the space station, whatever the weather on Earth, and keeps nothing of it", async ({
	page,
}) => {
	test.setTimeout(180_000);
	const look = await open(page);
	await page.evaluate(() =>
		window.walkCity.begin(
			{ land: "spacestation", time: "day", weather: "rain" },
			4,
			20,
			[1280, 720],
		),
	);
	const day = await look("station-day");
	expect(day.walked).toBeGreaterThan(20);
	expect(day.gait!.speed).toBeGreaterThan(0.5);
	expect(day.light[3]).toBeGreaterThan(0.3);
	await page.evaluate(() =>
		window.walkCity.choose({ time: "night", weather: "snow" }),
	);
	await page.evaluate(() => window.walkCity.go(200));
	const night = await look("station-night");
	expect(night.light[3]).toBeLessThan(day.light[3]!);
	await page.evaluate(() => window.walkCity.choose({ land: "steampunk" }));
	await page.evaluate(() => window.walkCity.go(14));
	await look("town-after-station");
	await page.evaluate(() => window.walkCity.choose({ land: "spacestation" }));
	await page.evaluate(() => window.walkCity.go(14));
	const again = await look("station-again");
	expectBegun(again.walked, 7);
	expect(await page.evaluate(() => window.walkCity.end())).toEqual({});
	// What is held depends on what has come into view: one that sets out right there holds as much.
	await page.evaluate(
		(start) =>
			window.walkCity.begin(
				{ land: "spacestation", time: "night", weather: "snow" },
				6,
				start,
				[1280, 720],
			),
		beginningOf(7),
	);
	const fresh = await look("station-fresh");
	expect(again.held.textures).toBe(fresh.held.textures);
	expect(
		Math.abs(again.held.geometries! - fresh.held.geometries!),
	).toBeLessThan(60);
	expect(await page.evaluate(() => window.walkCity.end())).toEqual({});
});

test("the walk goes through the hangar, whatever the weather on Earth, and keeps nothing of it", async ({
	page,
}) => {
	test.setTimeout(180_000);
	const look = await open(page);
	await page.evaluate(() =>
		window.walkCity.begin(
			{ land: "hangar", time: "day", weather: "rain" },
			4,
			2,
			[1280, 720],
		),
	);
	const day = await look("hangar-day");
	expect(day.walked).toBeGreaterThan(2);
	expect(day.gait!.speed).toBeGreaterThan(0.5);
	expect(day.light[3]).toBeGreaterThan(0.3);
	await page.evaluate(() =>
		window.walkCity.choose({ time: "night", weather: "snow" }),
	);
	await page.evaluate(() => window.walkCity.go(200));
	const night = await look("hangar-night");
	expect(night.light[3]).toBeLessThan(day.light[3]!);
	await page.evaluate(() => window.walkCity.choose({ land: "steampunk" }));
	await page.evaluate(() => window.walkCity.go(14));
	await look("town-after-hangar");
	await page.evaluate(() => window.walkCity.choose({ land: "hangar" }));
	await page.evaluate(() => window.walkCity.go(14));
	const again = await look("hangar-again");
	expectBegun(again.walked, 7);
	expect(await page.evaluate(() => window.walkCity.end())).toEqual({});
	// Its rooms one after the other. Of a thousand places in the picture few flicker, for all their gratings, railings and lamps.
	for (const [name, start] of [
		["floor", 30],
		["scrap", 150],
		["gantry", 262],
		["guns", 370],
		["command", 486],
		["tunnel", 538],
	] as const) {
		await page.evaluate(
			(start) =>
				window.walkCity.begin(
					{ land: "hangar", time: "day", weather: "clear" },
					4,
					start,
					[1280, 720],
				),
			start,
		);
		await look(`hangar-${name}`);
		const { perMille, changed } = await page.evaluate(() =>
			window.walkCity.shimmer(),
		);
		expect(changed, name).toBeGreaterThan(0.3);
		expect(perMille, name).toBeLessThan(2);
	}
	expect(await page.evaluate(() => window.walkCity.end())).toEqual({});
});

test("the walk goes through a temple's gardens, under its roofs when it rains, and keeps nothing of them", async ({
	page,
}) => {
	test.setTimeout(180_000);
	const look = await open(page);
	await page.evaluate(() =>
		window.walkCity.begin(
			{ land: "garden", time: "day", weather: "rain" },
			3,
			2,
			[1280, 720],
		),
	);
	const day = await look("garden-gate");
	expect(day.walked).toBeGreaterThan(2);
	expect(day.gait!.speed).toBeGreaterThan(0.5);
	await page.evaluate(() =>
		window.walkCity.choose({ garden: "court", time: "night" }),
	);
	await page.evaluate(() => window.walkCity.go(200));
	const night = await look("garden-court-night");
	expect(night.light[3]).toBeLessThan(day.light[3]!);
	await page.evaluate(() => window.walkCity.choose({ land: "nature" }));
	await page.evaluate(() => window.walkCity.go(14));
	await look("nature-after-garden");
	await page.evaluate(() => window.walkCity.choose({ land: "garden" }));
	await page.evaluate(() => window.walkCity.go(14));
	await look("garden-again");
	expect(await page.evaluate(() => window.walkCity.end())).toEqual({});
});

test("hardly anything flickers in a temple's gardens as one walks through them", async ({
	page,
}) => {
	test.setTimeout(240_000);
	const look = await open(page);
	// One place after the other: the furrows, the fences and the roofs are full of what is small.
	// (Between two posts of a veranda: one that passes close by counts for more than all that.)
	for (const [name, start] of [
		["tiled", 4],
		["pond", 58],
		["bridge", 74],
		["court-a", 112],
		["corridor", 162],
		["court-b", 192],
		["pagoda", 242],
		["pagoda-near", 318],
		["bamboo", 386],
		["court-c", 442],
		["court-d", 522],
		["cedars", 576],
		["fenced", 646],
	] as const) {
		await page.evaluate(
			(start) =>
				window.walkCity.begin(
					{ land: "garden", time: "day", weather: "clear" },
					3,
					start,
					[1280, 720],
				),
			start,
		);
		await look(`garden-${name}`);
		const { perMille, changed } = await page.evaluate(() =>
			window.walkCity.shimmer(),
		);
		expect.soft(changed, name).toBeGreaterThan(0.05);
		expect.soft(perMille, name).toBeLessThan(0.6);
	}
	expect(await page.evaluate(() => window.walkCity.end())).toEqual({});
});

test("the sky over a garden is blue, with clouds in it, but in a fog it is all of one grey", async ({
	page,
}) => {
	test.setTimeout(120_000);
	const look = await open(page);
	/** Of the open sky beside the pagoda: by how much its reds differ from place to place, and how blue it is. */
	const seen = async (weather: "clear" | "fog") => {
		await page.evaluate(
			(weather) =>
				window.walkCity.begin(
					{ land: "garden", time: "day", weather, season: "summer" },
					3,
					290,
					[1280, 720],
				),
			weather,
		);
		await look(`garden-sky-${weather}`);
		return page.evaluate(async () => {
			const { url } = window.walkCity.look();
			const picture = await createImageBitmap(await (await fetch(url)).blob());
			const flat = new OffscreenCanvas(1280, 720).getContext("2d")!;
			flat.drawImage(picture, 0, 0, 1280, 720);
			const places = Array.from({ length: 48 }, (_, k) => {
				const [across, down] = [k % 8, Math.floor(k / 8)];
				const all = flat.getImageData(590 + 30 * across, 5 + 42 * down, 20, 20);
				return [0, 1, 2].map(
					(c) =>
						all.data.reduce((sum, v, i) => (i % 4 === c ? sum + v : sum), 0) /
						400,
				) as [number, number, number];
			});
			const reds = places.map(([red]) => red);
			return {
				apart: Math.max(...reds) - Math.min(...reds),
				blue: Math.min(...places.map(([red, , blue]) => blue - red)),
			};
		});
	};
	const [clear, fog] = [await seen("clear"), await seen("fog")];
	expect(clear.blue).toBeGreaterThan(30);
	expect(clear.apart).toBeGreaterThan(12);
	expect(fog.blue).toBeLessThan(25);
	expect(fog.apart).toBeLessThan(8);
	expect(await page.evaluate(() => window.walkCity.end())).toEqual({});
});

test("the walk goes through a house as one as small as a thumb, dry in every room when it rains, and keeps nothing of it", async ({
	page,
}) => {
	test.setTimeout(180_000);
	const look = await open(page);
	await page.evaluate(() =>
		window.walkCity.begin(
			{ land: "tiny", time: "day", weather: "rain" },
			3,
			10,
			[1280, 720],
		),
	);
	const day = await look("tiny-day");
	expect(day.walked).toBeGreaterThan(10);
	expect(day.gait!.speed).toBeGreaterThan(0.5);
	await page.evaluate(() =>
		window.walkCity.choose({ tiny: "living", time: "night" }),
	);
	await page.evaluate(() => window.walkCity.go(200));
	const night = await look("tiny-living-night");
	// (By the lamp one stands in more light than by a window when it rains, but the room is dark round it.)
	expect(night.light[6]).toBeGreaterThan(day.light[6]!);
	await page.evaluate(() => window.walkCity.choose({ land: "nature" }));
	await page.evaluate(() => window.walkCity.go(14));
	await look("nature-after-tiny");
	await page.evaluate(() => window.walkCity.choose({ land: "tiny" }));
	await page.evaluate(() => window.walkCity.go(14));
	await look("tiny-again");
	expect(await page.evaluate(() => window.walkCity.end())).toEqual({});
	// One room after the other: the weave of the mats, the rows of books and the basket's bars are full of what is small.
	for (const [name, at] of [
		["bedroom", 14],
		["kids", 134],
		["study", 232],
		["living", 382],
		["kitchen", 520],
		["entry", 667],
		["garden", 760],
	] as const) {
		await page.evaluate(
			(start) =>
				window.walkCity.begin(
					{ land: "tiny", time: "day", weather: "clear" },
					3,
					start,
					[1280, 720],
				),
			at,
		);
		await look(`tiny-${name}`);
		const { perMille, changed } = await page.evaluate(() =>
			window.walkCity.shimmer(),
		);
		expect.soft(changed, name).toBeGreaterThan(0.05);
		expect.soft(perMille, name).toBeLessThan(1.2);
	}
	expect(await page.evaluate(() => window.walkCity.end())).toEqual({});
});

/** Of a thousand places in the picture so many may flicker, in the areas with the most that is small. */
const flickering: Partial<Record<District, number>> = {
	lift: 1.5,
	homes: 2.5,
	farm: 11,
	woods: 1.5,
	water: 1.5,
	works: 1.6,
};
test("little flickers in the space station as one walks", async ({ page }) => {
	test.setTimeout(180_000);
	const look = await open(page);
	// (A walk's first road goes through the land it has by default: that of the ring is its second.)
	const areas = createRingRoad(5).stretches(0, RING);
	for (const [district, most] of Object.entries(flickering)) {
		const { from } = areas.find((area) => area.district === district)!;
		await page.evaluate(
			(start) =>
				window.walkCity.begin(
					{ land: "spacestation", time: "day", weather: "clear" },
					4,
					start,
					[1280, 720],
				),
			from + AREA * 0.14,
		);
		await look(`station-${district}`);
		const { perMille, changed } = await page.evaluate(() =>
			window.walkCity.shimmer(),
		);
		expect(changed).toBeGreaterThan(0.05);
		expect(perMille, district).toBeLessThan(most);
	}
	expect(await page.evaluate(() => window.walkCity.end())).toEqual({});
});

test("a land chosen while another one is still being made is the one that comes", async ({
	page,
}) => {
	test.setTimeout(180_000);
	const look = await open(page);
	await page.evaluate(() =>
		window.walkCity.begin(
			{ land: "nature", time: "day", weather: "clear" },
			4,
			60,
			[640, 360],
		),
	);
	const nature = await look("nature-first");
	await page.evaluate(() => {
		window.walkCity.choose({ land: "steampunk" });
		// (The old picture is out, and the town only begins to load.)
		window.walkCity.go(14);
		window.walkCity.choose({ land: "nature" });
		window.walkCity.go(2);
	});
	const again = await look("nature-instead");
	expectBegun(again.walked, 6);
	expect(again.held.textures).toBe(nature.held.textures);
	// The town, chosen once more, does come.
	await page.evaluate(() => window.walkCity.choose({ land: "steampunk" }));
	await page.evaluate(() => window.walkCity.go(14));
	const town = await look("town-at-last");
	expect(town.held.textures).not.toBe(nature.held.textures);
	expect(await page.evaluate(() => window.walkCity.end())).toEqual({});
});
