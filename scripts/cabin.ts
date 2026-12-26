/**
 * Shows the insides of vehicles that are made from values (../src/rooms/cabins): of an aeroplane, a train and a wagon.
 *   bun scripts/cabin.ts                                        what may be asked of each, and what is usual in each style
 *   bun scripts/cabin.ts page [<vehicle>] [--<value>=...]       one HTML to try them out by hand
 *   bun scripts/cabin.ts <vehicle>                              a sheet of each of its styles: from the aisle, of a seat, in the evening and from above
 *   bun scripts/cabin.ts <vehicle> <style> [--<value>=<number or word>]... [--seed=<whole number>] [--hour=<time>] [--weather=<weather>] [--view=<aisle, seat, window, whole or above>]
 *                                                               the sheet of that one, or with any of these one picture
 *   bun scripts/cabin.ts <plan.json>                            the sheet of a plan that was saved, or written by hand
 *   ... --glb                                                   and a GLB of it, that any program reads
 * All go to verification-reports/cabins (not kept by git).
 */
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { basename, join } from "node:path";
import sharp from "sharp";
import { apartFromRoom, chosenOutside } from "../src/algorithms/outside";
import { choiceOf } from "../src/algorithms/values";
import { type Hour, type Time, type Weather, weathers } from "../src/play";
import {
	buildCabin,
	type CabinPlan,
	cabinAsked,
	cabinStyles,
	cabinValues,
	planCabin,
	type Vehicle,
	vehicles,
	viewNames,
} from "../src/rooms/cabins";
import type { CabinLook, ViewName } from "./cabins/bench";
import { cabinPage } from "./cabins/build";
import type {} from "./cabins/page";
import { roomFile } from "./rooms/file";
import { turn } from "./workshop";

const out = join(import.meta.dir, "../verification-reports/cabins");
const args = process.argv.slice(2);
const names = args.filter((arg) => !arg.startsWith("--"));
if (!names.length) {
	for (const vehicle of vehicles) {
		console.log(`\n${vehicle}`);
		for (const [name, own] of Object.entries(cabinValues[vehicle]))
			console.log(`  --${name}=${own.usual} (${choiceOf(own)}): ${own.means}`);
		for (const [name, own] of Object.entries(cabinStyles[vehicle]))
			console.log(`  ${name}: ${JSON.stringify(own)}`);
	}
	process.exit();
}
mkdirSync(out, { recursive: true });

const {
	seed: said,
	hour: at,
	weather,
	view: from,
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
const { room: values, outside } = apartFromRoom(asked);
const oneOf = (name: string, given: unknown, of: readonly string[]) => {
	if (given !== undefined && !of.includes(String(given)))
		throw new RangeError(`${name} is one of ${of.join(", ")}`);
};
oneOf("weather", weather, weathers);
oneOf("hour", at, ["morning", "day", "evening", "night"]);
oneOf("view", from, viewNames);
const hour: Hour = {
	time: (at as Time) ?? "day",
	weather: (weather as Weather) ?? "clear",
};
const isVehicle = (name: string | undefined): name is Vehicle =>
	vehicles.includes(name as Vehicle);
if (names[0] === "page") {
	const [, vehicle = "plane"] = names;
	if (!isVehicle(vehicle)) throw new Error(`there are ${vehicles.join(", ")}`);
	cabinAsked(vehicle, values);
	const file = join(out, "cabins.html");
	await Bun.write(
		file,
		await cabinPage({
			vehicle,
			values: values as Record<string, number | string>,
			outside: outside as Record<string, number | string>,
			seed,
			hour,
		}),
	);
	console.log(file);
	process.exit();
}

type Picture = { hour: Hour; look: CabinLook };
const seen = (view: ViewName, time: Time = hour.time): Picture => ({
	hour: { time, weather: hour.weather },
	look: { view, round: 0, up: 0, far: 1 },
});
const sheet = [
	seen("aisle"),
	seen("seat"),
	seen("whole", "evening"),
	seen("above"),
];
const wanted: { name: string; plan: CabinPlan }[] = [];
if (names[0]!.endsWith(".json"))
	for (const name of names)
		wanted.push({
			name: basename(name, ".json"),
			plan: (await Bun.file(name).json()) as CabinPlan,
		});
else {
	const [vehicle, ...styles] = names;
	if (!isVehicle(vehicle))
		throw new Error(
			`no such vehicle: ${vehicle}; there are ${vehicles.join(", ")}`,
		);
	for (const style of styles.length
		? styles
		: Object.keys(cabinStyles[vehicle]))
		wanted.push({
			name: [vehicle, style, ...Object.entries(asked).flat()].join("-"),
			plan: planCabin(vehicle, { style, ...values }, seed),
		});
}

const html = await cabinPage();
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
	await page.waitForFunction(() => window.cabinBench);
	const one = from !== undefined || at !== undefined || weather !== undefined;
	const pictures = one ? [seen((from as ViewName) ?? "aisle")] : sheet;
	const [wide, high] = one ? [1280, 720] : [960, 540];
	for (const { name, plan } of wanted) {
		if (glb !== undefined) {
			const file = join(out, `${name}.glb`);
			await Bun.write(file, await roomFile(name, buildCabin(plan)));
			console.log(file);
		}
		const shown = await page.evaluate(
			async ([plan, seed, view, pictures, [wide, high]]) => {
				const bench = window.cabinBench!;
				bench.size(wide, high);
				const began = performance.now();
				await bench.open(plan, seed, view);
				const ready = performance.now() - began;
				return {
					ready,
					seats: bench.seats(),
					urls: pictures.map(({ hour, look }) => bench.picture(hour, look)),
				};
			},
			[
				plan,
				seed,
				chosenOutside(outside),
				pictures,
				[wide, high] as [number, number],
			] as const,
		);
		const file = join(
			out,
			`${[name, ...(one ? [from, at, weather].filter(Boolean) : [])].join("-")}.webp`,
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
		console.log(
			`${file} (${shown.seats} seats, ready in ${shown.ready.toFixed(0)} ms)`,
		);
		for (const it of plan.told) console.log(`  ${it}`);
	}
} finally {
	await browser.close();
	leave();
}
if (failed) process.exit(1);
