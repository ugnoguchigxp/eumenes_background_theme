/**
 * Pictures of single moments of a work, large enough to see faces and hands, twelve on a sheet.
 *   bun scripts/play/stills.ts <work> [--quiet] [<when>]...
 * <when> is a second (92.5), or an event in the words that a score has for it, and how long after it begins
 * ("open ring+1.5", "「機械！+0.5"); without any, the middle of each beat. The page is the one with sounds that
 * ../sound.ts has made, whose seconds are those of its voices; with --quiet it is made of the script as it is now. All
 * goes to stills-<n>.webp beside that page (not kept by git).
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { check, type Work } from "../../src/play";
import { eventOf } from "../sound/score";
import { scoreOf } from "../sound/score-of";
import { turn } from "../workshop";
import { pageOf } from "./build";
import type {} from "./page";
import { registered } from "./registered";

const [WIDE, HIGH, ACROSS, DOWN, GAP] = [640, 360, 3, 4, 8];
/** Drawn so many times as large as it is shown: lines come and go by dots else. */
const FINER = 2;

const root = join(import.meta.dir, "../..");
const { values: flags, positionals } = parseArgs({
	allowPositionals: true,
	options: { quiet: { type: "boolean" } },
});
const [asked = "", ...whens] = positionals;
const { work: file, out: folder } = await scoreOf(asked);
const work: Work = await Bun.file(join(root, file)).json();
const out = join(root, folder);
const { faults } = check(work, registered);
for (const { of, why } of faults) console.error(`${of}: ${why}`);
if (faults.length) throw new Error("it cannot be played as it is written");
mkdirSync(out, { recursive: true });

/** The events whose middle, or the second after the beginning of one, or of the work. */
type Moment = { label: string; events?: string[]; after: number };
const moments: Moment[] = whens.length
	? whens.map((label) => {
			if (Number.isFinite(Number(label)))
				return { label, after: Number(label) };
			const [, said = label, after = "0"] =
				/^(.*?)(?:\+([\d.]+))?$/.exec(label) ?? [];
			return { label, events: [eventOf(work, said)], after: Number(after) };
		})
	: work.scenes.flatMap(({ id, beats }) =>
			beats.map(({ events }, i) => ({
				label: `${id} ${i + 1}`,
				events: events.map((it) => it.id),
				after: Number.NaN,
			})),
		);

const page = join(out, flags.quiet ? "quiet.html" : "play.html");
if (flags.quiet) await Bun.write(page, await pageOf(work, root));
const leave = await turn("browser", 2);
const browser = await chromium.launch({
	args: ["--mute-audio", "--use-angle=metal"],
});
try {
	const tab = await browser.newPage();
	tab.on("pageerror", ({ message }) => console.error(message));
	await tab.goto(pathToFileURL(page).href);
	await tab.waitForFunction(() => window.play?.shown(), undefined, {
		timeout: 90_000,
	});
	const shown: unknown = await tab.evaluate(() =>
		JSON.parse(document.getElementById("work")!.textContent),
	);
	if (!Bun.deepEquals(shown, work))
		throw new Error(
			"the page is older than its script: run scripts/sound.ts, or draw it with --quiet",
		);
	const drawn = await tab.evaluate(
		({ moments, wide, high, finer }) => {
			const { show, renderer } = window.play!;
			show.clock.stop(performance.now() / 1000);
			show.resize(wide, high, finer);
			const all = new Map(
				show
					.tables()
					.flatMap(({ events }) => events)
					.map((it) => [it.id, it]),
			);
			const canvas = document.createElement("canvas");
			[canvas.width, canvas.height] = [wide, high];
			const flat = canvas.getContext("2d")!;
			flat.font = "15px system-ui";
			return moments.map(({ label, events = [], after }) => {
				const own = events.map((id) => all.get(id)!);
				const begins = own.length ? Math.min(...own.map((it) => it.from)) : 0;
				const ends = Math.max(...own.map((it) => it.to));
				const second = Number.isNaN(after)
					? (begins + ends) / 2
					: begins + after;
				if (!show.draw(second)) throw new Error(`nothing is drawn at ${label}`);
				// (Right after it is drawn: what is on the screen is not kept.)
				flat.drawImage(renderer.domElement, 0, 0, wide, high);
				const said = `${label}　${second.toFixed(1)} s`;
				flat.fillStyle = "#0009";
				flat.fillRect(0, 0, flat.measureText(said).width + 14, 24);
				flat.fillStyle = "#fff";
				flat.fillText(said, 7, 17);
				return canvas.toDataURL("image/webp", 0.92);
			});
		},
		{ moments, wide: WIDE, high: HIGH, finer: FINER },
	);
	const each = ACROSS * DOWN;
	for (let first = 0; first < drawn.length; first += each) {
		const some = drawn.slice(first, first + each);
		const to = join(out, `stills-${first / each + 1}.webp`);
		await sharp({
			create: {
				width: Math.min(some.length, ACROSS) * (WIDE + GAP) - GAP,
				height: Math.ceil(some.length / ACROSS) * (HIGH + GAP) - GAP,
				channels: 3,
				background: "#fff",
			},
		})
			.composite(
				some.map((it, i) => ({
					input: Buffer.from(it.split(",")[1]!, "base64"),
					left: (i % ACROSS) * (WIDE + GAP),
					top: Math.floor(i / ACROSS) * (HIGH + GAP),
				})),
			)
			.webp({ quality: 85 })
			.toFile(to);
		console.log(to);
	}
} finally {
	await browser.close();
	leave();
	if (flags.quiet) await Bun.file(page).delete();
}
