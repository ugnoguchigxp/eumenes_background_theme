/**
 * Headless Chromium (Playwright) runner for painting coat textures, rendering inspection sheets,
 * and exporting compressed WebP GLBs.
 */
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { turn } from "../workshop";
import type { AskedAnimal } from "./asked";

export const DEFAULT_ANIMALS_BIN = "verification-reports/animals/animals.bin";

export async function bundled(entry: string): Promise<string> {
	const made = await Bun.build({
		entrypoints: [join(import.meta.dir, entry)],
		target: "browser",
		minify: true,
	});
	if (!made.success) throw new Error(made.logs.join("\n"));
	return made.outputs[0]!.text();
}

export async function openAnimalStudio(binPath = DEFAULT_ANIMALS_BIN) {
	const code = await bundled("look-page.ts");
	const binBuf = Buffer.from(await Bun.file(binPath).arrayBuffer());
	const leave = await turn("browser", 2);
	const browser = await chromium.launch({
		args: ["--mute-audio", "--use-angle=metal"],
	});
	const page = await browser.newPage();
	page.on("pageerror", (e) =>
		console.error("[pageerror]", e.message.slice(0, 600)),
	);
	page.on("console", (msg) => {
		if (msg.type() === "error")
			console.error("[console]", msg.text().slice(0, 900));
	});
	await page.route("http://127.0.0.1/**", (route) => {
		const path = new URL(route.request().url()).pathname;
		if (path === "/animals.bin") return route.fulfill({ body: binBuf });
		if (path === "/page.js")
			return route.fulfill({ contentType: "text/javascript", body: code });
		return route.fulfill({
			contentType: "text/html",
			body: '<script type="module" src="/page.js"></script>',
		});
	});
	await page.goto("http://127.0.0.1/");
	await page.waitForFunction(
		() => "exportFile" in window && "drawSheet" in window,
	);
	return {
		page,
		async drawSheet(sheet: unknown, outFile: string) {
			const url = await page.evaluate(
				(s) =>
					(
						window as unknown as {
							drawSheet: (x: unknown) => Promise<string>;
						}
					).drawSheet(s),
				sheet,
			);
			await Bun.write(outFile, Buffer.from(url.split(",")[1]!, "base64"));
		},
		async exportGlb(asked: AskedAnimal, plain = false): Promise<Uint8Array> {
			const b64 = await page.evaluate(
				([a, p]) =>
					(
						window as unknown as {
							exportFile: (x: AskedAnimal, bare: boolean) => Promise<string>;
						}
					).exportFile(a, p),
				[asked, plain] as const,
			);
			return new Uint8Array(Buffer.from(b64, "base64"));
		},
		async close() {
			await browser.close();
			leave();
		},
	};
}
