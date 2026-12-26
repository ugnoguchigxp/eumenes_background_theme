import { defineConfig } from "@playwright/test";
import { readAppEnv } from "./api/app/env";

/** No server is started: tests/e2e/studio.ts answers whatever the page asks for. */
export default defineConfig({
	testDir: "tests/e2e",
	timeout: 60_000,
	// Each file draws on the graphics card: one at a time.
	workers: 1,
	reporter: [["list"]],
	// (The app writes a line for each request.)
	quiet: true,
	expect: { timeout: 5_000 },
	use: {
		browserName: "chromium",
		headless: true,
		baseURL: `http://localhost:${readAppEnv().port}`,
		viewport: { width: 1280, height: 720 },
		trace: "retain-on-failure",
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
	},
});
