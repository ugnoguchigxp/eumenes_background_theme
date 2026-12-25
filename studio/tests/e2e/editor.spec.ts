/** Works are made, tried and changed in the browser, with the real API and the real stage. */
import type { Page } from "@playwright/test";
import { expect, measured, pictured, test } from "./studio";

const ready = (page: Page) =>
	expect(page.locator(".picture-place")).toHaveAttribute(
		"data-state",
		"ready",
		{ timeout: 40_000 },
	);
const button = (page: Page, name: string | RegExp) =>
	page.getByRole("button", { name, exact: typeof name === "string" });
const field = (page: Page, name: string) =>
	page.getByLabel(name, { exact: true });
const saved = (page: Page) =>
	expect(page.locator(".bar .state")).toHaveText("保存しました");
/** The work as it is stored, letter for letter. */
const stored = (page: Page) =>
	page.evaluate(async () =>
		(await fetch(`/api${location.pathname}/file`)).text(),
	);
async function open(
	page: Page,
	what: "見本「桃を拾う」" | "見本「桃太郎のはじまり」" | "空の作品",
) {
	await page.goto("/");
	await page.getByRole("button", { name: what }).click();
	await expect(field(page, "作品の題")).toBeVisible();
}

test("a play of two scenes is made of nothing with the page alone, and plays to its end", async ({
	page,
}) => {
	await open(page, "空の作品");
	await pictured(page, "empty");
	await field(page, "作品の題").fill("桃の話");
	await button(page, "人を足す").click();
	await field(page, "名前").fill("おばあさん");
	await button(page, "大きな桃を足す").click();
	await button(page, "場面を足す").click();
	await field(page, "おばあさん").selectOption("浅瀬");
	await field(page, "大きな桃").selectOption("浅瀬");
	await field(page, "時刻").selectOption("夕方");
	await button(page, "語り").click();
	await field(page, "文").fill("桃です。");
	await button(page, "拾う").click();
	await button(page, "場面を足す").click();
	await button(page, "せりふ").click();
	await field(page, "文").fill("重いねえ。");
	await ready(page);
	await saved(page);
	await pictured(page, "made");
	await button(page, "最初へ").click();
	await button(page, "試写する").click();
	const said = page.locator(".picture p");
	await expect(said).toHaveText("桃です。");
	await expect(said).toHaveText(/重いねえ。/, { timeout: 30_000 });
	await expect(button(page, "最初から")).toBeVisible({ timeout: 15_000 });
	const { scenes } = JSON.parse(await stored(page)) as {
		scenes: { beats: { events: { do: string }[] }[] }[];
	};
	expect(
		scenes.map(({ beats }) =>
			beats.flatMap(({ events }) => events.map((it) => it.do)),
		),
	).toEqual([["narrate", "pickUp"], ["say"]]);
});

test("words are changed: they alone, at once on the stage, and there when it is opened again", async ({
	page,
}) => {
	await open(page, "見本「桃を拾う」");
	await ready(page);
	await pictured(page, "editor");
	const before = await stored(page);
	await page.locator("#card-e6").click();
	await expect(page.locator(".picture p")).toHaveText(/大きな桃だこと/);
	await pictured(page, "editor-card");
	// From the key to a picture that has the letter in it.
	await page.evaluate(() => {
		const waits: number[] = [];
		Object.assign(window, { waits });
		let from = 0;
		document.addEventListener("input", () => (from = performance.now()), true);
		new MutationObserver(() => {
			if (from) waits.push(performance.now() - from);
			from = 0;
		}).observe(document.querySelector(".picture p")!, {
			childList: true,
			characterData: true,
			subtree: true,
		});
	});
	await field(page, "文").evaluate((it: HTMLTextAreaElement) => {
		it.focus();
		it.setSelectionRange(it.value.length, it.value.length);
	});
	await field(page, "文").pressSequentially("おお！", { delay: 400 });
	const waits = await page.evaluate(
		() => (window as unknown as { waits: number[] }).waits,
	);
	expect(waits).toHaveLength(3);
	measured("from-a-key-to-the-picture-ms", waits);
	expect(Math.max(...waits)).toBeLessThan(300);
	await field(page, "文").blur();
	await saved(page);
	const after = await stored(page);
	expect(after).toBe(before.replace("だこと。", "だこと。おお！"));

	await page.reload();
	await expect(page.locator("#card-e6")).toContainText("おお！");
	await button(page, "取り消す").click();
	await expect(page.locator("#card-e6")).not.toContainText("おお！");
	await saved(page);
	expect(await stored(page)).toBe(before);
	await button(page, "やり直す").click();
	await expect(page.locator("#card-e6")).toContainText("おお！");
	await saved(page);
	expect(await stored(page)).toBe(after);
});

test("the picture is played faster, and seen from elsewhere for as long as its scene lasts", async ({
	page,
}) => {
	await open(page, "見本「桃を拾う」");
	await ready(page);
	const clock = page.locator(".clock");
	const second = async () => Number.parseFloat((await clock.textContent())!);
	await button(page, "最初へ").click();
	await button(page, "上から").click();
	await expect(button(page, "上から")).toHaveAttribute("aria-pressed", "true");
	await pictured(page, "from-above");
	await button(page, "次の場面へ").click();
	await expect(button(page, "作品どおり")).toHaveAttribute(
		"aria-pressed",
		"true",
	);
	expect(await second()).toBeGreaterThan(5);
	await button(page, "前の場面へ").click();
	await expect(clock).toHaveText(/^0\.0 /);
	await field(page, "再生の速さ").selectOption("2倍");
	await button(page, "試写する").click();
	await expect.poll(second).toBeGreaterThan(0.2);
	const [from, since] = [await second(), Date.now()];
	await page.waitForTimeout(2000);
	const gone = ((await second()) - from) / ((Date.now() - since) / 1000);
	expect(gone).toBeGreaterThan(1.7);
	expect(gone).toBeLessThan(2.3);
});

test("what is wrong is found from the list of it", async ({ page }) => {
	await open(page, "見本「桃を拾う」");
	await page.locator("#card-e4").click();
	await button(page, "消す").click();
	await page.getByRole("tab", { name: /AI に頼む/ }).click();
	await button(page, /^間違いが1つあります/).click();
	await expect(page.getByRole("dialog", { name: "直す所" })).toBeVisible();
	await pictured(page, "mending");
	await page.getByRole("dialog").getByRole("button", { name: /拾う/ }).click();
	await expect(page.getByRole("dialog")).toHaveCount(0);
	await expect(page.locator("#card-e5")).toBeFocused();
	await expect(page.locator("#card-e5")).toBeInViewport();
});

test("a work made with other versions of its parts is not shown before somebody takes those that there are", async ({
	page,
}) => {
	await open(page, "見本「桃を拾う」");
	await ready(page);
	await saved(page);
	const before = await stored(page);
	const id = await page.evaluate(async (text) => {
		const work = JSON.parse(text);
		work.madeWith.people += 1;
		work.madeWith.stages["river-bank"] += 1;
		const answer = await fetch("/api/works", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ work }),
		});
		return ((await answer.json()) as { id: string }).id;
	}, before);
	await page.goto(`/works/${id}`);
	const instead = page.locator(".instead");
	await expect(instead).toContainText("今と違う版の部品で作られています", {
		timeout: 40_000,
	});
	await expect(button(page, /^間違いが2つあります/)).toBeVisible();
	await expect(page.locator(".picture p")).toBeHidden();
	await pictured(page, "other-versions");
	await instead.getByRole("button", { name: "今の版に替える" }).click();
	await ready(page);
	await saved(page);
	expect(await stored(page)).toBe(before);
	await expect(page.getByRole("link", { name: "見る" })).toBeVisible();
	await button(page, "取り消す").click();
	await expect(instead).toContainText("今と違う版の部品で作られています");
});

test("cards are put in, changed, moved and taken out by the keyboard alone", async ({
	page,
}) => {
	await open(page, "見本「桃を拾う」");
	const at = () => page.evaluate(() => document.activeElement?.id ?? "");
	/** Goes on with the key that people use, until it is there. */
	async function go(id: string, key = "Tab") {
		for (let i = 0; i < 120; i++) {
			if ((await at()) === id) return;
			await page.keyboard.press(key);
		}
		throw new Error(`${id} cannot be reached by ${key}`);
	}
	const order = () =>
		page
			.locator(".card-head")
			.evaluateAll((all) => all.map(({ id }) => id.slice(5)).join(" "));
	await go("card-e4");
	await page.keyboard.press("Enter");
	await go("add-say");
	await page.keyboard.press("Enter");
	await expect(page.locator("#card-e12")).toBeFocused();
	expect(await order()).toBe("e1 e2 e3 e4 e12 e5 e6 e7");
	await page.keyboard.press("Tab");
	await page.keyboard.press("Tab");
	await page.keyboard.type("よいしょ。");
	await expect(page.locator("#card-e12")).toContainText("よいしょ。");
	await go("up-e12");
	await page.keyboard.press("Enter");
	await expect.poll(order).toBe("e1 e2 e3 e12 e4 e5 e6 e7");
	await go("remove-e12");
	await page.keyboard.press("Enter");
	await expect.poll(order).toBe("e1 e2 e3 e4 e5 e6 e7");
	await saved(page);
});

test("without a graphics card a work can still be written, and the page says why nothing is seen", async ({
	page,
	wrong,
}) => {
	await page.addInitScript(() => {
		HTMLCanvasElement.prototype.getContext = () => null;
	});
	await open(page, "見本「桃を拾う」");
	await expect(page.getByText("舞台を描けませんでした。")).toBeVisible();
	await field(page, "作品の題").fill("見えない作品");
	await saved(page);
	expect(JSON.parse(await stored(page))).toMatchObject({
		title: "見えない作品",
	});
	expect(wrong.splice(0).length).toBeGreaterThan(0);
});

test("the history and the list of works", async ({ page }) => {
	await open(page, "見本「桃を拾う」");
	await field(page, "作品の題").fill("桃と川");
	await field(page, "作品の題").blur();
	await saved(page);
	await button(page, "履歴").click();
	await expect(page.getByText("今の版")).toBeVisible();
	await pictured(page, "history");
	await page.keyboard.press("Escape");
	await expect(page.getByRole("dialog")).toHaveCount(0);
	await page.getByRole("link", { name: "作品一覧" }).click();
	await expect(page.getByRole("link", { name: /桃と川/ })).toBeVisible();
	await pictured(page, "works");
	const all = page.locator(".work-cards li");
	const many = await all.count();
	await button(page, "「桃と川」を消す").click();
	await page.getByRole("dialog").getByRole("button", { name: "消す" }).click();
	await expect(all).toHaveCount(many - 1);
});

test("what is said while it plays is done at once, or the show waits for it and goes on with what is new", async ({
	page,
}) => {
	test.setTimeout(120_000);
	// (Whoever writes is played here: the edits come after a while, as they would, and are done by the real API.)
	const asked: { watched: { played: { beat: string } }; revision: number }[] =
		[];
	const { promise: answered, resolve: answer } = Promise.withResolvers<void>();
	await page.route("**/ask", async (route) => {
		const body = route.request().postDataJSON() as (typeof asked)[number];
		asked.push(body);
		await answered;
		const { played } = body.watched;
		const done = await page.evaluate(
			async ({ path, sent }) =>
				(
					await fetch(path, {
						method: "POST",
						headers: { "Content-Type": "application/json" },
						body: JSON.stringify(sent),
					})
				).json(),
			{
				path: route.request().url().replace(/ask$/, "edits"),
				sent: {
					revision: body.revision,
					played,
					edits: [
						{
							op: "addBeat",
							to: "river",
							beat: {
								events: [
									{ do: "say", who: "grandmother", text: "あれは何かしら。" },
								],
							},
							place: { after: played.beat },
						},
					],
				},
			},
		);
		await route.fulfill({
			json: { ...done, says: "せりふを足しました。", without: [] },
		});
	});
	await open(page, "見本「桃を拾う」");
	await ready(page);
	const clock = page.locator(".clock");
	const second = async () => Number.parseFloat((await clock.textContent())!);
	const said = page.locator(".picture p");
	const call = field(page, "観ながら言う");
	await button(page, "最初へ").click();
	await button(page, "試写する").click();
	await expect.poll(second).toBeGreaterThan(0.5);

	// An order is done before anybody would notice that it takes time.
	await call.fill("上から見せて");
	const took = await page.evaluate(async () => {
		const above = [...document.querySelectorAll(".shots button")].find(
			({ textContent }) => textContent === "上から",
		)!;
		const from = performance.now();
		document.querySelector<HTMLButtonElement>(".call [type=submit]")!.click();
		while (above.getAttribute("aria-pressed") !== "true")
			await new Promise(requestAnimationFrame);
		return performance.now() - from;
	});
	measured("from-an-order-to-the-picture-ms", took);
	expect(took).toBeLessThan(200);

	await call.fill("何だろうって言わせて");
	await button(page, "言う").click();
	await expect(page.getByRole("timer")).toBeVisible();
	await expect(button(page, "試写する")).toBeVisible({ timeout: 30_000 });
	const waited = await second();
	await pictured(page, "waiting");
	await page.waitForTimeout(700);
	expect(await second()).toBe(waited);
	expect(asked[0]!.watched).toMatchObject({
		played: { scene: "river", beat: "b1" },
		shot: "above",
	});
	answer();
	await expect(said).toHaveText(/あれは何かしら。/, { timeout: 10_000 });
	expect(await second()).toBeGreaterThanOrEqual(waited);
	expect(await second()).toBeLessThan(waited + 3);
	await expect(page.locator(".told-bar")).toContainText("せりふを足しました。");
	await expect(call).toHaveValue("");
	// What has been seen is there as it was.
	const { scenes } = JSON.parse(await stored(page)) as {
		scenes: { beats: { id: string }[] }[];
	};
	expect(scenes[0]!.beats.map(({ id }) => id).slice(0, 1)).toEqual(["b1"]);
	expect(scenes[0]!.beats).toHaveLength(5);
	await button(page, "止める").click();
});
