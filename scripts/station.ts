/**
 * Shows the railway stations that are made from values (../src/algorithms/station, docs/stations.md).
 *   bun scripts/station.ts                                      what may be asked of one
 *   bun scripts/station.ts page                                 one HTML to try them out by hand: it opens without a server
 *   bun scripts/station.ts eight [--<value>=<...>]...           the eight kinds side by side, all seen from the same place
 *   bun scripts/station.ts one   [--<value>=<...>]...           one, as it is asked for
 *   bun scripts/station.ts views --from=<file.json>             several, four side by side: a list of what follows after the values' names
 * With --stage=<station-platform, station-hall or station-front> and --shot=<one of its shots> it is seen as a play has it.
 * They take [--time=] [--weather=] [--eye=x,y,z] [--to=x,y,z] [--fov=] [--as=<name of the file>]; --plan writes the plan too.
 * All go to verification-reports/stations (not kept by git).
 */
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import {
	eras,
	lands,
	planned,
	shaped,
	station,
} from "../src/algorithms/station";
import { choiceOf, misfits, type WordedValues } from "../src/algorithms/values";
import type { Time, Weather } from "../src/play";
import { stations, type StationStage } from "../src/stages/station/plan";
import { stationPage } from "./stations/build";
import type {} from "./stations/page";
import { turn } from "./workshop";

const out = join(import.meta.dir, "../verification-reports/stations");
const args = process.argv.slice(2);
const [what] = args.filter((arg) => !arg.startsWith("--"));
if (!what) {
	for (const [name, own] of Object.entries(station))
		console.log(`--${name}=${own.usual} (${choiceOf(own)}): ${own.means}`);
	process.exit();
}
mkdirSync(out, { recursive: true });
if (what === "page") {
	const file = join(out, "stations.html");
	await Bun.write(file, await stationPage());
	console.log(file);
	process.exit();
}
const said = Object.fromEntries(
	args
		.filter((arg) => arg.startsWith("--"))
		.map((arg) => {
			const [name, text = ""] = arg.slice(2).split("=");
			return [name!, text];
		}),
);
const {
	time: _time,
	weather: _weather,
	eye: _eye,
	to: _to,
	fov: _fov,
	as,
	plan: written,
	second: _second,
	stage: _stage,
	shot: _shot,
	from,
	...rest
} = said;
function understoodAs({
	stage,
	shot: _shot,
	...given
}: Readonly<Record<string, unknown>>) {
	const values: WordedValues = stage
		? stations[stage as StationStage].values!
		: station;
	const asked = Object.fromEntries(
		Object.entries(given).map(([name, text]) => {
			const own = values[name];
			return [name, own && !("least" in own) ? String(text) : Number(text)];
		}),
	);
	const [wrong] = misfits(values, asked);
	if (wrong)
		throw new Error(
			`no ${wrong.name} is ${wrong.given}: ${wrong.of?.join(", ") ?? wrong.range?.join(" to ") ?? (wrong.longest ? `no more than ${wrong.longest} signs` : "there is no such value")}`,
		);
	return asked;
}
const asked = understoodAs({ ...rest, ...(_stage && { stage: _stage }) });
type V = readonly [number, number, number];
const place = (text: string | undefined, usual: V) =>
	text ? (text.split(",").map(Number) as unknown as V) : usual;
type View = {
	/** One of the stages, or the station by itself. */
	stage: StationStage | "station";
	values: Readonly<Record<string, number | string>>;
	seen: { eye: V; to: V; fov: number };
	hour: { time: Time; weather: Weather };
	second: number;
};
const viewOf = (
	values: View["values"],
	own: Readonly<Record<string, string | undefined>>,
): View => ({
	values,
	stage: (own.stage ?? "station") as View["stage"],
	seen: own.stage
		? (stations[own.stage as StationStage].as!(values).shots[
				own.shot ?? "wide"
			]! as View["seen"])
		: {
				eye: place(own.eye, [-9.5, 2.35, 9.5]),
				to: place(own.to, [2.5, 2.75, -3.2]),
				fov: Number(own.fov ?? 40),
			},
	hour: {
		time: (own.time ?? "day") as Time,
		weather: (own.weather ?? "clear") as Weather,
	},
	second: Number(own.second ?? 1.2),
});
const all: View[] =
	what === "views"
		? ((await Bun.file(from!).json()) as Record<string, string>[]).map(
				({ eye, to, fov, time, weather, second, stage, shot, ...values }) =>
					viewOf(understoodAs({ ...asked, ...values, stage }), {
						...said,
						...Object.fromEntries(
							Object.entries({
								eye,
								to,
								fov,
								time,
								weather,
								second,
								stage,
								shot,
							}).filter(([, own]) => own !== undefined),
						),
					}),
			)
		: what === "eight"
			? lands.flatMap((land) =>
					eras.map((built) =>
						viewOf({ land, built, seen: built, ...asked }, said),
					),
				)
			: [viewOf(asked, said)];
const across = what === "one" ? 1 : what === "eight" ? 4 : 3;
const [wide, high] =
	what === "one" ? [1440, 810] : what === "eight" ? [800, 450] : [960, 540];

const html = await stationPage();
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
	/** Two pages take turns with all of them. */
	const taken = async (own: typeof all) => {
		const page = await browser.newPage();
		page.on("pageerror", ({ message }) => tell(message));
		page.on("console", (one) => {
			if (one.type() === "error") tell(one.text());
		});
		await page.route("http://127.0.0.1/**", (route) =>
			route.fulfill({ contentType: "text/html; charset=utf-8", body: html }),
		);
		await page.goto("http://127.0.0.1/?still");
		await page.waitForFunction(() => window.stationBench);
		return page.evaluate(
			async ([own, size]) => {
				const bench = window.stationBench!;
				bench.size(size[0], size[1]);
				const urls: string[] = [];
				for (const { stage, values, seen, hour, second } of own) {
					await bench.open(stage, values, [hour]);
					urls.push(bench.picture(seen, hour, second));
				}
				return urls;
			},
			[own, [wide, high]] as const,
		);
	};
	const half = Math.ceil(all.length / 2);
	const urls = (
		await Promise.all(
			[all.slice(0, half), all.slice(half)]
				.filter((own) => own.length)
				.map(taken),
		)
	).flat();
	const file = join(out, `${as || what}.webp`);
	await sharp({
		create: {
			width: wide * across,
			height: high * Math.ceil(urls.length / across),
			channels: 3,
			background: "#14181d",
		},
	})
		.composite(
			urls.map((url, i) => ({
				input: Buffer.from(url.split(",")[1]!, "base64"),
				left: (i % across) * wide,
				top: Math.floor(i / across) * high,
			})),
		)
		.webp({ quality: 85 })
		.toFile(file);
	console.log(file);
	for (const {
		values: { beyond: _beyond, ...values },
	} of all) {
		const plan = planned(values, 7);
		const { shape, panes } = shaped(plan);
		console.log(
			`${plan.asked.land} ${plan.asked.built} seen ${plan.asked.seen}: ${(shape.index.length + panes.index.length) / 3} triangles`,
		);
		for (const { what, why } of plan.told) console.log(`  ${what}: ${why}`);
		if (written !== undefined)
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
