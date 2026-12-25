/**
 * Shows the spells that may be cast (../src/spells).
 *   bun scripts/spell.ts                                      which there are, how long they take, and what may be asked of each
 *   bun scripts/spell.ts page                                 one HTML to try them on by hand: it opens without a server
 *   bun scripts/spell.ts <name>...                            a sheet of each: as it goes by night and by day, and at both ends of each value
 *   bun scripts/spell.ts <name> --<value>=<number or word>... [--seed=<whole number>]     the same of the one that is asked for
 * All go to verification-reports/spells (not kept by git).
 */
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { type SpellName, spellNames } from "../src/spells/plans";
import { spells } from "./play/spells";
import type {} from "./spells/page";
import type { Asked, BenchHour } from "./spells/bench";
import { spellPage } from "./spells/build";
import { turn } from "./workshop";

const out = join(import.meta.dir, "../verification-reports/spells");
const args = process.argv.slice(2);
const names = args.filter((arg) => !arg.startsWith("--"));
if (!names.length) {
	for (const name of spellNames) {
		const { label, make } = spells[name];
		const { means, gathers, speed, lasts, values } = make;
		console.log(`${name} (${label}): ${means}`);
		console.log(
			`  gathers for ${gathers} s, flies ${speed} m a second, and is gone ${lasts} s after it lands`,
		);
		for (const [value, own] of Object.entries(values))
			console.log(
				`  --${value}=${own.usual} (${"of" in own ? own.of.join(", ") : `${own.least} to ${own.most}`}): ${own.means}`,
			);
	}
	process.exit();
}
mkdirSync(out, { recursive: true });
const html = await spellPage();
if (names[0] === "page") {
	await Bun.write(join(out, "spells.html"), html);
	console.log(join(out, "spells.html"));
	process.exit();
}
for (const name of names)
	if (!Object.hasOwn(spells, name))
		throw new Error(
			`no such spell: ${name}; there are ${spellNames.join(", ")}`,
		);

const options = Object.fromEntries(
	args
		.filter((arg) => arg.startsWith("--"))
		.map((arg) => {
			const [name, text = ""] = arg.slice(2).split("=");
			const number = text.trim() ? Number(text) : Number.NaN;
			return [name!, Number.isNaN(number) ? text : number];
		}),
);
const { seed = 0, ...asked } = options;

const [WIDE, HIGH] = [480, 270];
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
	await page.route("http://127.0.0.1/**", (route) =>
		route.fulfill({ contentType: "text/html; charset=utf-8", body: html }),
	);
	await page.goto("http://127.0.0.1/?still");
	await page.waitForFunction(() => window.bench);
	/** A row of moments: seconds from its beginning, from when it lands, or before that. */
	const row = (one: Asked, hour: BenchHour, moments: readonly number[]) =>
		page.evaluate(
			([one, hour, moments, size]) => {
				const bench = window.bench!;
				bench.at(hour);
				bench.size(...size);
				const { leaves, lands = leaves } = bench.cast(one);
				return moments.map((from) => {
					// (Those before it lands are said as parts: from -2 to -1 it gathers, and from there to 0 it flies.)
					const second =
						from >= 0
							? lands + from
							: from < -1
								? leaves * (from + 2)
								: leaves + (lands - leaves) * (from + 1);
					bench.draw(second);
					return bench.renderer.domElement.toDataURL("image/webp", 0.92);
				});
			},
			[one, hour, moments, [WIDE, HIGH] as [number, number]] as const,
		);
	const going = [-1.4, -1.02, -0.45, 0.12, 0.5, 1.1, 1.7];
	for (const name of names as SpellName[]) {
		const one: Asked = { name, values: asked, seed: seed as number };
		const rows = [await row(one, "night", going), await row(one, "day", going)];
		for (const [value, own] of Object.entries(spells[name].make.values)) {
			const ends = "of" in own ? own.of : [own.least, own.most];
			const cells: string[] = [];
			for (const end of ends.slice(0, 3))
				cells.push(
					...(await row(
						{ ...one, values: { ...asked, [value]: end } },
						"night",
						[-0.45, 0.5],
					)),
				);
			rows.push(cells);
		}
		const sheet = join(out, `${name}.webp`);
		await sharp({
			create: {
				width: WIDE * going.length,
				height: HIGH * rows.length,
				channels: 3,
				background: "#14181d",
			},
		})
			.composite(
				rows.flatMap((cells, y) =>
					cells.map((url, x) => ({
						input: Buffer.from(url.split(",")[1]!, "base64"),
						left: x * WIDE,
						top: y * HIGH,
					})),
				),
			)
			.webp({ quality: 85 })
			.toFile(sheet);
		console.log(sheet);
	}
} finally {
	await browser.close();
	leave();
}
if (failed) process.exit(1);
