import { expect, test } from "./studio";

test("it opens in Japanese, and its API answers", async ({ page, wrong }) => {
	const early: string[] = [];
	page.on("request", (request) => {
		const path = new URL(request.url()).pathname;
		if (/^\/assets\/(editor-view|host|people)-|\.(bin|map)$/.test(path))
			early.push(path);
	});
	await page.goto("/");
	await expect(page).toHaveTitle("シアター");
	await expect(page.locator("html")).toHaveAttribute("lang", "ja");
	await expect(
		page.getByRole("heading", { name: "作品", exact: true }),
	).toBeVisible();
	await expect(
		page.getByRole("button", { name: /見本「桃を拾う」/ }),
	).toBeVisible();
	expect(early).toEqual([]);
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

test("the menu opens players first and an episode is listed as a work after saving", async ({
	page,
}) => {
	test.setTimeout(100_000);
	await page.goto("/");
	const menu = page.getByRole("navigation", { name: "グローバルメニュー" });
	await menu.getByRole("link", { name: "エピソード一覧" }).click();
	const title = "五日間の恋（ロミオとジュリエット）";
	const list = page.getByRole("region", { name: "エピソード" });
	expect(
		(await list.locator(".episode-hero").boundingBox())?.height,
	).toBeLessThanOrEqual(96);
	const episode = list.getByRole("link", { name: title });
	await episode.scrollIntoViewIfNeeded();
	await expect(episode.locator("img")).toHaveJSProperty("naturalWidth", 640);
	await episode.click();
	await expect(page).toHaveURL(/\/episodes\/only-the-name$/);
	await expect(page.getByRole("heading", { name: title })).toBeVisible();
	const editor = page.getByRole("link", { name: "編集画面に戻る" });
	await editor.click();
	const heading = page.getByRole("textbox", { name: "作品の題" });
	await expect(heading).toHaveValue(title);
	await expect(page).toHaveURL(/\/works\/w[a-z2-9]{8}$/);
	const address = new URL(page.url()).pathname;
	const player = `${address}/play`;
	const savedTitle = `${title}（試写）`;
	await heading.fill(savedTitle);
	await page.getByRole("link", { name: "見る", exact: true }).click();
	await expect(page).toHaveURL(new RegExp(`${player}$`));
	await expect(page.getByRole("heading", { name: savedTitle })).toBeVisible();
	const play = page.getByRole("button", { name: "再生", exact: true });
	await expect(play).toBeEnabled({ timeout: 40_000 });
	await play.click();
	await expect(page.getByRole("button", { name: "止める" })).toBeVisible();
	await editor.click();
	await expect(heading).toHaveValue(savedTitle);
	await page.getByRole("link", { name: "作品一覧", exact: true }).click();
	await expect(menu).toBeVisible();
	const works = page.getByRole("region", { name: "作品" });
	await expect(
		works.getByText("作品はまだありません。", { exact: true }),
	).toBeVisible();
	await episode.click();
	await expect(page).toHaveURL(/\/episodes\/only-the-name$/);
	await expect(page.getByRole("heading", { name: savedTitle })).toBeVisible();
	await editor.click();
	await expect(page).toHaveURL(new RegExp(`${address}$`));
	await page.getByRole("button", { name: "作品一覧に保存" }).click();
	await expect(
		page.getByRole("button", { name: "作品一覧に保存" }),
	).toHaveCount(0);
	await page.getByRole("link", { name: "作品一覧", exact: true }).click();
	const work = works.getByRole("link", { name: new RegExp(savedTitle) });
	await expect(work).toHaveAttribute("href", player);
	await work.scrollIntoViewIfNeeded();
	await expect(work.locator("img")).toHaveJSProperty("naturalWidth", 640, {
		timeout: 50_000,
	});
	await work.click();
	await expect(page).toHaveURL(new RegExp(`${player}$`));
	await expect(page.getByRole("heading", { name: savedTitle })).toBeVisible();
	await expect(editor).toHaveAttribute("href", address);

	const back = page.getByRole("link", { name: "メニューに戻る" });
	await page.setViewportSize({ width: 390, height: 750 });
	await expect(back).toBeInViewport();
	await back.click();
	await expect(menu).toBeVisible();
	await episode.scrollIntoViewIfNeeded();
	await expect(episode.locator("img")).toHaveJSProperty("naturalWidth", 640);
});
