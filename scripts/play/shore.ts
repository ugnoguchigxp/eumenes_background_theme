/**
 * Pictures of the river bank with somebody in it, drawn without a window or a server, to look at.
 *   bun scripts/play/shore.ts                       every shot at every time of the day
 *   bun scripts/play/shore.ts evening-medium …      only those
 *   bun scripts/play/shore.ts steps                 evening and day with ever more of the light on whoever is there
 *   bun scripts/play/shore.ts check                 whether a second is always the same picture, and how long one takes
 *   bun scripts/play/shore.ts place day 0,60,30 0,0,-9 50     from anywhere: the eye, what it looks at,
 *                                                    its angle, and where she stands if not at the washing place
 * They go to verification-reports/play (not kept by git).
 */
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { turn } from "../workshop";
import type { Asked } from "./shore-page";
import { treeWorker } from "./worker";

const out = join(import.meta.dir, "../../verification-reports/play");
const shots = ["wide", "medium", "above"];
const times = ["morning", "day", "evening", "night"] as const;

async function page() {
	const built = await Bun.build({
		entrypoints: [join(import.meta.dir, "shore-page.ts")],
		target: "browser",
		minify: true,
	});
	const code = (await built.outputs[0]!.text()).replaceAll(
		"</script",
		"<\\/script",
	);
	const people = Buffer.from(
		await Bun.file(join(import.meta.dir, "../people/people.bin")).bytes(),
	).toString("base64");
	const path = join(out, "shore.html");
	await Bun.write(
		path,
		`<!doctype html><meta charset="utf-8"><title>River bank</title><style>body{margin:0}</style>
<script type="text/plain" id="people">${people}</script>
<script>${await treeWorker(join(import.meta.dir, "../.."))}</script>
<script type="module">${code}</script>`,
	);
	return path;
}

const asked = process.argv.slice(2);
const wanted: [name: string, asked: Asked][] = [];
if (asked[0] === "steps")
	for (const time of ["day", "evening"] as const)
		for (const [k, steps] of [
			{ cast: false, shaded: false, lines: false },
			{ cast: true, shaded: false, lines: false },
			{ cast: true, shaded: true, lines: false },
			{ cast: true, shaded: true, lines: true },
		].entries())
			// (On the bank's path, where trees throw their shadows, and by the water.)
			for (const [where, at] of [
				["medium", undefined],
				["shade", [5.4, -13.4] as const],
			] as const)
				wanted.push([
					`shore-${time}-${where}-step${k + 1}`,
					{
						time,
						shot: "medium",
						steps,
						at,
						from:
							where === "shade"
								? { eye: [4.5, 3.1, -7.6], to: [5.35, 2.5, -13.4], fov: 26 }
								: undefined,
					},
				]);
else if (asked[0] === "place") {
	const [, time, eye, to, fov, at] = asked;
	const three = (text: string) =>
		text.split(",").map(Number) as [number, number, number];
	const from = { eye: three(eye!), to: three(to!), fov: Number(fov) };
	wanted.push([
		"shore-place",
		{
			time: time as Asked["time"],
			shot: "",
			from,
			at: at ? (at.split(",").map(Number) as [number, number]) : undefined,
		},
	]);
} else if (asked[0] !== "check")
	for (const time of times)
		for (const shot of shots)
			if (!asked.length || asked.includes(`${time}-${shot}`))
				wanted.push([`shore-${time}-${shot}`, { time, shot }]);

const path = await page();
const leave = await turn("browser", 2);
const browser = await chromium.launch({
	args: ["--mute-audio", "--use-angle=metal"],
});
try {
	const tab = await browser.newPage({
		viewport: { width: 1920, height: 1080 },
	});
	const said = new Set<string>();
	const tell = (text: string) => {
		if (!said.has(text)) console.error(text.slice(0, 1500));
		said.add(text);
	};
	tab.on("pageerror", (error) => tell(error.message));
	tab.on("console", (line) => {
		if (["error", "warning"].includes(line.type())) tell(line.text());
	});
	await tab.goto(`file://${path}`);
	await tab.waitForFunction(() => "shore" in window, undefined, {
		timeout: 60_000,
	});
	for (const [name, what] of wanted) {
		const url = await tab.evaluate(
			(it) => window.shore!.picture(it),
			what as Asked,
		);
		await Bun.write(
			join(out, `${name}.webp`),
			Buffer.from(url.split(",")[1]!, "base64"),
		);
		console.log(join(out, `${name}.webp`));
	}
	if (asked[0] === "check")
		for (const shot of shots) {
			const what = { time: "evening", shot } as const;
			console.log(
				shot,
				await tab.evaluate((it) => window.shore!.again(it), what),
				await tab.evaluate((it) => window.shore!.takes(it), what),
				await tab.evaluate(() => window.shore!.error()),
			);
		}
} finally {
	await browser.close();
	leave();
}
