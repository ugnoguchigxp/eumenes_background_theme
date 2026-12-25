import { expect, test } from "./studio";

test("it opens in Japanese, and its API answers", async ({ page, wrong }) => {
	await page.goto("/");
	await expect(page).toHaveTitle("シアター");
	await expect(page.locator("html")).toHaveAttribute("lang", "ja");
	await expect(
		page.getByRole("heading", { name: "作品", exact: true }),
	).toBeVisible();
	const answers = await page.evaluate(() =>
		Promise.all(
			[
				fetch("/api/health"),
				// The app sees where it comes from: it is not taken for another site's.
				fetch("/api/none", { method: "POST", body: "text" }),
			].map(async (asked) => (await asked).status),
		),
	);
	expect(answers).toEqual([200, 404]);
	expect(wrong.splice(0)).toEqual([expect.stringContaining("404")]);
});
