/**
 * Shows the squares, quays and parks that are made from values (../src/stages/grounds, docs/grounds.md).
 *   bun scripts/ground.ts                                     what there is, and what may be asked of it
 *   bun scripts/ground.ts page                                one HTML to try them out by hand: it opens without a server
 *   bun scripts/ground.ts <name>...                           a sheet of each: at four times of day, in rain and in snow
 *   bun scripts/ground.ts <name> --<value>=<number or word>...  [--time=] [--weather=] [--shot=]     one picture of the one that is asked for
 *   bun scripts/ground.ts <name> ... --plan                   and where all that is on it stands, as JSON
 * All go to verification-reports/grounds (not kept by git).
 */
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { planned } from "../src/algorithms/grounds";
import { misfits } from "../src/algorithms/values";
import type { Time, Weather } from "../src/play";
import {
	grounds,
	type PresetName,
	presets,
	sceneryOf,
} from "../src/stages/grounds/presets";
import { groundPage } from "./grounds/build";
import type {} from "./grounds/page";
import { turn } from "./workshop";

const out = join(import.meta.dir, "../verification-reports/grounds");
const args = process.argv.slice(2);
const names = args.filter((arg) => !arg.startsWith("--"));
if (!names.length) {
	for (const [name, { means }] of Object.entries(grounds))
		console.log(`${name}: ${means}`);
	for (const [name, own] of Object.entries(grounds["stone-town"].values!))
		console.log(
			`--${name}=${own.usual} (${"of" in own ? own.of.join(", ") : `${own.least} to ${own.most}`}): ${own.means}`,
		);
	process.exit();
}
mkdirSync(out, { recursive: true });
if (names[0] === "page") {
	const file = join(out, "grounds.html");
	await Bun.write(file, await groundPage());
	console.log(file);
	process.exit();
}
const {
	time,
	weather,
	shot,
	plan: told,
	...asked
} = Object.fromEntries(
	args
		.filter((arg) => arg.startsWith("--"))
		.map((arg) => {
			const [name, text = ""] = arg.slice(2).split("=");
			const number = text.trim() ? Number(text) : Number.NaN;
			return [name!, Number.isNaN(number) ? text : number];
		}),
) as Record<string, number | string>;
for (const name of names) {
	const values = Object.hasOwn(grounds, name) && grounds[name as PresetName];
	if (!values)
		throw new Error(
			`no such square: ${name}; there are ${Object.keys(grounds).join(", ")}`,
		);
	const [wrong] = misfits(values.values!, asked);
	if (wrong)
		throw new Error(
			`${name} has no ${wrong.name} ${wrong.given}: ${wrong.of?.join(", ") ?? wrong.range?.join(" to ") ?? "there is no such value"}`,
		);
}

type Picture = readonly [Time, Weather, string];
const one = [time, weather, shot, ...Object.keys(asked)].some(
	(it) => it !== undefined,
);
const pictures: readonly Picture[] = one
	? [
			[
				(time ?? "day") as Time,
				(weather ?? "clear") as Weather,
				String(shot ?? "wide"),
			],
		]
	: [
			["morning", "clear", "wide"],
			["day", "clear", "wide"],
			["evening", "clear", "wide"],
			["night", "clear", "wide"],
			["day", "rain", "wide"],
			["day", "snow", "wide"],
			["day", "clear", "medium"],
			["day", "clear", "above"],
		];
const [wide, high] = one ? [1280, 720] : [960, 540];

const html = await groundPage();
const leave = await turn("browser", 2);
const browser = await chromium.launch({
	args: [
		"--mute-audio",
		"--use-gl=angle",
		process.platform === "darwin"
			? "--use-angle=metal"
			: "--use-angle=swiftshader",
	],
});
let failed = false;
const tell = (text: string) => {
	failed = true;
	console.error(text.slice(0, 2000));
};
try {
	const page = await browser.newPage();
	page.on("pageerror", ({ message }) => tell(message));
	page.on("console", (said) => {
		if (said.type() === "error") tell(said.text());
	});
	await page.route("http://127.0.0.1/**", (route) =>
		route.fulfill({ contentType: "text/html; charset=utf-8", body: html }),
	);
	await page.goto("http://127.0.0.1/?still");
	await page.waitForFunction(() => window.groundBench);
	for (const name of names as PresetName[]) {
		const shown = await page.evaluate(
			async ([name, asked, pictures, wide, high]) => {
				const bench = window.groundBench!;
				await bench.size(wide, high);
				const began = performance.now();
				await bench.open(name, asked);
				const ready = performance.now() - began;
				const urls: string[] = [];
				for (const it of pictures) urls.push(await bench.picture(...it));
				return { ready, urls };
			},
			[name, asked, pictures, wide, high] as const,
		);
		const file = join(
			out,
			`${[name, ...Object.values({ ...asked, time, weather, shot })].filter((it) => it !== undefined).join("-")}.webp`,
		);
		await sharp({
			create: {
				width: wide * Math.min(2, pictures.length),
				height: high * Math.ceil(pictures.length / 2),
				channels: 3,
				background: "#14181d",
			},
		})
			.composite(
				shown.urls.map((url, i) => ({
					input: Buffer.from(url.split(",")[1]!, "base64"),
					left: (i % 2) * wide,
					top: Math.floor(i / 2) * high,
				})),
			)
			.webp({ quality: 85 })
			.toFile(file);
		console.log(`${file} (ready in ${shown.ready.toFixed(0)} ms)`);
		const { layout, look } = presets[name];
		const plan = planned(layout, sceneryOf(name, asked), look);
		for (const { what, asked, there } of plan.told)
			console.log(`  of ${what} ${there} of ${asked} are there`);
		if (told !== undefined)
			await Bun.write(
				file.replace(/webp$/, "json"),
				JSON.stringify(plan, null, "\t"),
			);
	}
} finally {
	await browser.close();
	leave();
}
if (failed) process.exit(1);
