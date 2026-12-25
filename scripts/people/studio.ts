/** Draws people without a window or a server, for pictures to look at. */
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { turn } from "../workshop";
import type { Asked } from "./asked";
import type { Sheet } from "./sheet-page";

export async function bundled(entry: string) {
	const made = await Bun.build({
		entrypoints: [join(import.meta.dir, entry)],
		target: "browser",
		minify: true,
	});
	if (!made.success) throw new Error(made.logs.join("\n"));
	return made.outputs[0]!.text();
}

export async function openStudio() {
	const code = await bundled("sheet-page.ts");
	const model = Buffer.from(
		await Bun.file(join(import.meta.dir, "people.bin")).arrayBuffer(),
	);
	const leave = await turn("browser", 2);
	const browser = await chromium.launch({
		args: ["--mute-audio", "--use-angle=metal"],
	});
	const page = await browser.newPage();
	page.on("pageerror", (e) => console.error(e.message.slice(0, 600)));
	page.on("console", (said) => {
		if (said.type() === "error") console.error(said.text().slice(0, 900));
	});
	await page.route("http://127.0.0.1/**", (route) => {
		const path = new URL(route.request().url()).pathname;
		if (path === "/people.bin") return route.fulfill({ body: model });
		return path === "/page.js"
			? route.fulfill({ contentType: "text/javascript", body: code })
			: route.fulfill({
					contentType: "text/html",
					body: '<script type="module" src="/page.js"></script>',
				});
	});
	await page.goto("http://127.0.0.1/");
	await page.waitForFunction(() => "draw" in window);
	return {
		async draw(sheet: Sheet, to: string) {
			const url = await page.evaluate(
				(it) =>
					(window as unknown as { draw: (s: Sheet) => Promise<string> }).draw(
						it,
					),
				sheet,
			);
			await Bun.write(to, Buffer.from(url.split(",")[1]!, "base64"));
		},
		/** Drawn, or `plain`, for a scene with lamps of its own. */
		async file(who: Asked, plain = false) {
			const text = await page.evaluate(
				([it, bare]) =>
					(
						window as unknown as {
							file: (a: Asked, plain: boolean) => Promise<string>;
						}
					).file(it, bare),
				[who, plain] as const,
			);
			return Buffer.from(text, "base64");
		},
		async close() {
			await browser.close();
			leave();
		},
	};
}
