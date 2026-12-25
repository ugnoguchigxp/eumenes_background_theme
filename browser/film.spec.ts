import { test } from "@playwright/test";
import { execFileSync } from "node:child_process";
for (const group of ["motion", "quake", "legacy", "edit"]) {
	test("film " + group, () => {
		test.setTimeout(600000);
		execFileSync("bun", ["browser/film-page.ts", group], { timeout: 580000 });
	});
}
