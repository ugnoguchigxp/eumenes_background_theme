/** The old farmhouse as a stage, on the page that plays a work: what is seen of it, and how long a picture takes. */
import { expect, test, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import type {} from "../scripts/play/page";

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

const root = join(import.meta.dirname, "..");
const folder = join(root, "verification-reports/play/house");
const times = ["morning", "day", "evening", "night"] as const;
const shots = ["wide", "medium", "above"] as const;
/** One on every mark, and the peach on the table, at every time of day in turn. */
const work = {
	format: 2,
	title: "The old house",
	seed: 4,
	cast: [
		["a", "おばあさん", { seed: 12, sex: -1, age: 72 }, "table"],
		["b", "おじいさん", { seed: 5, sex: 1, age: 76 }, "beside"],
		["c", "娘", { seed: 3, sex: -1, age: 18 }, "door"],
		["d", "母", { seed: 8, sex: -1, age: 30 }, "stove"],
		["e", "息子", { seed: 21, sex: 1, age: 40 }, "step"],
	].map(([id, name, person]) => ({ id, name, person })),
	props: [{ id: "peach", name: "桃", prop: "giant-peach" }],
	scenes: times.map((time) => ({
		id: time,
		title: time,
		stage: "old-house",
		time,
		begins: {
			at: {
				a: "table",
				b: "beside",
				c: "door",
				d: "stove",
				e: "step",
				peach: "table",
			},
		},
		beats: [
			{
				id: `${time}-rest`,
				events: [{ id: `${time}-wait`, do: "wait", long: "long" }],
			},
		],
	})),
};

const bad: string[] = [];
let page: Page;

test.beforeAll(async ({ browser }) => {
	test.setTimeout(120_000);
	mkdirSync(folder, { recursive: true });
	const [from, out] = ["work.json", "page.html"].map((name) =>
		join(folder, name),
	) as [string, string];
	writeFileSync(from, JSON.stringify(work));
	execFileSync("bun", ["scripts/play.ts", from, out], { cwd: root });
	page = await browser.newPage({ viewport: { width: 2560, height: 1440 } });
	page.on("pageerror", (e) => bad.push(e.message));
	page.on("console", (m) => {
		if (m.type() === "error" || /GL_INVALID|WebGL:|THREE\./.test(m.text()))
			bad.push(m.text());
	});
	await page.goto(pathToFileURL(out).href);
	await expect(page.locator("#faults li")).toHaveCount(0);
	await page.waitForFunction(() => window.play?.shown(), undefined, {
		timeout: 90_000,
	});
	await page.evaluate(() => window.play!.show.clock.stop(0));
});
test.afterAll(() => page.close());
test.afterEach(() => expect(bad).toEqual([]));

test("every shot at every time of day, and a second gone back to is as it was", async () => {
	test.setTimeout(120_000);
	const begins = await page.evaluate(() =>
		window.play!.show.tables().map(({ from }) => from),
	);
	/** The picture of a second, as the canvas has it. */
	const picture = (second: number, shot: string) =>
		page.evaluate(
			([second, shot]) => {
				const { show, renderer } = window.play!;
				show.view.choose(shot);
				show.draw(second);
				return renderer.domElement.toDataURL("image/png");
			},
			[second, shot] as const,
		);
	for (const [i, time] of times.entries())
		for (const shot of shots) {
			const url = await picture(begins[i]! + 1, shot);
			writeFileSync(
				join(folder, `${time}-${shot}.png`),
				Buffer.from(url.split(",")[1]!, "base64"),
			);
		}
	// (By night the fire flickers: what it is at a second hangs on that second alone.)
	const night = begins[3]!;
	const first = await picture(night + 1, "medium");
	const later = await picture(night + 2.3, "medium");
	await picture(1, "wide");
	expect(later).not.toBe(first);
	expect(await picture(night + 1, "medium")).toBe(first);
});

test("24 pictures a second at Full HD", async () => {
	test.setTimeout(120_000);
	const took = await page.evaluate(async (shots) => {
		const { show, renderer } = window.play!;
		const gl = renderer.getContext();
		const pixel = new Uint8Array(4);
		const all: Record<string, number> = {};
		const [morning, , , night] = show.tables();
		for (const [name, { from }] of [
			["morning", morning!],
			["night", night!],
		] as const)
			for (const shot of shots) {
				show.view.choose(shot);
				const list: number[] = [];
				for (let i = -12; i < 48; i++) {
					// (At the pace of the pictures: drawn without a rest, a card runs faster.)
					await new Promise((done) => setTimeout(done, 1000 / 24));
					const began = performance.now();
					show.draw(from + Math.max(0, i) / 24);
					gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
					if (i >= 0) list.push(performance.now() - began);
				}
				all[`${name} ${shot}`] = list.sort((a, b) => a - b)[24]!;
			}
		return {
			all,
			size: [gl.drawingBufferWidth, gl.drawingBufferHeight],
		};
	}, shots);
	console.log(
		Object.entries(took.all)
			.map(([name, ms]) => `${name} ${ms.toFixed(1)} ms`)
			.join(", "),
	);
	// (The page rounds what it has of the screen: a point may be missing.)
	for (const [i, whole] of [1920, 1080].entries())
		expect(Math.abs(took.size[i]! - whole)).toBeLessThanOrEqual(2);
	for (const ms of Object.values(took.all)) expect(ms).toBeLessThan(1000 / 24);
});
