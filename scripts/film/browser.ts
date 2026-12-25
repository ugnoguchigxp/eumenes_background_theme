import { chromium, type Browser } from "@playwright/test";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { turn } from "../workshop";
import { bundle } from "./build";
import type {} from "./page";
import { plan, sampleAt } from "./clock";
import { videoTools } from "./video";
export const filmTools = () => videoTools(chromium.executablePath());
const origin = "https://film.invalid";
export async function openBrowser(folder: string, signal: AbortSignal) {
	const dir = mkdtempSync(join(folder, ".build-"));
	const leave =
		process.platform === "darwin"
			? await turn("browser", 2, signal)
			: undefined;
	let browser: Browser | undefined;
	const cancel = () => {
		void browser?.close();
	};
	async function dispose() {
		signal.removeEventListener("abort", cancel);
		try {
			await browser?.close();
		} finally {
			leave?.();
			rmSync(dir, { recursive: true, force: true });
		}
	}
	try {
		browser = await chromium.launch({
			args: [
				"--mute-audio",
				"--use-gl=angle",
				process.platform === "darwin"
					? "--use-angle=metal"
					: "--use-angle=swiftshader",
				"--enable-unsafe-swiftshader",
			],
		});
		signal.addEventListener("abort", cancel, { once: true });
		signal.throwIfAborted();
		const opened = browser;
		return {
			dispose,
			async load(file: string) {
				return load(opened, file, dir, signal);
			},
		};
	} catch (e) {
		await dispose();
		throw e;
	}
}

async function load(
	browser: Browser,
	file: string,
	dir: string,
	signal: AbortSignal,
) {
	const start = performance.now();
	const built = await bundle(file, dir);
	const buildMs = performance.now() - start;
	const tab = await browser.newPage({
		deviceScaleFactor: 1,
		serviceWorkers: "block",
	});
	let issue: Error | undefined;
	function verify() {
		signal.throwIfAborted();
		if (issue) throw issue;
	}
	async function dispose() {
		try {
			if (!tab.isClosed()) await tab.evaluate(() => window.film?.close());
		} finally {
			await tab.close().catch(() => {});
			built.dispose();
		}
	}
	try {
		let fail!: (error: Error) => void;
		const broken = new Promise<never>((_, reject) => {
			fail = reject;
		});
		tab.on("pageerror", (error) => {
			issue = error;
			fail(error);
		});
		await tab.route("**/*", (route) => {
			const url = new URL(route.request().url());
			if (url.origin === origin && url.pathname === "/")
				return route.fulfill({
					contentType: "text/html",
					body: '<meta charset="utf-8"><script type="module" src="/entry.js"></script>',
				});
			const asset =
				url.origin === origin &&
				built.files.get(decodeURIComponent(url.pathname));
			if (!asset) {
				issue = new Error(`素材を読み込めません。${url.pathname}`);
				fail(issue);
				return route.abort();
			}
			return route.fulfill({ path: asset });
		});
		await Promise.race([
			broken,
			(async () => {
				await tab.goto(origin);
				await tab.waitForFunction(() => Boolean(window.film), undefined, {
					timeout: 120000,
				});
			})(),
		]);
		const gpu = await tab.evaluate(() => {
			const gl = document.createElement("canvas").getContext("webgl2");
			const ext = gl?.getExtension("WEBGL_debug_renderer_info");
			const value =
				gl && ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "unknown";
			gl?.getExtension("WEBGL_lose_context")?.loseContext();
			return value;
		});
		let active = "",
			hasSound = false;
		let mixed = false;
		let preparedMs = 0;
		return {
			file,
			hash: built.hash,
			buildMs,
			loadMs: performance.now() - start - buildMs,
			environment: [process.platform, process.arch, browser.version(), gpu],
			dispose,
			get preparedMs() {
				return preparedMs;
			},
			async info(take: string) {
				verify();
				const info = await tab.evaluate((name) => window.film.info(name), take);
				return { ...info, plan: plan(info.meta) };
			},
			async start(take: string, width: number, height: number) {
				verify();
				const key = JSON.stringify([take, width, height]);
				if (key !== active) {
					const before = performance.now();
					hasSound = await tab.evaluate(
						({ take, width, height }) => window.film.start(take, width, height),
						{ take, width, height },
					);
					preparedMs += performance.now() - before;
					active = key;
					mixed = false;
					verify();
				}
				return hasSound;
			},
			async draw(frame: number) {
				verify();
				const data = await tab.evaluate((n) => window.film.draw(n), frame);
				verify();
				return { ...data.info, bytes: Buffer.from(data.data, "base64") };
			},
			async audio(
				total: number,
				fps: number,
				start: number,
				count: number,
				write: (bytes: Buffer) => Promise<void>,
			) {
				verify();
				if (!mixed) {
					await tab.evaluate((n) => window.film.mix(n), sampleAt(total, fps));
					mixed = true;
				}
				for (let i = 0; i < count; i += 48000) {
					verify();
					const length = Math.min(48000, count - i);
					const data = Buffer.from(
						await tab.evaluate(([at, n]) => window.film.pcm(at, n), [
							start + i,
							length,
						] as const),
						"base64",
					);
					if (data.length !== length * 8)
						throw new Error("音声の長さが一致しません。");
					await write(data);
				}
				// A theater mix releases its buffer when the last sample was read.
				if (start + count === sampleAt(total, fps)) mixed = false;
			},
		};
	} catch (e) {
		await dispose().catch(() => {});
		throw e;
	}
}
export type Loaded = Awaited<ReturnType<typeof load>>;
