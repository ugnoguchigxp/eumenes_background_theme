/**
 * Takes pictures of the garden's models from their files (./look-page.ts), as the garden's own shader has them.
 *   bun scripts/garden/look.ts [name...]
 * No server is needed. The pictures go to verification-reports/images/avatar-walk-garden-2026-12-24/models (not kept
 * by git): each from the front, its right, behind and above, then a little from above, and at its three distances.
 */
import { chromium } from "@playwright/test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { evidencePath } from "../../browser/evidence";
import { specs } from "./specs";

const assets = resolve(import.meta.dir, "../../src/parts/garden/assets");
const out = evidencePath("avatar-walk-garden-2026-12-24/models");
mkdirSync(out, { recursive: true });
const asked = process.argv.slice(2);
const names = asked.length ? asked : Object.keys(specs);

const directory = mkdtempSync(join(tmpdir(), "garden-look-"));
const browser = await chromium.launch({
	args: [
		"--mute-audio",
		"--use-gl=angle",
		process.platform === "darwin"
			? "--use-angle=metal"
			: "--use-angle=swiftshader",
	],
});
try {
	const made = await Bun.build({
		entrypoints: [join(import.meta.dir, "look-page.ts")],
		target: "browser",
		outdir: directory,
		naming: "page.js",
	});
	if (!made.success) throw new Error(made.logs.join("\n"));
	const page = await browser.newPage();
	page.on("pageerror", (e) => console.error(e.message));
	page.on("console", (m) => console.log(m.text()));
	// Nothing listens here: every request is answered from the disk.
	await page.route("http://127.0.0.1/**", (route) => {
		const path = new URL(route.request().url()).pathname;
		if (path === "/page.js")
			return route.fulfill({ path: join(directory, "page.js") });
		const asset = /^\/assets\/([a-z-]+\.glb)$/.exec(path)?.[1];
		if (asset)
			return route.fulfill({
				contentType: "model/gltf-binary",
				path: join(assets, asset),
			});
		return route.fulfill({
			contentType: "text/html; charset=utf-8",
			body: '<body></body><script type="module" src="/page.js"></script>',
		});
	});
	await page.goto("http://127.0.0.1/");
	await page.waitForFunction(() => "picture" in window);
	for (const name of names) {
		const url = await page.evaluate((name) => window.picture(name), name);
		const file = join(out, `${name}.png`);
		writeFileSync(file, Buffer.from(url.split(",")[1]!, "base64"));
	}
	console.log(`${names.length} pictures in ${out}`);
} finally {
	await browser.close();
	rmSync(directory, { recursive: true, force: true });
}
