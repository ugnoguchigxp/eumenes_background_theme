/**
 * Shows the rooms that are made from values (../src/rooms).
 *   bun scripts/room.ts                                       what may be asked of a room, and what is usual in each style
 *   bun scripts/room.ts page [--<value>=...]                   one HTML to try them out by hand, starting with the requested values
 *   bun scripts/room.ts <style>...                            a sheet of each style: by day, in the evening, at night and from above
 *   bun scripts/room.ts <style> --<value>=<number or word>... [--seed=<whole number>] [--hour=<time>] [--weather=<weather>] [--close]     one picture of the one that is asked for
 *   bun scripts/room.ts <plan.json>                           the same of a plan that was saved, or written by hand
 *   ... --glb                                                 and a GLB of it, that any program reads
 * All go to verification-reports/interior (not kept by git).
 */
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { basename, join } from "node:path";
import sharp from "sharp";
import { type Hour, type Time, type Weather, weathers } from "../src/play";
import {
	apartFromRoom,
	chosenOutside,
	outsideValues,
} from "../src/algorithms/outside";
import {
	buildRoom,
	type Planned,
	planRoom,
	roomAsked,
	type StyleName,
	styleNames,
	styles,
	roomValues,
} from "../src/rooms";
import type { Asked, Look } from "./rooms/bench";
import { roomPage } from "./rooms/build";
import { roomFile } from "./rooms/file";
import type {} from "./rooms/page";
import { turn } from "./workshop";

const out = join(import.meta.dir, "../verification-reports/interior");
const args = process.argv.slice(2);
const names = args.filter((arg) => !arg.startsWith("--"));
if (!names.length) {
	for (const [name, own] of Object.entries({ ...roomValues, ...outsideValues }))
		console.log(
			`--${name}=${own.usual} (${"of" in own ? own.of.join(", ") : `${own.least} to ${own.most}`}): ${own.means}`,
		);
	for (const [name, own] of Object.entries(styles))
		console.log(`${name}: ${JSON.stringify(own)}`);
	process.exit();
}
mkdirSync(out, { recursive: true });

const {
	seed: said,
	hour: at,
	weather,
	close,
	glb,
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
const seed = Number(said ?? 1);
const { room, outside } = apartFromRoom(asked);
const view = chosenOutside(outside);
if (weather !== undefined && !weathers.includes(weather as Weather))
	throw new RangeError(`weather is one of ${weathers.join(", ")}`);
if (
	at !== undefined &&
	!["morning", "day", "evening", "night"].includes(String(at))
)
	throw new RangeError("hour is one of morning, day, evening, night");

const hour: Hour = {
	time: (at as Time) ?? "day",
	weather: (weather as Weather) ?? "clear",
};
if (names[0] === "page") {
	roomAsked(room);
	const file = join(out, "rooms.html");
	await Bun.write(
		file,
		await roomPage({ values: asked, seed, hour, close: close !== undefined }),
	);
	console.log(file);
	process.exit();
}
const html = await roomPage();

type Picture = { hour: Hour; look?: Look };
const clear = (time: Time): Picture => ({ hour: { time, weather: "clear" } });
const sheet: readonly Picture[] = [
	clear("day"),
	clear("evening"),
	clear("night"),
	{ ...clear("day"), look: { round: 28, up: 52, far: 1.25 } },
];
const wanted = await Promise.all(
	names.map(async (name) => {
		if (name.endsWith(".json"))
			return {
				name: basename(name, ".json"),
				plan: (await Bun.file(name).json()) as Planned,
			};
		if (!styleNames.includes(name as StyleName))
			throw new Error(
				`no such style: ${name}; there are ${styleNames.join(", ")}`,
			);
		return {
			name: [name, ...Object.values(asked)].join("-"),
			plan: planRoom({ style: name, ...room } as Asked, seed),
		};
	}),
);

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
	await page.waitForFunction(() => window.roomBench);
	for (const { name, plan } of wanted) {
		if (glb !== undefined)
			await Bun.write(
				join(out, `${name}.glb`),
				await roomFile(name, buildRoom(plan)),
			);
		const one =
			Object.keys(asked).length > 0 ||
			at !== undefined ||
			weather !== undefined ||
			close !== undefined;
		const pictures: readonly Picture[] = one
			? [
					{
						hour,
						...(close !== undefined && {
							look: { window: true, round: 0, up: 0, far: 1 },
						}),
					},
				]
			: sheet;
		const [wide, high] = one ? [1280, 720] : [960, 540];
		const shown = await page.evaluate(
			async ([plan, seed, view, pictures, [wide, high]]) => {
				const bench = window.roomBench!;
				bench.size(wide, high);
				const began = performance.now();
				await bench.open(plan, seed, view);
				const ready = performance.now() - began;
				return {
					ready,
					urls: pictures.map(({ hour, look }) => bench.picture(hour, look)),
				};
			},
			[plan, seed, view, pictures, [wide, high] as [number, number]] as const,
		);
		const suffix = [
			view || weather !== undefined || close !== undefined ? at : undefined,
			weather,
			close !== undefined ? "close" : undefined,
		].filter(Boolean);
		const file = join(out, [name, ...suffix].join("-") + ".webp");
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
		for (const it of plan.told) console.log(`  ${it}`);
	}
} finally {
	await browser.close();
	leave();
}
if (failed) process.exit(1);
