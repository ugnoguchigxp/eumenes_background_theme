/**
 * Runs Stage 0 PoC numerical verification and renders all 4 WebP inspection sheets
 * to `verification-reports/animals/poc/`.
 *
 *   bun scripts/animals/poc-check.ts
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { turn } from "../workshop";
import { inspectGeometry, makeAnimal } from "./animal";
import { readAnimalBank } from "./model";
import type { PocSheet } from "./poc-page";

const binPath = "verification-reports/animals/animals.bin";
const outDir = "verification-reports/animals/poc";
mkdirSync(outDir, { recursive: true });

const binBytes = await Bun.file(binPath).arrayBuffer();
const bank = readAnimalBank(new Uint8Array(binBytes));

console.log("=== Stage 0 PoC Numerical Checks ===");
console.log(`animals.bin size: ${(binBytes.byteLength / 1e6).toFixed(2)} MB`);

const allSpecies = [
	...bank.families.carnivore.species.map((s) => s.name),
	...bank.families.ungulate.species.map((s) => s.name),
];
let totalMs = 0;
let worstNan = 0;
let worstDegen = 0;
let leftRightOk = true;
for (const sp of allSpecies) {
	const a = makeAnimal(bank, { species: sp });
	totalMs += a.ms;
	const info = inspectGeometry(a);
	worstNan += info.nanCount;
	worstDegen += info.degenerateTris;
	const lrPass = info.leftEarMeanX > 0 && info.rightEarMeanX < 0;
	if (!lrPass) leftRightOk = false;
	if (
		[
			"wolf",
			"dachshund",
			"greyhound",
			"cat",
			"tiger",
			"deer",
			"sheep",
			"goat",
		].includes(sp)
	) {
		console.log(
			`  ${sp.padEnd(10)} h=${info.maxY.toFixed(2)}m lenZ=${info.lengthZ.toFixed(2)}m minY=${info.minY.toFixed(4)}m ` +
				`nan=${info.nanCount} degen=${info.degenerateTris} L/R=(${info.leftEarMeanX.toFixed(3)}, ${info.rightEarMeanX.toFixed(3)}) ` +
				`core=${a.ms.toFixed(1)}ms`,
		);
	}
}
console.log(
	`Summary: ${allSpecies.length} species, avgCore=${(totalMs / allSpecies.length).toFixed(1)}ms, ` +
		`totalNaN=${worstNan}, totalDegen=${worstDegen}, leftRightOk=${leftRightOk}`,
);

// Build browser bundle for poc-page.ts
const made = await Bun.build({
	entrypoints: [join(import.meta.dir, "poc-page.ts")],
	target: "browser",
	minify: true,
});
if (!made.success) throw new Error(made.logs.join("\n"));
const pageJs = await made.outputs[0]!.text();
const binBuf = Buffer.from(binBytes);

const sheets: Record<string, PocSheet> = {
	"species-multi": {
		columns: 4,
		width: 340,
		height: 280,
		cells: ["wolf", "dachshund", "greyhound", "cat", "tiger", "deer"].flatMap(
			(species) => [
				{
					spec: { species },
					label: `${species} (side +90)`,
					yawDeg: 90,
					view: "full",
				},
				{
					spec: { species },
					label: `${species} (3/4)`,
					yawDeg: 40,
					pitchDeg: 14,
					view: "full",
				},
				{
					spec: { species },
					label: `${species} (front)`,
					yawDeg: 0,
					pitchDeg: 6,
					view: "full",
				},
				{
					spec: { species },
					label: `${species} (top)`,
					yawDeg: 90,
					pitchDeg: 72,
					view: "full",
				},
			],
		),
	},
	"faces-closeup": {
		columns: 4,
		width: 320,
		height: 280,
		cells: ["wolf", "dachshund", "greyhound", "cat", "tiger", "deer"].flatMap(
			(species) => [
				{
					spec: { species },
					label: `${species} face (front)`,
					yawDeg: 0,
					pitchDeg: 4,
					view: "head",
				},
				{
					spec: { species },
					label: `${species} face (side)`,
					yawDeg: 90,
					pitchDeg: 4,
					view: "head",
				},
			],
		),
	},
	"extremes-and-poses": {
		columns: 3,
		width: 360,
		height: 300,
		cells: [
			{
				spec: { species: "wolf", dials: { muzzle_len: 1.4, ear_len: 1.3 } },
				label: "wolf: muzzle+1.4 & ear+1.3",
				yawDeg: 55,
				pitchDeg: 10,
				view: "full",
			},
			{
				spec: { species: "bulldog", dials: { skull_wide: 1.3, fat: 1.3 } },
				label: "bulldog: skull+1.3 & fat+1.3",
				yawDeg: 40,
				pitchDeg: 10,
				view: "full",
			},
			{
				spec: { species: "wolf", pose: "sit" },
				label: "wolf: sit pose",
				yawDeg: 68,
				pitchDeg: 10,
				view: "full",
			},
			{
				spec: { species: "deer", pose: "lie" },
				label: "deer: lie pose",
				yawDeg: 62,
				pitchDeg: 14,
				view: "full",
			},
			{
				spec: { species: "greyhound", pose: "alert" },
				label: "greyhound: alert",
				yawDeg: 85,
				pitchDeg: 6,
				view: "full",
			},
			{
				spec: { species: "cat", pose: "graze" },
				label: "cat: graze",
				yawDeg: 85,
				pitchDeg: 6,
				view: "full",
			},
		],
	},
	"uv-checker": {
		columns: 3,
		width: 380,
		height: 300,
		cells: ["wolf", "dachshund", "deer"].flatMap((species) => [
			{
				spec: { species },
				label: `${species} UV (side)`,
				yawDeg: 90,
				pitchDeg: 8,
				view: "full",
				checker: true,
			},
			{
				spec: { species },
				label: `${species} UV (left 3/4)`,
				yawDeg: 35,
				pitchDeg: 18,
				view: "full",
				checker: true,
			},
			{
				spec: { species },
				label: `${species} UV (right 3/4)`,
				yawDeg: -35,
				pitchDeg: 18,
				view: "full",
				checker: true,
			},
		]),
	},
};

const leave = await turn("browser", 2);
const browser = await chromium.launch({
	args: ["--mute-audio", "--use-angle=metal"],
});
try {
	const page = await browser.newPage();
	page.on("pageerror", (e) => console.error("[pageerror]", e.message));
	page.on("console", (msg) => {
		if (msg.type() === "error") console.error("[console]", msg.text());
	});
	await page.route("http://127.0.0.1/**", (route) => {
		const path = new URL(route.request().url()).pathname;
		if (path === "/animals.bin") return route.fulfill({ body: binBuf });
		if (path === "/page.js")
			return route.fulfill({ contentType: "text/javascript", body: pageJs });
		return route.fulfill({
			contentType: "text/html",
			body: '<script type="module" src="/page.js"></script>',
		});
	});
	await page.goto("http://127.0.0.1/");
	await page.waitForFunction(() => "renderSheet" in window);

	for (const [name, sheet] of Object.entries(sheets)) {
		const url = await page.evaluate(
			(s) =>
				(
					window as unknown as {
						renderSheet: (x: PocSheet) => Promise<string>;
					}
				).renderSheet(s),
			sheet,
		);
		const file = join(outDir, `${name}.webp`);
		await Bun.write(file, Buffer.from(url.split(",")[1]!, "base64"));
		console.log(`Rendered ${file}`);
	}
} finally {
	await browser.close();
	leave();
}
