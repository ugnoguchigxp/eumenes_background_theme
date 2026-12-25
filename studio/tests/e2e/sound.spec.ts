/** What is heard of a work is seen, put elsewhere and made anew in the browser, with the sounds that are kept in git. */
import type { Page } from "@playwright/test";
import { expect, measured, pictured, test } from "./studio";

/** `late`: seconds from when it is sent out until it is heard. */
type Started = {
	when: number;
	offset: number;
	loops: boolean;
	late: number;
};
type Heard = {
	context?: AudioContext;
	started: Started[];
	seen: { at: number; second: number }[];
};
/** Pixels that a second takes when the page opens. */
const ZOOM = 40;
const bar = (page: Page, key: string) => page.locator(`#bar-${key}`);
const button = (page: Page, name: string | RegExp) =>
	page.getByRole("button", { name, exact: typeof name === "string" });
const field = (page: Page, name: string) =>
	page.getByLabel(name, { exact: true });
const saved = (page: Page) =>
	expect(page.locator(".bar .state")).toHaveText("保存しました");
/** Which second of the work a bar begins at. */
const second = (page: Page, key: string) =>
	bar(page, key).evaluate(
		(it, zoom) => Number.parseFloat(it.style.left) / zoom,
		ZOOM,
	);
type Kept = {
	id: string;
	voice?: object;
	sounds?: object[];
};
const stored = (page: Page, id: string) =>
	page.evaluate(async (id) => {
		const { scenes } = (await (
			await fetch(`/api${location.pathname}/file`)
		).json()) as { scenes: { beats: { events: Kept[] }[] }[] };
		return scenes
			.flatMap(({ beats }) => beats.flatMap(({ events }) => events))
			.find((it) => it.id === id)!;
	}, id);

/** The peach's play, once it can be seen and heard. */
async function open(page: Page) {
	// What is begun to be heard, and where the picture is all the while.
	await page.addInitScript(() => {
		const heard: Heard = { started: [], seen: [] };
		Object.assign(window, { heard });
		const { start } = AudioBufferSourceNode.prototype;
		AudioBufferSourceNode.prototype.start = function (
			this: AudioBufferSourceNode,
			when = 0,
			offset = 0,
			...rest
		) {
			const context = this.context as AudioContext;
			heard.context = context;
			const late = context.outputLatency || context.baseLatency || 0;
			heard.started.push({ when, offset, loops: this.loop, late });
			start.call(this, when, offset, ...rest);
		};
		new MutationObserver(() => {
			const head = document.querySelector<HTMLElement>(".lane-head");
			if (head && heard.context)
				heard.seen.push({
					at: heard.context.currentTime,
					second: Number.parseFloat(head.style.left),
				});
		}).observe(document, {
			subtree: true,
			attributes: true,
			attributeFilter: ["style"],
		});
	});
	await page.goto("/");
	await button(page, "見本「桃太郎のはじまり」から").click();
	await expect(page.locator(".picture-place")).toHaveAttribute(
		"data-state",
		"ready",
		{ timeout: 40_000 },
	);
	await expect(bar(page, "voice-e1").locator("svg")).toBeAttached({
		timeout: 20_000,
	});
}

test("all that is heard is seen along the time, and begins with the picture", async ({
	page,
}) => {
	await open(page);
	await expect(page.locator('.lane-bar[data-silent="true"]')).toHaveCount(0);
	await expect(page.locator('.lane-bar[data-kind="voice"]')).toHaveCount(10);
	await expect(page.locator('.lane-bar[data-kind="effect"]')).toHaveCount(4);
	expect(await page.locator(".foot").count()).toBeGreaterThan(20);
	await pictured(page, "sound");
	const at = await second(page, "voice-e1");
	expect(at).toBeGreaterThan(2.9);
	await button(page, "試写する").click();
	await expect
		.poll(
			() =>
				page.evaluate(
					() =>
						(window as unknown as { heard: Heard }).heard.seen.at(-1)?.second,
				),
			{ timeout: 20_000 },
		)
		.toBeGreaterThan((at + 1) * ZOOM);
	await button(page, "止める").click();
	const { started, seen } = await page.evaluate(() => {
		const { started, seen } = (window as unknown as { heard: Heard }).heard;
		return { started, seen };
	});
	/** The second of the picture at a moment of what is heard, between the two that were drawn around it. */
	const pictureAt = (when: number) => {
		const i = seen.findIndex((it) => it.at > when);
		const [a, b] = [seen[i - 1]!, seen[i]!];
		const part = (when - a.at) / (b.at - a.at || 1);
		return (a.second + (b.second - a.second) * part) / ZOOM;
	};
	// Three go on all the time; the first that does not is the voice.
	const voice = started.find(
		({ loops, when }) => !loops && Math.abs(pictureAt(when) - at) < 0.5,
	)!;
	const { when, late, offset } = voice;
	const apart = (pictureAt(when + late) - offset - at) * 1000;
	measured("a-voice-and-the-picture-apart-ms", { apart, late: late * 1000 });
	expect(Math.abs(apart)).toBeLessThan(40);
});

test("the page of a work is heard as the studio has it: the same, at the same times", async ({
	page,
}) => {
	await open(page);
	const drawn = await page.evaluate(
		(zoom) =>
			[
				...document.querySelectorAll<HTMLElement>(".lane-bar, .foot, .lasting"),
			].map((it) => Number.parseFloat(it.style.left) / zoom),
		ZOOM,
	);
	expect(drawn.length).toBeGreaterThan(60);
	await page.goto(`${new URL(page.url()).pathname}/play`);
	const played = await page.waitForFunction(
		() =>
			(
				window as unknown as { play?: { heard?: { cues: { from: number }[] } } }
			).play?.heard?.cues.map(({ from }) => from),
		undefined,
		{ timeout: 40_000 },
	);
	const heard = (await played.jsonValue())!.toSorted((a, b) => a - b);
	const seen = drawn.toSorted((a, b) => a - b);
	expect(heard).toHaveLength(seen.length);
	// (The page rounds where a bar is drawn.)
	const apart = heard.map((it, i) => Math.abs(it - seen[i]!));
	expect(Math.max(...apart)).toBeLessThan(0.02);
	measured("sounds-of-the-page-and-the-studio", drawn.length);
});

test("a voice and a sound are put elsewhere by hand and with the keys, and are there when it is opened again", async ({
	page,
}) => {
	await open(page);
	const last = await second(page, "voice-e36");
	// From the key that is let go to the time that the rest of the work has then.
	await page.evaluate(() => {
		const waits: number[] = [];
		Object.assign(window, { waits });
		let from = 0;
		document.addEventListener("keyup", () => (from = performance.now()), true);
		new MutationObserver(() => {
			if (from) waits.push(performance.now() - from);
			from = 0;
		}).observe(document.querySelector("#bar-voice-e36")!, {
			attributes: true,
			attributeFilter: ["style"],
		});
	});
	await bar(page, "voice-e7").click();
	for (let i = 0; i < 4; i++) {
		await page.keyboard.press("Shift+ArrowRight");
		await page.waitForTimeout(300);
	}
	expect(await second(page, "voice-e36")).toBeCloseTo(last + 2, 1);
	const waits = await page.evaluate(
		() => (window as unknown as { waits: number[] }).waits,
	);
	expect(waits).toHaveLength(4);
	measured("from-a-key-to-the-times-after-it-ms", waits);
	expect(Math.max(...waits)).toBeLessThan(300);
	await saved(page);
	expect(await stored(page, "e7")).toMatchObject({ voice: { after: 2 } });

	const sound = bar(page, "effect-e6-0");
	const at = await second(page, "effect-e6-0");
	await sound.scrollIntoViewIfNeeded();
	const place = (await sound.boundingBox())!;
	const [x, y] = [place.x + 2, place.y + place.height / 2];
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x + 30, y, { steps: 4 });
	await pictured(page, "sound-dragged");
	await page.mouse.move(x + 60, y, { steps: 4 });
	await page.mouse.up();
	await saved(page);
	expect(await stored(page, "e6")).toMatchObject({
		sounds: [{ sound: "splash-1", after: 1.5 }],
	});

	await page.reload();
	await expect(bar(page, "effect-e6-0")).toBeVisible({ timeout: 30_000 });
	expect(await second(page, "effect-e6-0")).toBeCloseTo(at + 1.5, 1);
	await button(page, "取り消す").click();
	await saved(page);
	expect(await stored(page, "e6")).toMatchObject({
		sounds: [{ sound: "splash-1" }],
	});
});

test("what is being written belongs to what was chosen then, and what is taken out is heard no more", async ({
	page,
}) => {
	await open(page);
	await bar(page, "voice-e7").click();
	await field(page, "前に置く間（秒）").pressSequentially("1");
	await bar(page, "voice-e10").click();
	await expect(field(page, "前に置く間（秒）")).toHaveValue("0");
	await saved(page);
	expect(await stored(page, "e7")).toMatchObject({ voice: { after: 1 } });
	expect(await stored(page, "e10")).not.toHaveProperty("voice");
	// Listening to one is over when one goes elsewhere: it plays on from there.
	await button(page, "ここだけ聴く").click();
	await page.locator("#card-e13").click();
	await page.waitForTimeout(5_000);
	await expect(button(page, "止める")).toBeVisible();
	await button(page, "止める").click();

	// A work without a sound is given one, and that is taken out again.
	await page.goto("/");
	await button(page, "見本「桃を拾う」から").click();
	await expect(page.locator(".picture-place")).toHaveAttribute(
		"data-state",
		"ready",
		{ timeout: 40_000 },
	);
	await page.locator("#card-e1").click();
	await field(page, "効果音を足す").selectOption("赤ん坊の声");
	await expect(bar(page, "effect-e1-0").locator("svg")).toBeAttached();
	await button(page, "この音を消す").click();
	await expect(bar(page, "effect-e1-0")).toHaveCount(0);
	await button(page, "最初へ").click();
	await button(page, "試写する").click();
	await page.waitForTimeout(2_000);
	const { started } = await page.evaluate(
		() => (window as unknown as { heard: Heard }).heard,
	);
	expect(started).toEqual([]);
});

test("a line that is written anew is said anew by itself, and nobody waits for it", async ({
	page,
}) => {
	const asked: string[] = [];
	let go = () => {};
	const gate = new Promise<void>((resolve) => (go = resolve));
	await page.route("**/api/voices/one", async (route) => {
		asked.push(route.request().postData()!);
		await gate;
		await route.fallback();
	});
	await open(page);
	await bar(page, "voice-e7").click();
	await field(page, "文").fill("まあ、大きな桃ですこと。");
	const own = bar(page, "voice-e7");
	await expect(own).toHaveAttribute("data-silent", "true");
	await expect(page.getByText("声を作っています（残り1）")).toBeVisible({
		timeout: 5_000,
	});
	await pictured(page, "sound-made");
	// All the while it is written, seen and kept as ever.
	await field(page, "冒頭の間（秒）").or(field(page, "音量（dB）")).fill("-3");
	await page.keyboard.press("Tab");
	await saved(page);
	expect(await stored(page, "e7")).toMatchObject({ voice: { loud: -3 } });
	await button(page, "ここだけ聴く").click();
	await expect(button(page, "止める")).toBeVisible();
	go();
	await expect(own).toHaveAttribute("data-silent", "false");
	await expect(own.locator("svg")).toBeAttached();
	await expect(button(page, "止める")).toHaveCount(0, { timeout: 15_000 });
	expect(asked).toHaveLength(1);
	expect(asked[0]).toContain("まあ、大きな桃ですこと。");
	await expect(page.locator('.lane-bar[data-silent="true"]')).toHaveCount(0);
});
