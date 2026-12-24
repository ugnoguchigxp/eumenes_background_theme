/**
 * A browser without a window, for what only a graphics card does (./page.ts). It asks no server for
 * anything: whatever it wants is answered from here. No more than two run at a time (../workshop.ts).
 */
import { chromium } from "@playwright/test";
import { join } from "node:path";
import { turn } from "../workshop";
import type { Api } from "./page";

export async function openStudio() {
	const made = await Bun.build({
		entrypoints: [join(import.meta.dir, "page.ts")],
		target: "browser",
	});
	if (!made.success) throw new Error(made.logs.join("\n"));
	const code = await made.outputs[0]!.text();
	const leave = await turn("browser", 2);
	const browser = await chromium
		.launch({
			args: [
				"--mute-audio",
				"--use-gl=angle",
				process.platform === "darwin"
					? "--use-angle=metal"
					: "--use-angle=swiftshader",
			],
		})
		.catch((e) => {
			leave();
			throw e;
		});
	const close = async () => {
		await browser.close();
		leave();
	};
	try {
		const page = await browser.newPage();
		const broken = new Promise<never>((_, fail) => page.on("pageerror", fail));
		// (It may break before anybody waits for it.)
		broken.catch(() => {});
		page.on("console", (said) => {
			if (said.type() === "error") console.error(`page: ${said.text()}`);
		});
		await page.route("http://127.0.0.1/**", (route) =>
			new URL(route.request().url()).pathname === "/page.js"
				? route.fulfill({ contentType: "text/javascript", body: code })
				: route.fulfill({
						contentType: "text/html; charset=utf-8",
						body: '<body></body><script type="module" src="/page.js"></script>',
					}),
		);
		await page.goto("http://127.0.0.1/");
		await Promise.race([
			page.waitForFunction(() => "studio" in window),
			broken,
		]);
		return {
			/** Has the page do one of the things it can. */
			ask: <K extends keyof Api>(what: K, ...args: Parameters<Api[K]>) =>
				Promise.race([
					page.evaluate(
						([what, args]) =>
							(
								window as unknown as {
									studio: Record<
										string,
										(...args: unknown[]) => Promise<unknown>
									>;
								}
							).studio[what]!(...(args as unknown[])),
						[what, args] as const,
					) as Promise<Awaited<ReturnType<Api[K]>>>,
					broken,
				]),
			close,
		};
	} catch (e) {
		await close();
		throw e;
	}
}
export type Studio = Awaited<ReturnType<typeof openStudio>>;

export { packed, sent, unpacked } from "./sent";
