/**
 * Shows floors (../src/things/floor.ts) as they are drawn on a stage, with their pile, their pattern and their water: what
 * a GLB cannot hold.
 *   bun scripts/floor.ts                                 all kinds on one sheet
 *   bun scripts/floor.ts <kind>...                       each larger, from afar and from near by
 *   ... --<value>=<number or word>... [--seed=<whole number>]     the same, as asked for (bun scripts/thing.ts says what may be)
 *   bun scripts/floor.ts values                          each value at its ends, or with each of its words, on a kind that shows it
 *   bun scripts/floor.ts page                            one HTML to try them on by hand: it opens without a server
 *   bun scripts/floor.ts time [<kind>...]                milliseconds of the graphics card for a picture in Full HD
 * All go to verification-reports/floors (not kept by git).
 */
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { floorKinds } from "../src/things/kit/floors";
import type {} from "./floors/page";
import { floor } from "../src/things/floor";
import type { FloorValues, From } from "./floors/bench";
import { turn } from "./workshop";

const out = join(import.meta.dir, "../verification-reports/floors");
const args = process.argv.slice(2);
const names = args.filter((arg) => !arg.startsWith("--"));
const kinds = Object.keys(floorKinds);
const [first] = names;
const wanted = names.filter(
	(name) => !["time", "page", "values"].includes(name),
);
for (const name of wanted)
	if (!kinds.includes(name))
		throw new Error(`no such floor: ${name}; there are ${kinds.join(", ")}`);
const { seed = 1, ...asked } = Object.fromEntries(
	args
		.filter((arg) => arg.startsWith("--"))
		.map((arg) => {
			const [name, text = ""] = arg.slice(2).split("=");
			const number = text.trim() ? Number(text) : Number.NaN;
			return [name!, Number.isNaN(number) ? text : number];
		}),
) as Record<string, number | string>;

mkdirSync(out, { recursive: true });
const built = await Bun.build({
	entrypoints: [join(import.meta.dir, "floors/page.ts")],
	target: "browser",
	minify: true,
});
const code = await built.outputs[0]!.text();
const page_ = await Bun.file(join(import.meta.dir, "floors/page.html")).text();
const html = page_.replace("/*code*/", () =>
	code.replaceAll("</script", "<\\/script"),
);
if (first === "page") {
	await Bun.write(join(out, "floors.html"), html);
	console.log(join(out, "floors.html"));
	process.exit();
}

/** What shows each value best, and what else is asked for so that it does. */
const shownOn: Partial<Record<string, FloorValues>> = {
	form: { kind: "shag" },
	ends: { kind: "rush-mat" },
	lies: { kind: "red-carpet", long: 3 },
	much: { kind: "yoga-mat", lies: "end" },
	uneven: { kind: "asphalt", puddles: 0.4 },
	laid: { kind: "tiles" },
	unit: { kind: "planks" },
	joint: { kind: "flagstones" },
	turn: { kind: "tiles" },
	pile: { kind: "shag" },
	loops: { kind: "shag" },
	shine: { kind: "marble" },
	tone: { kind: "red-carpet", long: 1.6 },
	second: { kind: "hexagons" },
	third: { kind: "flagstones" },
	wet: { kind: "concrete" },
	puddles: { kind: "mixed-stone" },
	snow: { kind: "cobbles", trodden: 0.3 },
	trodden: { kind: "sand" },
	wear: { kind: "planks" },
};
/** Near by, over the front edge: as one sees it who kneels there. */
const near = ([wide, high, long]: readonly number[]): From => ({
	eye: [wide! * 0.16, high! + 0.34, long! / 2 + 0.42],
	to: [wide! * 0.06, high! * 0.5, long! / 2 - 0.16],
});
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
try {
	const page = await browser.newPage();
	page.on("pageerror", ({ message }) => {
		failed = true;
		console.error(message);
	});
	page.on("console", (message) => {
		if (message.type() !== "error" && !/THREE/.test(message.text())) return;
		failed = true;
		console.error(message.text().slice(0, 1500));
	});
	await page.route("http://127.0.0.1/**", (route) =>
		route.fulfill({ contentType: "text/html; charset=utf-8", body: html }),
	);
	await page.goto("http://127.0.0.1/?still");
	await page.waitForFunction(() => window.floors);
	const make = (kind: string, more: FloorValues = {}) =>
		page.evaluate(([own, seed]) => window.floors!.make(own, seed), [
			{ kind, ...asked, ...more },
			Number(seed),
		] as const);
	/** Drawn twice as large, and made small. */
	async function picture(wide: number, high: number, from?: From) {
		const url = await page.evaluate(
			([wide, high, from]) => {
				const { renderer, size, draw } = window.floors!;
				size(wide * 2, high * 2);
				draw(from);
				return renderer.domElement.toDataURL("image/webp", 0.95);
			},
			[wide, high, from] as const,
		);
		return sharp(Buffer.from(url.split(",")[1]!, "base64"))
			.resize(wide, high)
			.toBuffer();
	}
	async function sheet(
		name: string,
		cells: readonly Buffer[],
		across: number,
		[wide, high]: readonly [number, number],
	) {
		const file = join(out, `${name}.webp`);
		await sharp({
			create: {
				width: wide * across,
				height: high * Math.ceil(cells.length / across),
				channels: 3,
				background: "#8b9096",
			},
		})
			.composite(
				cells.map((input, i) => ({
					input,
					left: (i % across) * wide,
					top: Math.floor(i / across) * high,
				})),
			)
			.webp({ quality: 88 })
			.toFile(file);
		console.log(file);
	}
	if (first === "time") {
		for (const kind of wanted.length ? wanted : kinds) {
			const size = await make(kind);
			const [far, close] = await page.evaluate((from) => {
				const { size, time } = window.floors!;
				size(1920, 1080);
				return [time(undefined, 24), time(from, 24)];
			}, near(size));
			console.log(
				`${kind.padEnd(16)} ${far!.toFixed(1)} ms, near by ${close!.toFixed(1)} ms`,
			);
		}
	} else if (wanted.length) {
		const more = args
			.filter((arg) => arg.startsWith("--"))
			.map((it) => it.slice(2));
		for (const kind of wanted) {
			const size = await make(kind);
			const cell = [960, 640] as const;
			await sheet(
				[kind, ...more].join("-"),
				[await picture(...cell), await picture(...cell, near(size))],
				2,
				cell,
			);
		}
	} else {
		const cell = [400, 300] as const;
		/** One of them, with what it is written over it. */
		const told = async (label: string) =>
			sharp(await picture(...cell))
				.composite([
					{
						input: Buffer.from(
							`<svg width="${cell[0]}" height="24"><rect width="100%" height="24" fill="#1a1e23" fill-opacity="0.6"/><text x="8" y="17" font-family="sans-serif" font-size="14" fill="#fff">${label}</text></svg>`,
						),
						left: 0,
						top: 0,
					},
				])
				.toBuffer();
		const cells: Buffer[] = [];
		if (first === "values")
			for (const [name, own] of Object.entries(floor.values)) {
				const on = shownOn[name];
				if (name === "tone") continue;
				if (!on && name !== "pattern") continue;
				const ends: readonly (number | string)[] =
					"of" in own
						? own.of.filter((one) => one !== "natural").slice(0, 12)
						: [own.least, (own.least + own.most) / 2, own.most];
				for (const end of ends) {
					await make("persian", { ...on, [name]: end });
					cells.push(await told(`${on?.kind ?? "persian"}: ${name} ${end}`));
				}
			}
		else
			for (const kind of kinds) {
				await make(kind);
				cells.push(await told(kind));
			}
		await sheet(
			first === "values" ? "values" : "all",
			cells,
			first === "values" ? 8 : 6,
			cell,
		);
	}
} finally {
	await browser.close();
	leave();
}
if (failed) process.exit(1);
