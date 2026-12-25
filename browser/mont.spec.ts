import { expect, test, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import type { SceneryChoice } from "../src/parts/climate/choice";
import { evidencePath } from "./evidence";
import { fileAt, workers } from "./files";
import type { MontPlace } from "../src/themes/mont/environment";
import type {} from "./mont.fixture";

test.use({
	viewport: { width: 1280, height: 720 },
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

type Spot = [number, number, number];
/** Where one stands on the way, and what one looks at: metres, x east, y up, z south. */
const views: Record<string, [Spot, Spot]> = {
	bridge: [
		[70.9, 11.1, 364.7],
		[-39, 75, -10],
	],
	middle: [
		[1.3, 9.7, 266.8],
		[-39, 60, -10],
	],
	sands: [
		[-46, 8.8, 195],
		[-30, 50, -10],
	],
	foot: [
		[-60, 9.6, 118],
		[-20, 30, 40],
	],
};
/** The most triangles for a picture: ../spec/mont-saint-michel-2026-12-24.md. With fewer than the least something is
 * missing: the island alone has 120,000, and no picture leaves half of them out. */
const [LEAST, MOST] = [60_000, 600_000];
/** The pictures are looked at in this size: a window far off is still one picture element. */
const [WIDE, HIGH] = [640, 360];

let directory: string;
let page: Page;
const complaints: string[] = [];
test.beforeAll(async ({ browser }) => {
	directory = mkdtempSync(join(tmpdir(), "eumenes-mont-"));
	mkdirSync(evidencePath("mont"), { recursive: true });
	execFileSync(
		"bun",
		[
			"build",
			join(import.meta.dirname, "mont.fixture.ts"),
			...workers,
			`--outdir=${directory}`,
			"--entry-naming=[name].js",
			"--target=browser",
		],
		{ stdio: "pipe" },
	);
	page = await browser.newPage();
	page.on("pageerror", (e) => complaints.push(e.message));
	page.on("console", (e) => {
		if (e.type() === "error" || /GL_INVALID|WebGL:|unavailable/.test(e.text()))
			complaints.push(e.text());
	});
	await page.route("http://127.0.0.1/**", (route) => {
		const path = new URL(route.request().url()).pathname;
		if (path === "/mont.js")
			return route.fulfill({ path: join(directory, "mont.fixture.js") });
		return route.fulfill(
			fileAt(directory, path) ?? {
				contentType: "text/html; charset=utf-8",
				body: '<body style="margin:0"></body><script type="module" src="/mont.js"></script>',
			},
		);
	});
	await page.goto("http://127.0.0.1/");
	await page.waitForFunction(() => "mont" in window);
});
test.afterAll(async () => {
	await page.close();
	rmSync(directory, { recursive: true, force: true });
});
test.afterEach(() => expect(complaints.splice(0)).toEqual([]));

/** Draws a view and keeps it to be looked at; its pixels are given back, small. */
async function drawn(
	name: string,
	view: keyof typeof views,
	choice: Partial<SceneryChoice>,
	day?: number,
) {
	const [eye, to] = views[view]!;
	const { url, triangles, error } = await page.evaluate(
		(asked) => window.mont.picture(asked),
		{ eye, to, choice, day, size: [1280, 720] as [number, number] },
	);
	expect(error).toBe(0);
	expect(triangles).toBeGreaterThan(LEAST);
	expect(triangles).toBeLessThan(MOST);
	const picture = sharp(Buffer.from(url.split(",")[1]!, "base64"));
	await picture.webp({ quality: 88 }).toFile(evidencePath(`mont/${name}.webp`));
	const pixels = await picture
		.clone()
		.resize(WIDE, HIGH)
		.removeAlpha()
		.raw()
		.toBuffer();
	/** The picture elements of a part of it, from 0 to 1 across and down. */
	const part = (x0: number, y0: number, x1: number, y1: number) => {
		const all: Spot[] = [];
		for (let y = Math.floor(y0 * HIGH); y < y1 * HIGH; y++)
			for (let x = Math.floor(x0 * WIDE); x < x1 * WIDE; x++)
				all.push([
					...pixels.subarray((y * WIDE + x) * 3, (y * WIDE + x) * 3 + 3),
				] as Spot);
		return all;
	};
	return {
		part,
		mean(...of: Parameters<typeof part>) {
			const all = part(...of);
			return [0, 1, 2].map(
				(c) => all.reduce((sum, one) => sum + one[c]!, 0) / all.length,
			) as Spot;
		},
	};
}
const bright = ([r, g, b]: Spot) => (r + g + b) / 3;
/** How much the picture elements of a part, given row by row, differ from the one before each: walls and windows do, the
 * sky and the sand hardly. */
const rough = (all: Spot[]) =>
	all
		.slice(1)
		.reduce((sum, one, k) => sum + Math.abs(bright(one) - bright(all[k]!)), 0) /
	all.length;

test("the island is seen from every stretch of the way", async () => {
	for (const view of Object.keys(views)) {
		const { mean, part } = await drawn(view, view, {
			time: "day",
			season: "summer",
		});
		const all = bright(mean(0, 0, 1, 1));
		expect(all, view).toBeGreaterThan(60);
		expect(all, view).toBeLessThan(200);
		// One looks at the island's middle, so there it stands: the sky and the sand have a tenth of that.
		expect(rough(part(0.44, 0.35, 0.56, 0.6)), view).toBeGreaterThan(5);
	}
});

test("day and night, the seasons and the weather change it", async () => {
	const at = (name: string, choice: Partial<SceneryChoice>) =>
		drawn(`middle-${name}`, "middle", choice);
	const day = await at("day", { time: "day", season: "autumn" });
	const night = await at("night", { time: "night", season: "autumn" });
	expect(bright(night.mean(0, 0, 1, 1))).toBeLessThan(
		bright(day.mean(0, 0, 1, 1)) * 0.3,
	);
	// By night windows are lit in the village.
	const lit = night
		.part(0.5, 0.55, 0.85, 0.7)
		.filter(([r, , b]) => r > b + 25).length;
	expect(lit).toBeGreaterThan(5);
	const [red, , blue] = (
		await at("sunset", { time: "sunset", season: "summer" })
	).mean(0, 0.45, 0.2, 0.65);
	expect(red).toBeGreaterThan(blue);
	const ground = [0.05, 0.8, 0.35, 1] as const;
	const snow = await at("snow", {
		time: "day",
		season: "winter",
		weather: "snow",
	});
	expect(bright(snow.mean(...ground))).toBeGreaterThan(
		bright(day.mean(...ground)) * 1.1,
	);
	const rain = await at("rain", {
		time: "day",
		season: "summer",
		weather: "rain",
	});
	expect(bright(rain.mean(0, 0, 1, 0.3))).toBeLessThan(
		bright(day.mean(0, 0, 1, 0.3)),
	);
	await at("fog", { time: "morning", season: "spring", weather: "fog" });
});

test("in winter the oaks and the ash are bare, and so the rock behind them is lighter", async () => {
	const [summer, winter] = await Promise.all(
		(["summer", "winter"] as const).map((season) =>
			drawn(`foot-${season}`, "foot", {
				time: "day",
				season,
				weather: "cloudy",
			}),
		),
	);
	const wood = [0.3, 0.55, 0.52, 0.85] as const;
	expect(bright(winter!.mean(...wood))).toBeGreaterThan(
		bright(summer!.mean(...wood)) * 1.05,
	);
});

test("under the new moon the sea comes in over the sands, and under the half moon it stays out", async () => {
	const choice = { time: "sunset", season: "summer" } as const;
	const high = await drawn("tide-high", "middle", choice);
	const low = await drawn("tide-low", "middle", choice, 22);
	const apart = (...of: Parameters<typeof high.part>) => {
		const [ours, theirs] = [high.part(...of), low.part(...of)];
		return (
			ours.reduce(
				(sum, a, k) => sum + Math.abs(bright(a) - bright(theirs[k]!)),
				0,
			) / ours.length
		);
	};
	// The bay changes, and the rock and the abbey above it do not.
	expect(apart(0, 0.62, 0.2, 0.9)).toBeGreaterThan(
		apart(0.55, 0.1, 0.8, 0.45) + 12,
	);
});

/** The way in stretches: each is gone along by itself, so that none takes long. */
const stretches = [
	[0, 700],
	[700, 1100],
	[1100, 1500],
	[1500, 2100],
] as const;
for (const [from, to] of stretches)
	test(`what is left out from ${from} to ${to} metres on is not in sight there, and no picture is too much`, async () => {
		const { found, error } = await page.evaluate(
			(asked) => window.mont.tour(asked),
			{ every: 7, from, to, size: [640, 360], beside: true } as const,
		);
		expect(error).toBe(0);
		expect(found.length).toBeGreaterThan(50);
		// (A post's edge may fall on this side of a picture element or that.)
		expect(found.filter(({ off }) => off > 0.002)).toEqual([]);
		expect(found.filter(({ triangles }) => triangles > MOST)).toEqual([]);
	});

test("the theme walks its way, begins again at its end, stands still when asked and gives all back", async () => {
	const seen = await page.evaluate(async () => {
		const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
		const start = (await window.mont.long()) - 6;
		const layer = window.mont.theme(start);
		const canvas = layer.host.querySelector("canvas")!;
		layer.resize();
		let clock = 0;
		const step = (still = false) => layer.render((clock += 1 / 24), still);
		const until = async (when: () => boolean, most = 900) => {
			for (let k = 0; k < most; k++) {
				step();
				if (when()) return k;
				await wait(4);
			}
			throw new Error(`It never came to be: ${when}`);
		};
		await until(
			() => layer.walked > start + 1 && canvas.style.opacity === "",
			4000,
		);
		const gait = { ...layer.gait };
		const light = [...layer.light];
		// Out at the end, and in again on the bridge.
		const faded: number[] = [];
		await until(() => {
			if (canvas.style.opacity) faded.push(Number(canvas.style.opacity));
			return layer.walked < 10 && canvas.style.opacity === "";
		});
		const again = layer.walked;
		step(true);
		const stands = layer.walked;
		const moving = step(true);
		const after = { walked: layer.walked, gait: layer.gait };
		const held = layer.held;
		layer.dispose();
		return {
			gait,
			light,
			least: Math.min(...faded),
			fades: faded.length,
			again,
			stands,
			moving,
			after,
			held,
			left: layer.host.childElementCount,
			asked: layer.asked(),
			lost: layer.lost,
		};
	});
	expect(seen.gait.speed).toBeGreaterThan(0.5);
	expect(seen.light.every(Number.isFinite)).toBe(true);
	expect(seen.least).toBe(0);
	expect(seen.fades).toBeGreaterThan(10);
	expect(seen.again).toBeLessThan(10);
	expect(seen.after.walked).toBe(seen.stands);
	expect(seen.after.gait).toBeNull();
	expect(seen.moving).toBe(false);
	expect(seen.held.geometries).toBeGreaterThan(10);
	expect(seen.left).toBe(0);
	expect(seen.asked).toBeGreaterThan(0);
	expect(seen.lost).toBe(false);
});

test("what does not come is asked for again, and meanwhile one may go where it is not needed", async () => {
	let asked = 0;
	let open = false;
	await page.route(/street.*\.glb\.gz/, (route) => {
		asked++;
		return open ? route.fallback() : route.abort();
	});
	const goes = (place: MontPlace, most: number) =>
		page.evaluate(
			async ([place, most]) => {
				const layer = (window.montLayer ??= window.mont.theme());
				const canvas = layer.host.querySelector("canvas")!;
				layer.resize();
				layer.environment({ ...window.mont.choice, place });
				const from = performance.now();
				let clock = (window.montClock ??= 0);
				// (Until it stands there and is all to be seen.)
				let seen = false;
				while (!seen && performance.now() - from < most) {
					layer.render((clock += 1 / 24), false);
					seen = layer.gait !== null && canvas.style.opacity === "";
					await new Promise((r) => setTimeout(r, 8));
				}
				window.montClock = clock;
				return { seen, walked: layer.walked, lost: layer.lost };
			},
			[place, most] as const,
		);
	const waits = await goes("village", 2500);
	expect(waits.seen).toBe(false);
	expect(asked).toBeGreaterThan(1);
	const bridge = await goes("bridge", 10_000);
	expect(bridge.seen).toBe(true);
	expect(bridge.walked).toBeLessThan(10);
	open = true;
	await goes("village", 700);
	const village = await goes("village", 20_000);
	expect(village).toMatchObject({ seen: true, lost: false });
	expect(village.walked).toBeGreaterThan(290);
	await page.evaluate(() => window.montLayer!.dispose());
	await page.unroute(/street.*\.glb\.gz/);
	// (The browser itself tells of each that did not come.)
	expect(complaints.splice(0).filter((e) => !/ERR_FAILED/.test(e))).toEqual([]);
});

test("what draws the island gives back all that the card held for it", async () => {
	const { held, left } = await page.evaluate(() => window.mont.givenBack());
	expect(held.geometries).toBeGreaterThan(10);
	expect(held.textures).toBeGreaterThan(5);
	expect(left).toEqual({ ...held, geometries: 0, textures: 0 });
});

test("it tells when its context is lost", async () => {
	const lost = await page.evaluate(async () => {
		const layer = window.mont.theme();
		layer.resize();
		for (let k = 0; k < 200 && !layer.gait; k++) {
			layer.render(k / 24, false);
			await new Promise((r) => setTimeout(r, 10));
		}
		const before = { asked: layer.asked(), gait: layer.gait !== null };
		layer.host
			.querySelector("canvas")!
			.getContext("webgl2")!
			.getExtension("WEBGL_lose_context")!
			.loseContext();
		await new Promise((r) => setTimeout(r, 200));
		const out = {
			before,
			lost: layer.lost,
			asked: layer.asked(),
			gait: layer.gait,
		};
		layer.dispose();
		return out;
	});
	expect(lost.before.gait).toBe(true);
	expect(lost.lost).toBe(true);
	expect(lost.asked).toBe(lost.before.asked + 1);
	expect(lost.gait).toBeNull();
	// (three.js says so itself.)
	complaints.splice(0);
});
