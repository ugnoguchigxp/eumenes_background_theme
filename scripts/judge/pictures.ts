/**
 * One picture of each beat of a work, drawn by the page that plays it (without a window, sound or server), all laid out
 * on one sheet with what happens and what is said; or one scene of it, second by second, for what goes on in a beat.
 */
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium, type Browser } from "@playwright/test";
import sharp from "sharp";
import type { Event, Timetable } from "../../src/play";
import { pageOf } from "../play/build";
import { namesIn, told } from "../play/japanese";
import type {} from "../play/page";
import { turn } from "../workshop";
import type { Judged } from "./works";

/** Each picture, and how many of them go side by side. */
const [WIDE, HIGH, ACROSS] = [640, 360, 3];
/** Drawn so many times as large, in Full HD as whoever watches has it: drawn small, lines and teeth come and go by dots. */
const FINER = 3;
/** And less so where there are many, to see where all are. */
const COARSER = 1.5;
const GAP = 12;
const root = join(import.meta.dir, "../..");

/** What of a beat is most to be seen comes first. */
const FIRST: readonly Event["do"][] = [
	"cast",
	"pickUp",
	"open",
	"comeOpen",
	"give",
	"use",
	"putDown",
	"startle",
	"gesture",
	"together",
	"sit",
	"stand",
	"say",
	"walk",
	"drift",
	"narrate",
	"feel",
	"look",
	"wait",
	"shot",
];

/** Of some scenes alone: a picture each so many seconds. */
export type Closely = { scenes: readonly string[]; every: number };
type Table = Pick<Timetable, "scene" | "from" | "to" | "events">;
type Drawn = { title: string; events: Event[]; second: number };

/** The middle of what each beat has most to show. */
function beatsOf({ work }: Judged["judged"], tables: readonly Table[]) {
	const times = new Map(
		tables.flatMap(({ to: end, events }) =>
			events.map((it) => [it.id, { ...it, end }]),
		),
	);
	return work.scenes.flatMap(({ title, beats }) =>
		beats.map(({ events }): Drawn => {
			const [main] = events.toSorted(
				(a, b) => FIRST.indexOf(a.do) - FIRST.indexOf(b.do),
			);
			const { from, to, end } = times.get(main!.id)!;
			// (At its very end a scene has given way to the next.)
			return {
				title,
				events,
				second: Math.min((from + to) / 2, end - 0.001),
			};
		}),
	);
}
/** The seconds of one scene, each with what goes on then. */
function secondsOf(
	{ work }: Judged["judged"],
	tables: readonly Table[],
	scene: string,
	every: number,
) {
	const table = tables.find((it) => it.scene === scene);
	if (!table)
		throw new Error(
			`no such scene: ${scene}; there are ${tables.map((it) => it.scene).join(", ")}`,
		);
	const { from, to, events } = table;
	const all = work.scenes
		.find(({ id }) => id === scene)!
		.beats.flatMap((it) => it.events);
	return Array.from({ length: Math.ceil((to - from) / every) }, (_, i) => {
		const second = Math.min(from + i * every + 0.05, to - 0.001);
		const now = events.filter((it) => it.from <= second && it.to > second);
		return {
			title: `${(second - from).toFixed(1)}秒　${now.at(-1)?.beat ?? ""}`,
			events: all.filter(({ id }) => now.some((it) => it.id === id)),
			second,
		};
	});
}

/** Opens the page of a work and draws what is to be seen of it: all of it, or each of the scenes. */
async function drawn(
	browser: Browser,
	{ key, judged }: Judged,
	out: string,
	closely?: Closely,
) {
	// (Two may look at the same work at once.)
	const path = join(out, `${key}-${process.pid}.html`);
	await Bun.write(path, await pageOf(judged.work, root));
	const tab = await browser.newPage({
		viewport: { width: 1280, height: 720 },
	});
	tab.on("pageerror", (error) => console.error(`${key}: ${error.message}`));
	await tab.goto(pathToFileURL(path).href);
	await tab.waitForFunction(() => window.play?.shown(), undefined, {
		timeout: 90_000,
	});
	const tables = await tab.evaluate(() =>
		window
			.play!.show.tables()
			.map(({ scene, from, to, events }) => ({ scene, from, to, events })),
	);
	const sheets = closely
		? closely.scenes.map((it) => secondsOf(judged, tables, it, closely.every))
		: [beatsOf(judged, tables)];
	const pictures = await tab.evaluate(
		({ seconds, wide, high, finer }) => {
			const { show, renderer } = window.play!;
			show.clock.stop(performance.now() / 1000);
			show.resize(wide, high, finer);
			return seconds.map((second) => {
				if (!show.draw(second))
					throw new Error(`nothing is drawn at ${second}`);
				// (Right after it is drawn: what is on the screen is not kept.)
				return renderer.domElement.toDataURL("image/webp", 0.92);
			});
		},
		{
			seconds: sheets.flat().map((it) => it.second),
			wide: WIDE,
			high: HIGH,
			finer: closely ? COARSER : FINER,
		},
	);
	await tab.close();
	await Bun.file(path).delete();
	const left = pictures.values();
	return sheets.map((beats) =>
		beats.map((beat) => ({ ...beat, picture: left.next().value! })),
	);
}

/** The sheet of a work, as a page to be photographed. */
function laidOut(
	{ judged: { work } }: Judged,
	beats: Awaited<ReturnType<typeof drawn>>[number],
) {
	const named = namesIn(work);
	const lines = (events: Event[], spoken: boolean) =>
		events
			.filter((it) => (it.do === "say" || it.do === "narrate") === spoken)
			.map((it) => Bun.escapeHTML(told(it, named)))
			.join("<br>");
	const tiles = beats.map(
		({ title, events, picture }, i) =>
			`<figure><img src="${picture}"><figcaption><b>${i + 1}. ${Bun.escapeHTML(title)}</b>
<div>${lines(events, false)}</div><div class="said">${lines(events, true)}</div></figcaption></figure>`,
	);
	return `<!doctype html><meta charset="utf-8"><style>
body{margin:0;padding:${GAP}px;width:${ACROSS * WIDE + (ACROSS - 1) * GAP}px;background:#fff;color:#222;font:17px/1.5 system-ui}
h1{margin:0 0 ${GAP}px;font-size:28px}
main{display:grid;grid-template-columns:repeat(${ACROSS},${WIDE}px);gap:${GAP}px}
figure{margin:0;overflow-wrap:anywhere}
img{display:block;width:${WIDE}px;height:${HIGH}px}
.said{color:#1d4f7a}
</style><h1>${Bun.escapeHTML(work.title)}</h1><main>${tiles.join("")}</main>`;
}

/** Puts `<key>.webp` of each work into `out`, or `<name>-<scene>.webp` of one scene, and says where each is. */
export async function pictures(
	works: readonly Judged[],
	out: string,
	closely?: Closely,
) {
	const leave = await turn("browser", 2);
	const browser = await chromium.launch({
		args: ["--mute-audio", "--use-angle=metal"],
	});
	try {
		const sheet = await browser.newPage({
			viewport: {
				width: ACROSS * WIDE + (ACROSS + 1) * GAP,
				height: HIGH,
			},
		});
		for (const work of works)
			for (const [i, beats] of (
				await drawn(browser, work, out, closely)
			).entries()) {
				await sheet.setContent(laidOut(work, beats));
				const name = closely ? `${work.name}-${closely.scenes[i]}` : work.key;
				const path = join(out, `${name}.webp`);
				await sharp(await sheet.screenshot({ fullPage: true }))
					.webp({ quality: 82 })
					.toFile(path);
				console.log(path);
			}
	} finally {
		await browser.close();
		leave();
	}
}
