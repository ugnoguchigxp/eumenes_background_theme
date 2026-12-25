/** The serverless room page and the outdoor values used by the room stage. */
import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import type { Asked } from "../scripts/rooms/bench";
import { outsideValues } from "../src/algorithms/outside";
import type {} from "../scripts/rooms/page";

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

const html = execFileSync(
	"bun",
	[
		"-e",
		'import { roomPage } from "./scripts/rooms/build"; process.stdout.write(await roomPage())',
	],
	{ encoding: "utf8", maxBuffer: 4 * 1024 * 1024 },
);

test("the view stays when the room changes and only applicable controls are offered", async ({
	page,
}) => {
	const errors: string[] = [];
	page.on("pageerror", (e) => errors.push(e.message));
	await page.setContent(html);
	const view = page.getByRole("combobox", { name: "窓の外" });
	await view.selectOption("pond");
	await page.getByRole("combobox", { name: "季節" }).selectOption("autumn");
	await page.getByRole("button", { name: "和風" }).click();
	await expect(view).toHaveValue("pond");
	await expect(page.locator("#note")).toContainText("障子");
	await page.getByRole("combobox", { name: "窓の種類" }).selectOption("fixed");
	await expect(page.locator("#note")).toBeEmpty();
	await page.getByRole("button", { name: "窓に寄る" }).click();
	expect(JSON.parse(await page.locator("#code").innerText())).toEqual({
		like: "room",
		values: {
			style: "japanese",
			window: "fixed",
			outside: "pond",
			season: "autumn",
		},
	});
	await view.selectOption("space");
	await expect(page.getByRole("button", { name: "雪" })).toBeDisabled();
	await expect(page.getByRole("combobox", { name: "季節" })).toBeDisabled();
	await view.selectOption("sea");
	await expect(page.getByRole("combobox", { name: "季節" })).toHaveValue(
		"autumn",
	);
	await expect(page.getByRole("button", { name: "雪" })).toBeEnabled();
	expect(errors).toEqual([]);
});

test("the view goes behind the room, changes with the weather, and repeats at the same second", async ({
	page,
}) => {
	test.setTimeout(120_000);
	const errors: string[] = [];
	page.on("pageerror", (e) => errors.push(e.message));
	page.on("console", (msg) => {
		if (msg.type() === "error" || /GL_INVALID|WebGL:|THREE\./.test(msg.text()))
			errors.push(msg.text());
	});
	await page.route("http://127.0.0.1/**", (route) =>
		route.fulfill({ contentType: "text/html; charset=utf-8", body: html }),
	);
	await page.goto("http://127.0.0.1/?still");
	await page.waitForFunction(() => window.roomBench);
	const result = await page.evaluate(async (views) => {
		const bench = window.roomBench!;
		bench.size(640, 360);
		const noon = { time: "day", weather: "clear" } as const;
		const close = { round: 0, up: 0, far: 1, window: true };
		const pane = {
			window: "fixed",
			windows: 1,
			windowWide: 2.6,
			windowHigh: 1.6,
			windowLow: 0.62,
		};
		const shots = new Set<string>();
		for (const outside of views) {
			await bench.ask({ ...pane, outside });
			shots.add(bench.picture(noon, close));
		}
		const garden = new Set<string>();
		const changes: Asked[] = [
			{ season: "spring" },
			{ season: "summer" },
			{ season: "autumn" },
			{ season: "winter" },
			{ outsideTurn: 90 },
			{ outsideHeight: 4 },
			{ outsideSeed: 51 },
			{ farView: "city" },
		];
		for (const change of changes) {
			await bench.ask({ ...pane, outside: "garden", ...change });
			garden.add(bench.picture(noon, close));
		}
		await bench.ask({ ...pane, outside: "pond", season: "autumn" });
		const rain = { time: "day", weather: "rain" } as const;
		const first = bench.picture(rain, close, 0.76);
		const moves = first !== bench.picture(rain, close, 1.6);
		bench.picture({ time: "evening", weather: "snow" }, close, 4);
		const repeats = first === bench.picture(rain, close, 0.76);
		await bench.ask({ ...pane, outside: "space" });
		const dry = bench.picture(noon, close) === bench.picture(rain, close);
		const hidden = [];
		const closed: Asked[] = [
			{ windows: 0 },
			{ ...pane, window: "shoji" },
			{ ...pane, window: "lattice" },
			{ windows: 0, gates: 1, gateOpen: 0 },
		];
		for (const values of closed) {
			await bench.ask({ ...values, outside: "forest" });
			const trees = bench.picture(noon);
			await bench.ask({ ...values, outside: "sea" });
			hidden.push(trees === bench.picture(noon));
		}
		return {
			count: shots.size,
			garden: garden.size,
			dry,
			moves,
			repeats,
			hidden,
		};
	}, outsideValues.outside.of);
	expect(errors).toEqual([]);
	expect(result).toEqual({
		count: outsideValues.outside.of.length,
		garden: 8,
		dry: true,
		moves: true,
		repeats: true,
		hidden: [true, true, true, true],
	});
});
