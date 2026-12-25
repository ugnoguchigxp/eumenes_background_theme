/**
 * The studio in a browser, with no server: every request of the page is answered here by the app itself. (Run by Bun,
 * for the API reads `bun:sqlite`.) A test fails when the page says that something went wrong, or asks elsewhere.
 */
import { test as base, type Page } from "@playwright/test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { turn } from "../../../scripts/workshop";
import { readAppEnv } from "../../api/app/env";
import { createApp, getAppRuntime } from "../../api/app/hono";
import { runSqliteMigrations } from "../../api/db/migrate-sqlite";
import { wavOf } from "../../api/test/tone";
import { buildWeb } from "../../scripts/build-web";
import { repositoryRoot } from "../../shared/root";

type Answers = (url: URL, asked: RequestInit) => Response | Promise<Response>;

/** The app with a database and a web build of its own, and what throws both away. */
async function openStudio() {
	const folder = mkdtempSync(join(tmpdir(), "studio-e2e-"));
	const web = join(folder, "web");
	// The app is made from these.
	Object.assign(process.env, {
		NODE_ENV: "test",
		DATABASE_URL: join(folder, "studio.sqlite"),
		STUDIO_WEB_ROOT: web,
		// (Nobody is asked for a voice who has other work to do.)
		LARM_BASE_URL: "",
	});
	await Promise.all([buildWeb(web), runSqliteMigrations(readAppEnv())]);
	const runtime = await getAppRuntime();
	// Whoever speaks here only hums, for as long as there are words.
	const app = createApp({
		...runtime,
		speak: async (read) => wavOf(read.length * 0.12),
	});
	const answers: Answers = (url, asked) => app.request(url.href, asked);
	return {
		answers,
		close: async () => {
			await runtime.dbRuntime.close();
			rmSync(folder, { recursive: true, force: true });
		},
	};
}

export const test = base.extend<
	{ wrong: string[] },
	{ answers: Answers; place: void }
>({
	/** All that went wrong in the page. A test that means it to takes it out of here. */
	wrong: async ({}, use) => {
		const wrong: string[] = [];
		await use(wrong);
		base.expect(wrong).toEqual([]);
	},
	answers: [
		async ({}, use) => {
			const { answers, close } = await openStudio();
			await use(answers);
			await close();
		},
		{ scope: "worker" },
	],
	/** No more than two browsers draw on this machine at a time, whoever opened them. */
	place: [
		async ({}, use) => {
			const leave =
				process.platform === "darwin" ? await turn("browser", 2) : () => {};
			await use();
			leave();
		},
		{ scope: "worker", auto: true, timeout: 0 },
	],
	page: async ({ page, baseURL, answers, wrong }, use) => {
		page.on("pageerror", (error) => wrong.push(error.message));
		page.on("console", (said) => {
			if (
				said.type() === "error" ||
				/GL_INVALID|WebGL:|THREE\./.test(said.text())
			)
				wrong.push(said.text());
		});
		await page.route("**/*", async (route) => {
			const request = route.request();
			const url = new URL(request.url());
			if (url.origin !== baseURL) {
				wrong.push(`asks ${url}`);
				return route.abort();
			}
			const response = await answers(url, {
				method: request.method(),
				headers: { host: url.host, ...(await request.allHeaders()) },
				body: request.postDataBuffer() as Uint8Array<ArrayBuffer> | null,
			});
			await route.fulfill({
				status: response.status,
				headers: Object.fromEntries(response.headers),
				body: Buffer.from(await response.arrayBuffer()),
			});
		});
		await use(page);
	},
});
export { expect } from "@playwright/test";

/** Where the tests leave what is to be looked at. Git does not keep it. */
const folder = join(repositoryRoot(), "verification-reports/studio");
export async function pictured(page: Page, name: string) {
	mkdirSync(folder, { recursive: true });
	await sharp(await page.screenshot())
		.webp({ quality: 80 })
		.toFile(join(folder, `${name}.webp`));
}
export function measured(name: string, numbers: unknown) {
	mkdirSync(folder, { recursive: true });
	writeFileSync(join(folder, `${name}.json`), JSON.stringify(numbers));
}
