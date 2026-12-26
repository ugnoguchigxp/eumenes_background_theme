/**
 * Shows the horses that are made from values (../src/algorithms/horse, docs/horses.md).
 *   bun scripts/horses.ts                       what may be asked of a horse
 *   bun scripts/horses.ts look [<sheet>...]     sheets of pictures: one | head | breeds | coats | faces | tack | builds
 *   bun scripts/horses.ts look one --<value>=<number or word>...    one horse from all sides
 *   bun scripts/horses.ts page                  one HTML to try them out by hand: it opens without a server
 * All go to verification-reports/horses (not kept by git).
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { horseValues } from "../src/algorithms/horse";
import { choiceOf, misfits } from "../src/algorithms/values";
import { horsePage } from "./horses/build";
import type { Shown } from "./horses/page";
import { sheets } from "./horses/sheets";
import { turn } from "./workshop";

const out = join(import.meta.dir, "../verification-reports/horses");
const args = process.argv.slice(2);
const [what, ...names] = args.filter((arg) => !arg.startsWith("--"));
if (!what) {
	for (const [name, own] of Object.entries(horseValues))
		console.log(`--${name}=${own.usual} (${choiceOf(own)}): ${own.means}`);
	process.exit();
}
const asked = Object.fromEntries(
	args
		.filter((arg) => arg.startsWith("--"))
		.map((arg) => {
			const [name, text = ""] = arg.slice(2).split("=");
			return [name!, text && !Number.isNaN(Number(text)) ? Number(text) : text];
		}),
);
const [wrong] = misfits(horseValues, asked);
if (wrong)
	throw new Error(
		`a horse has no ${wrong.name} ${wrong.given}: ${wrong.of?.join(", ") ?? wrong.range?.join(" to ") ?? "there is no such value"}`,
	);
mkdirSync(out, { recursive: true });
if (what === "page") {
	const file = join(out, "horses.html");
	await Bun.write(file, await horsePage());
	console.log(file);
	process.exit();
}
const built = await Bun.build({
	entrypoints: [join(import.meta.dir, "horses/page.ts")],
	target: "browser",
});
const code = (await built.outputs[0]!.text()).replaceAll(
	"</script",
	"<\\/script",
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
	console.error(text.slice(0, 3000));
};
try {
	const page = await browser.newPage();
	page.on("pageerror", ({ message, stack }) => tell(stack ?? message));
	page.on("console", (said) => {
		if (said.type() === "error") tell(said.text());
	});
	await page.setContent(
		`<!doctype html><body style="margin:0"><script type="module">${code}</script>`,
	);
	await page.waitForFunction(() => window.horseBench);
	for (const name of names.length ? names : Object.keys(sheets)) {
		const sheet = sheets[name];
		if (!sheet)
			throw new Error(
				`no such sheet: ${name}; there are ${Object.keys(sheets).join(", ")}`,
			);
		const { wide, high, across, pictures } = sheet(asked);
		await page.evaluate(([w, h]) => window.horseBench!.size(w, h), [
			wide,
			high,
		] as const);
		const shots: Buffer[] = [];
		for (const it of pictures) {
			const url = await page.evaluate(
				(shown) => window.horseBench!.picture(shown as Shown),
				it as Shown,
			);
			shots.push(Buffer.from(url.split(",")[1]!, "base64"));
		}
		const file = join(out, `${[name, ...Object.values(asked)].join("-")}.webp`);
		await sharp({
			create: {
				width: wide * across,
				height: high * Math.ceil(shots.length / across),
				channels: 3,
				background: "#14181d",
			},
		})
			.composite(
				shots.map((input, i) => ({
					input,
					left: (i % across) * wide,
					top: Math.floor(i / across) * high,
				})),
			)
			.webp({ quality: 86 })
			.toFile(file);
		console.log(file);
	}
} finally {
	await browser.close();
	leave();
}
if (failed) process.exit(1);
