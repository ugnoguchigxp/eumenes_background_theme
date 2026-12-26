/** The serverless page of the insides of vehicles, and how they are drawn. */
import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import type { Asked } from "../scripts/rooms/bench";
import type {} from "../scripts/cabins/page";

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
		'import { cabinPage } from "./scripts/cabins/build"; process.stdout.write(await cabinPage())',
	],
	{ encoding: "utf8", maxBuffer: 4 * 1024 * 1024 },
);

test("each vehicle offers its own styles and values, and what is chosen is what is made", async ({
	page,
}) => {
	const errors: string[] = [];
	page.on("pageerror", (e) => errors.push(e.message));
	await page.setContent(html);
	const styles = page.locator("#styles button");
	await expect(styles).toHaveText([
		"エコノミークラス",
		"ビジネスクラス",
		"ファーストクラス",
	]);
	const straps = page.getByRole("combobox", { name: "吊り革", exact: true });
	await expect(straps).toHaveCount(0);
	await page.getByRole("button", { name: "電車" }).click();
	await expect(styles).toHaveCount(6);
	await expect(straps).toHaveValue("all");
	await straps.selectOption("doors");
	await page
		.getByRole("combobox", { name: "席の置き方" })
		.selectOption("mixed");
	await expect(page.locator("#code")).toContainText('"straps": "doors"');
	await expect(page.locator("#code")).toContainText('"seats": "mixed"');
	await expect(page.locator("#told")).toContainText("席 ");
	await page.getByRole("button", { name: "貨車" }).click();
	await expect(styles).toHaveCount(3);
	await expect(page.locator("#code")).toContainText('planCabin("wagon"');
	await expect(page.locator("#told")).toContainText("席 0");
	expect(errors).toEqual([]);
});

test("each is drawn in its own way, by what is chosen, the hour and the second, and the same again", async ({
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
	await page.waitForFunction(() => window.cabinBench);
	const result = await page.evaluate(async () => {
		const bench = window.cabinBench!;
		bench.size(640, 360);
		const noon = { time: "day", weather: "clear" } as const;
		const of = async (
			vehicle: "plane" | "coach" | "wagon",
			all: readonly Asked[],
		) => {
			const shots = new Set<string>();
			for (const asked of all) {
				await bench.ask(vehicle, asked);
				shots.add(bench.picture(noon));
			}
			return shots.size;
		};
		const planes = await of("plane", [
			{ style: "first" },
			{ style: "business" },
			{ style: "economy" },
			{ style: "economy", mood: "blue" },
		]);
		const coaches = await of("coach", [
			{ style: "suburban" },
			{ style: "local" },
			{ style: "bullet" },
			{ straps: "none" },
			{ ring: "round" },
			{ racks: "glass" },
			{ poles: "none" },
		]);
		const wagons = await of("wagon", [
			{ style: "steel" },
			{ style: "parcels" },
			{ load: "none" },
			{ load: "barrels" },
		]);
		await bench.ask("coach", {});
		const first = bench.picture(noon);
		const evening = bench.picture({ time: "evening", weather: "rain" });
		return {
			planes,
			coaches,
			wagons,
			hours: first !== evening,
			repeats: first === bench.picture(noon),
			seats: bench.seats(),
			shots: new Set(
				(["aisle", "seat", "window", "whole", "above"] as const).map((view) =>
					bench.picture(noon, { view, round: 0, up: 0, far: 1 }),
				),
			).size,
		};
	});
	expect(errors).toEqual([]);
	expect(result).toEqual({
		planes: 4,
		coaches: 7,
		wagons: 4,
		hours: true,
		repeats: true,
		seats: 36,
		shots: 5,
	});
});
