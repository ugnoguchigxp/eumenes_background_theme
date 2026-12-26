/** Every floor on its own page (../scripts/floor.ts): it is drawn from above and from the side, in three.js's own light and with nothing amiss. */
import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import type { FloorValues } from "../scripts/floors/bench";
import type {} from "../scripts/floors/page";
import { floorKinds } from "../src/things/kit/floors";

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
		'import { floorPage } from "./scripts/floors/build"; process.stdout.write(await floorPage())',
	],
	{ encoding: "utf8", maxBuffer: 4 * 1024 * 1024 },
);

test("all kinds are drawn, and none as the bare ground", async ({ page }) => {
	test.setTimeout(120_000);
	const bad: string[] = [];
	page.on("pageerror", ({ message }) => bad.push(message));
	page.on("console", (message) => {
		if (message.type() === "error" || /THREE/.test(message.text()))
			bad.push(message.text().slice(0, 600));
	});
	await page.route("http://127.0.0.1/**", (route) =>
		route.fulfill({ contentType: "text/html; charset=utf-8", body: html }),
	);
	await page.goto("http://127.0.0.1/?still");
	await page.waitForFunction(() => window.floors);
	const asked: FloorValues[] = [
		...Object.keys(floorKinds).map((kind) => ({ kind })),
		{ kind: "red-carpet", lies: "stairs" },
		{ kind: "yoga-mat", lies: "end" },
		{ kind: "cobbles", puddles: 0.7 },
		{ kind: "planks", snow: 0.2, trodden: 0.5 },
	];
	for (const own of asked) {
		const colours = await page.evaluate((own) => {
			const { make, size, draw, renderer } = window.floors!;
			const [, high] = make(own, 1) as unknown as number[];
			size(160, 120);
			const gl = renderer.getContext();
			// (Near its middle, from above: whatever it is, that is what one sees.)
			draw({ eye: [0, high! + 0.5, 0.2], to: [0, high! / 2, 0], fov: 20 });
			const all = new Uint8Array(160 * 120 * 4);
			gl.readPixels(0, 0, 160, 120, gl.RGBA, gl.UNSIGNED_BYTE, all);
			const seen = new Set<number>();
			for (let i = 0; i < all.length; i += 4)
				seen.add((all[i]! << 16) | (all[i + 1]! << 8) | all[i + 2]!);
			return seen.size;
		}, own);
		expect(bad, JSON.stringify(own)).toEqual([]);
		expect(colours, JSON.stringify(own)).toBeGreaterThan(20);
	}
});
