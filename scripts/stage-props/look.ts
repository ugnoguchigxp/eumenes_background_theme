/**
 * Draws the modelled props as the stage does: from where one watches, from beside, from behind, and open.
 *   bun scripts/stage-props/look.ts [<prop>...]    into verification-reports/stage-props/look.webp (not kept by git)
 */
import { join } from "node:path";
import { chromium } from "@playwright/test";
import {
	type Model,
	type ModelName,
	models,
} from "../../src/props/modelled/plans";
import { carried } from "../play/worker";
import { turn } from "../workshop";
import type { Look } from "./look-page";

const root = join(import.meta.dir, "../..");
const asked = process.argv.slice(2);
const all = (Object.entries(models) as [ModelName, Model][])
	.filter(([name]) => !asked.length || asked.includes(name))
	.flatMap(([name, { of }]): Look[] =>
		(of?.of ?? [undefined]).map((word) => ({
			name,
			asked: of && word ? { [of.name]: word } : {},
		})),
	);
if (!all.length) throw new Error(`there are ${Object.keys(models).join(", ")}`);
const built = await Bun.build({
	entrypoints: [join(import.meta.dir, "look-page.ts")],
	target: "browser",
	minify: true,
});
const code = await built.outputs[0]!.text();
const leave = await turn("browser", 2);
const browser = await chromium.launch({
	args: ["--mute-audio", "--use-angle=metal"],
});
try {
	const page = await browser.newPage();
	page.on("pageerror", (e) => console.error(e.message));
	const own = { "/carried.js": await carried(root, code), "/page.js": code };
	// (Nothing is served: whatever the page asks for is answered from here.)
	await page.route("http://127.0.0.1/**", (route) => {
		const body =
			own[new URL(route.request().url()).pathname as keyof typeof own];
		return route.fulfill(
			body === undefined
				? {
						contentType: "text/html",
						body: '<script src="/carried.js"></script><script type="module" src="/page.js"></script>',
					}
				: { contentType: "text/javascript", body },
		);
	});
	await page.goto("http://127.0.0.1/");
	await page.waitForFunction(() => "draw" in window, undefined, {
		timeout: 15_000,
	});
	const url = await page.evaluate(
		(it) =>
			(window as unknown as { draw: (l: Look[]) => Promise<string> }).draw(it),
		all,
	);
	const to = join(root, "verification-reports/stage-props/look.webp");
	await Bun.write(to, Buffer.from(url.split(",")[1]!, "base64"));
	console.log(to);
} finally {
	await browser.close();
	leave();
}
