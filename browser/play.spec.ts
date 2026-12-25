/** The page that plays a work (../scripts/play.ts), as it opens from the disk: nothing serves it. */
import { expect, test, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import sharp from "sharp";
import type {} from "../scripts/play/page";
import peach from "../scripts/play/momotaro-river.json" with { type: "json" };
import tale from "../scripts/play/momotaro.json" with { type: "json" };
import { registered } from "../scripts/play/registered";

test.use({
	viewport: { width: 1280, height: 720 },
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
});

const root = join(import.meta.dirname, "..");
const folder = join(root, "verification-reports/play");
const written = join(folder, "play.html");
const bad: string[] = [];

test.beforeAll(() => {
	execFileSync("bun", ["scripts/play.ts"], { cwd: root });
});
test.beforeEach(({ page }) => {
	bad.length = 0;
	page.on("pageerror", (e) => bad.push(e.message));
	page.on("console", (m) => {
		if (m.type() === "error" || /GL_INVALID|WebGL:|THREE\./.test(m.text()))
			bad.push(m.text());
	});
	page.on("request", (r) => {
		if (!/^(file|data|blob):/.test(r.url())) bad.push(`asks ${r.url()}`);
	});
});
test.afterEach(() => expect(bad).toEqual([]));

/** Opens the page; with `slow`, its time goes on only when the test says so. */
async function open(
	page: Page,
	slow = false,
	href = pathToFileURL(written).href,
) {
	if (slow) await page.clock.install({ time: 0 });
	await page.goto(href);
	await page.waitForFunction(() => window.play?.shown());
	if (slow) await page.clock.pauseAt(60_000);
}
/** Writes the page of another work, and says where it is. */
function pageOf(work: unknown) {
	const [from, out] = ["work.json", "page.html"].map((name) =>
		test.info().outputPath(name),
	);
	writeFileSync(from!, JSON.stringify(work));
	execFileSync("bun", ["scripts/play.ts", from!, out!], { cwd: root });
	return pathToFileURL(out!).href;
}
const shown = (page: Page) =>
	page.evaluate(() => {
		const { second, shot } = window.play!.shown()!;
		return { second, shot };
	});

test("it opens and plays to its end by itself, and stays there", async ({
	page,
}) => {
	test.setTimeout(90_000);
	await open(page);
	await expect(page.locator("#wait")).toBeHidden();
	await expect(page.locator("#wait-progress")).toHaveJSProperty("max", 4);
	await expect(page.locator("#wait-progress")).toHaveJSProperty("value", 4);
	await expect(page.locator("#start")).toBeEnabled();
	const said = page.locator("#picture p");
	await expect(said).toHaveText(/桃が流れてきました/);
	const long = await page.evaluate(() => window.play!.show.clock.seconds());
	expect(long).toBeGreaterThan(20);
	await expect(said).toHaveText(/^おばあさん.*大きな桃/, { timeout: 60_000 });
	await expect
		.poll(async () => (await shown(page)).second, { timeout: 60_000 })
		.toBe(long);
	await expect(page.locator("#start")).toHaveText("最初から");
	expect((await shown(page)).second).toBe(long);
	await expect(said).toBeHidden();
	// From an event in the list it goes on once more.
	await page.locator('[data-event="e5"]').click();
	await expect(page.locator("#start")).toHaveText("止める");
	expect((await shown(page)).second).toBeLessThan(long);
});

for (const [name, work] of [
	["the peach", peach],
	["the tale", tale],
] as const) {
	test(`a hundred times stopped, seen from elsewhere and resumed, ${name} is what it is at that second`, async ({
		page,
	}) => {
		test.setTimeout(240_000);
		await open(page, true, pageOf(work));
		const play = page.locator("#start");
		const views = page.locator("#shots button");
		const many = await views.count();
		const seen = { reaching: 0, holding: 0, walking: 0, cut: 0, over: 0 };
		const scenes = new Set<string>();
		await page.locator('[data-event="e1"]').click();
		for (let i = 0; i < 100; i++) {
			// (The seconds between are not drawn: a scene hangs on none before it. Some leaps are longer than any words
			// are: who is stopped in the middle of them begins them again, and would never get past.)
			await page.clock.fastForward((i * 997) % 7300);
			await page.clock.runFor(40);
			// At the end it has stopped by itself.
			if ((await play.textContent()) === "止める") await play.click();
			else seen.over++;
			await page.clock.runFor(40);
			await expect(play).not.toHaveText("止める");
			const before = await shown(page);
			const view = views.nth(i % many);
			await view.click();
			await page.clock.runFor(40);
			await expect(view).toHaveAttribute("aria-pressed", "true");
			const asked = page.evaluate(async () => {
				const page = window.play!;
				const { second, shot, scene, table } = page.shown()!;
				const told = ({ people, things, ...rest }: typeof scene) =>
					JSON.stringify([[...people], [...things], rest]);
				// What another show draws of that second, which has never drawn anything else.
				const fresh = await page.another();
				const should = fresh.show.draw(second)!.scene;
				const [a, b] = [page, fresh].map((it) =>
					page.placed(it.stage(table.stage)),
				);
				fresh.show.dispose();
				const all = [...scene.people.values()];
				return {
					second,
					shot,
					asked: scene.shot,
					in: table.scene,
					stage: table.stage,
					same: told(scene) === told(page.sceneAt(table, second)),
					again: told(scene) === told(should),
					off: Math.max(...a!.map((x, i) => Math.abs(x - b![i]!))),
					many: a!.length,
					lift: all.some(({ lift }) => lift && lift.how < lift.grasp),
					holds: all.some(({ holds }) => holds),
					walks: all.some(({ walk }) => walk),
					words: scene.words && table.words.find(({ to }) => second < to),
				};
			});
			// (Another show gives the page its turn while it is made, and the page has none but what it is given here.)
			let made = false;
			void asked.finally(() => (made = true)).catch(() => {});
			while (!made) await page.clock.runFor(40);
			const now = await asked;
			// Another view, and not another second.
			expect(now.second).toBe(before.second);
			// (One that this scene's stage does not have leaves it as the work has it.)
			const chosen = Object.keys(registered.stages["river-bank"]!.shots)[
				(i % many) - 1
			];
			expect(now.shot).toBe(
				chosen && chosen in registered.stages[now.stage]!.shots
					? chosen
					: now.asked,
			);
			expect(now).toMatchObject({ same: true, again: true });
			expect(now.many).toBeGreaterThan(100);
			expect(now.off).toBeLessThan(1e-9);
			scenes.add(now.in);
			if (now.lift) seen.reaching++;
			if (now.holds) seen.holding++;
			if (now.walks) seen.walking++;
			await play.click();
			await page.clock.runFor(40);
			const on = (await shown(page)).second;
			if (now.words && now.second > now.words.from) {
				// In the middle of words: they are said again from their beginning.
				seen.cut++;
				expect(on - now.words.from).toBeLessThan(0.1);
			}
			await expect(play).toHaveText("止める");
		}
		for (const times of [seen.reaching, seen.holding, seen.walking, seen.cut])
			expect(times).toBeGreaterThan(4);
		expect(seen.over).toBeGreaterThan(0);
		expect(scenes.size).toBe(work.scenes.length);
	});

	test(`a second of ${name} gone to looks as it does when played through, in numbers and in the picture`, async ({
		page,
	}) => {
		test.setTimeout(240_000);
		await open(page, true, pageOf(work));
		const found = await page.evaluate(() => {
			const page = window.play!;
			const { show, renderer } = page;
			/** Draws that second, and says where everything is then. */
			const placedAt = (t: number) =>
				page.placed(page.stage(show.draw(t)!.table.stage));
			const gl = renderer.getContext();
			const [wide, high] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
			const pixels = () => {
				const out = new Uint8Array(wide * high * 4);
				gl.readPixels(0, 0, wide, high, gl.RGBA, gl.UNSIGNED_BYTE, out);
				return out;
			};
			const times = Array.from(
				{ length: Math.floor(show.clock.seconds() * 5) + 1 },
				(_, i) => i / 5,
			);
			// Played through, picture after picture.
			const through = new Map<
				number,
				{ placed: number[]; seen?: Uint8Array }
			>();
			for (const [i, t] of times.entries()) {
				for (let k = 5; k > 0; k--) show.draw(Math.max(0, t - k / 60));
				through.set(t, {
					placed: placedAt(t),
					...(i % 20 === 0 && { seen: pixels() }),
				});
			}
			let [off, other, looked] = [0, 0, 0];
			// And gone to, in no order.
			for (const t of times.toSorted(
				(a, b) => ((a * 79190) % 1009) - ((b * 79190) % 1009),
			)) {
				const { placed, seen } = through.get(t)!;
				for (const [i, x] of placedAt(t).entries())
					off = Math.max(off, Math.abs(x - placed[i]!));
				if (!seen) continue;
				looked++;
				if (pixels().some((x, i) => x !== seen[i])) other++;
			}
			const different = new Set(
				[...through.values()].map(({ placed }) => placed.join()),
			).size;
			return { off, other, looked, times: times.length, different };
		});
		expect(found.times).toBeGreaterThan(100);
		expect(found.different).toBeGreaterThan(100);
		expect(found.looked).toBeGreaterThan(5);
		expect(found).toMatchObject({ off: 0, other: 0 });
	});
}

test("the light of one scene leaves nothing behind in the next", async ({
	page,
}) => {
	test.setTimeout(120_000);
	const pictures = async (first: string) => {
		const work = structuredClone(peach);
		work.scenes[0]!.time = first;
		work.scenes[1]!.time = "evening";
		await page.goto(pageOf(work));
		await page.waitForFunction(() => window.play?.shown());
		return page.evaluate(() => {
			const { show, renderer } = window.play!;
			show.clock.stop(performance.now() / 1000);
			const gl = renderer.getContext();
			const [wide, high] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
			const [one, two] = show.tables();
			return [one!.from + 2, two!.from + 1, two!.to - 1].map((second) => {
				show.draw(second);
				const out = new Uint8Array(wide * high * 4);
				gl.readPixels(0, 0, wide, high, gl.RGBA, gl.UNSIGNED_BYTE, out);
				// (Enough to tell one picture from another.)
				let sum = 0;
				for (const x of out) sum = (Math.imul(sum, 31) + x) | 0;
				return sum;
			});
		});
	};
	const [morning, ...after] = await pictures("morning");
	const [evening, ...should] = await pictures("evening");
	expect(morning).not.toBe(evening);
	expect(after).toEqual(should);
});

test("another view is there within 0.2 seconds, and the scene goes on", async ({
	page,
}) => {
	await open(page);
	const took = await page.evaluate(async () => {
		const page = window.play!;
		const gl = page.renderer.getContext();
		const buttons = [...document.querySelectorAll("#shots button")];
		const out: number[] = [];
		for (let i = 0; i < 10; i++) {
			const [button, shot] = i % 2 ? [1, "wide"] : [2, "medium"];
			const from = performance.now();
			(buttons[button as number] as HTMLElement).click();
			while (page.shown()!.shot !== shot)
				await new Promise(requestAnimationFrame);
			gl.finish();
			out.push(performance.now() - from);
			await new Promise((done) => setTimeout(done, 50));
		}
		return {
			out,
			playing: page.show.clock.playing(performance.now() / 1000),
		};
	});
	console.log(`another view after ${Math.max(...took.out).toFixed(0)} ms`);
	expect(Math.max(...took.out)).toBeLessThan(200);
	expect(took.playing).toBe(true);
});

for (const deviceScaleFactor of [1, 2])
	test(`all of the picture is to be seen at ${deviceScaleFactor} points a pixel`, async ({
		browser,
	}) => {
		const page = await browser.newPage({ deviceScaleFactor });
		await open(page);
		const boxes = await page.evaluate(() => {
			const box = (of: Element) => of.getBoundingClientRect().toJSON();
			const canvas = document.querySelector("canvas")!;
			return {
				points: [canvas.width, canvas.height],
				seen: box(canvas),
				room: box(document.querySelector("main")!),
				said: box(document.querySelector("#picture p")!),
			};
		});
		const { seen, room, said, points } = boxes;
		for (const [inner, outer] of [
			[seen, room],
			[said, seen],
		]) {
			expect(inner.left).toBeGreaterThanOrEqual(outer.left - 0.5);
			expect(inner.top).toBeGreaterThanOrEqual(outer.top - 0.5);
			expect(inner.right).toBeLessThanOrEqual(outer.right + 0.5);
			expect(inner.bottom).toBeLessThanOrEqual(outer.bottom + 0.5);
		}
		const wanted = Math.min(1920, seen.width * deviceScaleFactor);
		expect(Math.abs(points[0]! - wanted)).toBeLessThanOrEqual(2);
		await page.close();
	});

test("the wait stays in the middle and the two return links work during preparation", async ({
	page,
}) => {
	// Use fragments so that following the links keeps the waiting page open.
	const template = readFileSync(join(root, "scripts/play/page.html"), "utf8");
	const markup = template.replace(
		"<!--header-->",
		`<header id="watch-header">
			<div class="watch-title">
				<a href="#edit">編集画面に戻る</a>
				<a href="#menu">メニューに戻る</a>
				<h1>桃太郎</h1>
			</div>
			<a class="watch-video" href="#video">動画に書き出す</a>
		</header>`,
	);
	const wait = page.locator("#wait");
	const progress = page.getByRole("progressbar", { name: "再生の準備" });
	const edit = page.getByRole("link", { name: "編集画面に戻る" });
	const menu = page.getByRole("link", { name: "メニューに戻る" });
	for (const [width, height] of [
		[1280, 600],
		[390, 750],
	] as const) {
		await page.setViewportSize({ width, height });
		await page.setContent(markup);
		await expect(page.getByRole("status")).toHaveText("台本と人物を準備中…");
		await expect(progress).toHaveJSProperty("value", 0);
		await page.locator("#picture").evaluate((picture) => {
			picture.style.height = `${picture.parentElement!.clientHeight}px`;
		});
		await expect(wait).toBeInViewport({ ratio: 1 });
		expect(await wait.boundingBox()).toEqual({ x: 0, y: 0, width, height });
		await expect(progress).toBeInViewport({ ratio: 1 });
		await page.keyboard.press("Tab");
		await expect(edit).toBeFocused();
		await page.keyboard.press("Tab");
		await expect(menu).toBeFocused();
		await page.keyboard.press("Tab");
		await expect(page.locator(":focus")).toHaveCount(0);
		await expect(page.locator(".watch-video")).toBeHidden();
		await edit.click();
		await expect(page).toHaveURL(/#edit$/);
		await menu.click();
		await expect(page).toHaveURL(/#menu$/);
	}
	await page.emulateMedia({ reducedMotion: "reduce" });
	await expect(progress).toHaveCSS("animation-name", "none");
});

test("a script that fails before playback starts replaces the progress bar with the error", async ({
	page,
}) => {
	const template = readFileSync(join(root, "scripts/play/page.html"), "utf8");
	await page.setContent(
		template.replace("/*code*/", "void process.env.BROODS;"),
	);
	await expect(page.getByRole("alert")).toHaveText(
		"描けませんでした：ReferenceError: process is not defined",
	);
	await expect(page.getByRole("progressbar")).toBeHidden();
	expect(bad.splice(0)).toEqual(["process is not defined"]);
});

declare global {
	interface Window {
		loadingTest?: {
			decode: (() => void)[];
			reports: { phase: string; detail: string; value: number }[];
		};
	}
}

test("the progress bar counts warmed shots, prepared moves, and decoded audio files", async ({
	page,
}) => {
	test.setTimeout(90_000);
	await page.setViewportSize({ width: 390, height: 750 });
	await page.addInitScript(() => {
		const decode = AudioContext.prototype.decodeAudioData;
		const loading: NonNullable<Window["loadingTest"]> = {
			decode: [],
			reports: [],
		};
		window.loadingTest = loading;
		AudioContext.prototype.decodeAudioData = function (...args) {
			return new Promise<void>((ready) => loading.decode.push(ready)).then(() =>
				decode.apply(this, args),
			);
		};
		document.addEventListener("DOMContentLoaded", () => {
			const wait = document.querySelector("#wait")!;
			const bar = wait.querySelector("progress")!;
			const phase = wait.querySelector("#wait-phase")!;
			const detail = wait.querySelector("#wait-detail")!;
			new MutationObserver(() =>
				loading.reports.push({
					phase: phase.textContent!,
					detail: detail.textContent!,
					value: bar.value,
				}),
			).observe(wait, { attributes: true, childList: true, subtree: true });
		});
	});
	await page.goto(pageOf(tale));
	const clips = await page.locator("#track").evaluate((track) => {
		const { clips } = JSON.parse(track.textContent!);
		return Object.keys(clips).length;
	});
	expect(clips).toBeGreaterThan(1);
	const bar = page.getByRole("progressbar", { name: "再生の準備" });
	const detail = page.locator("#wait-detail");
	await expect(page.getByRole("status")).toHaveText("音声を読み込み中…", {
		timeout: 60_000,
	});
	await expect(detail).toHaveText(`0 / ${clips} ファイル`);
	await expect(bar).toHaveJSProperty("value", 3);
	await page.waitForFunction(
		(clips) => window.loadingTest?.decode.length === clips,
		clips,
	);
	// The last file requested finishes first. Only that decoded file should count.
	await page.evaluate(() => window.loadingTest!.decode.pop()!());
	await expect(detail).toHaveText(`1 / ${clips} ファイル`);
	await expect(bar).toHaveJSProperty("value", 3 + 1 / clips);
	await expect(page.locator("#start")).toBeDisabled();
	await page.evaluate(() => {
		for (const ready of window.loadingTest!.decode.splice(0)) ready();
	});
	await page.waitForFunction(() => window.play?.shown());
	await expect(bar).toBeHidden();
	await expect(page.locator("#wait-progress")).toHaveJSProperty("value", 5);
	await expect(
		page.getByRole("button", { name: "再生", exact: true }),
	).toBeEnabled();
	const reports = await page.evaluate(() => window.loadingTest!.reports);
	const stages = reports.filter(
		({ phase, detail }) =>
			phase.startsWith("舞台") && /^[1-9]\d* \/ \d+ ショット$/.test(detail),
	);
	expect([...new Set(stages.map(({ phase }) => phase))]).toEqual([
		"舞台「川辺」を準備中…",
		"舞台「昔の家」を準備中…",
	]);
	expect(reports).toContainEqual(
		expect.objectContaining({
			phase: "動きを用意中…",
			detail: expect.stringMatching(/^[1-9]\d* \/ \d+ 件$/),
		}),
	);
	const values = reports.map(({ value }) => value);
	expect(values).toEqual(values.toSorted((a, b) => a - b));
});

test("an empty work shows an error in place of the progress bar", async ({
	page,
}) => {
	await page.goto(pageOf({ ...peach, scenes: [] }));
	await expect(page.getByRole("alert")).toHaveText(
		"上演できる場面がありません。",
	);
	await expect(page.getByRole("progressbar")).toBeHidden();
});

test("a work that cannot be played says what is wrong with it", async ({
	page,
}) => {
	const broken = structuredClone(peach);
	Object.assign(broken.scenes[0]!.beats[1]!.events[0]!, { to: "nowhere" });
	await page.goto(pageOf(broken));
	await expect(page.locator("#faults li")).toHaveText([/e4.*nowhere.*浅瀬/]);
	await expect(page.locator("#wait")).toBeHidden();
	await expect(page.locator("#side")).toBeHidden();
});

test("whatever the words are, they are words, and all of them are to be seen", async ({
	page,
}) => {
	const odd = structuredClone(peach);
	const signs = "/*code*/ /*worker*/ <!--model--> </script><b>$&";
	const text = signs.padEnd(120, "W");
	Object.assign(odd.scenes[0]!.beats[0]!.events[0]!, { text });
	await page.goto(pageOf(odd));
	await page.waitForFunction(() => window.play?.shown());
	await expect(page.locator("#picture p")).toHaveText(text);
	const wide = await page.evaluate(() =>
		["#picture p", '[data-event="e1"]'].map((name) => {
			const it = document.querySelector(name)!;
			return it.scrollWidth - it.clientWidth;
		}),
	);
	expect(Math.max(...wide)).toBeLessThanOrEqual(0);
});

test("all that was made for the graphics card is given back", async ({
	page,
}) => {
	await open(page);
	const left = await page.evaluate(async () => {
		const { show, renderer } = window.play!;
		show.clock.stop(performance.now() / 1000);
		await new Promise((then) => setTimeout(then, 200));
		const { memory } = renderer.info;
		const had = memory.geometries;
		show.dispose();
		return { had, geometries: memory.geometries, textures: memory.textures };
	});
	expect(left.had).toBeGreaterThan(30);
	expect(left.geometries).toBe(0);
	// The patterns of clothes stay: they are for all people that are made.
	expect(left.textures).toBeLessThanOrEqual(16);
});

test("when the graphics card is lost it says so, and stops", async ({
	page,
}) => {
	await open(page);
	await page.evaluate(() => window.play!.renderer.forceContextLoss());
	await expect(page.locator("#wait")).toHaveText(/開き直してください/);
	await expect(page.locator("#wait")).toHaveRole("alert");
	await expect(page.locator("canvas")).toBeHidden();
	const { second } = await shown(page);
	await page.waitForTimeout(300);
	expect((await shown(page)).second).toBe(second);
	expect(bad.splice(0)).toEqual([expect.stringContaining("Context Lost")]);
});

test("one goes from scene to scene, and watches it faster", async ({
	page,
}) => {
	await open(page, true);
	const [start, before, after] = ["start", "before", "after"].map((id) =>
		page.locator(`#${id}`),
	);
	const [river, home] = await page.evaluate(() =>
		window.play!.show.tables().map(({ scene, from }) => ({ scene, from })),
	);
	const second = async () => (await shown(page)).second;
	const soon = () => page.clock.runFor(40);
	await page.locator("#second").fill("0");
	await soon();
	await expect(before!).toBeDisabled();
	// Seen from elsewhere, but only in this scene.
	const above = page.locator("#shots button").nth(3);
	await above.click();
	await soon();
	await expect(above).toHaveAttribute("aria-pressed", "true");
	await after!.click();
	await soon();
	expect(await second()).toBe(home!.from);
	await expect(after!).toBeDisabled();
	await expect(page.locator("#shots button").first()).toHaveAttribute(
		"aria-pressed",
		"true",
	);
	await before!.click();
	await soon();
	expect(await second()).toBe(0);
	// The name of a scene has it played from its beginning.
	await expect(start!).toHaveText("再生");
	await page.locator(`[data-scene="${home!.scene}"]`).click();
	await soon();
	await expect(start!).toHaveText("止める");
	expect((await second()) - home!.from).toBeLessThan(0.1);
	await page.locator(`[data-scene="${river!.scene}"]`).click();
	await page.locator("#speed").selectOption("2倍");
	await soon();
	const from = await second();
	await page.clock.runFor(1000);
	expect((await second()) - from).toBeCloseTo(2, 1);
});
test("pictures of it to look at", async ({ page }) => {
	test.setTimeout(90_000);
	await open(page, true);
	await page.locator("#start").click();
	mkdirSync(folder, { recursive: true });
	const table = await page.evaluate(() =>
		window.play!.show.tables().flatMap(({ events }) => events),
	);
	const at = Object.fromEntries(table.map((event) => [event.id, event]));
	const { from, to } = at.e5!;
	const has = (from + to) / 2;
	const times: Record<string, number> = {
		"1-beginning": 0.5,
		"2-walking": at.e4!.from + 1.6,
		"3-reaching": has - 0.5,
		"4-grasp": has,
		"5-lifting": has + 0.7,
		"6-holding": at.e6!.from + 1,
		"7-carrying": at.e9!.from + 3,
		"8-putting": (at.e10!.from + at.e10!.to) / 2,
		"9-end": at.e11!.from + 1,
	};
	for (const [name, second] of Object.entries(times))
		for (const [button, shot] of [
			[1, "wide"],
			[2, "medium"],
			[3, "above"],
		] as const) {
			await page.locator("#second").fill(String(second.toFixed(2)));
			await page.locator("#shots button").nth(button).click();
			await page.clock.runFor(40);
			await sharp(await page.screenshot())
				.webp({ quality: 80 })
				.toFile(join(folder, `${name}-${shot}.webp`));
		}
});
