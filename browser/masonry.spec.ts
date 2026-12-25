import { expect, test, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Vault } from "../src/algorithms/vault";
import type { Surface } from "./masonry-page";
import { evidencePath } from "./evidence";

const surfaces: Surface[] = [
	"wall",
	"web",
	"rib",
	"rubble",
	"slate",
	"shingle",
	"flags",
	"setts",
];

test.use({
	launchOptions: {
		args: [
			"--mute-audio",
			"--use-gl=angle",
			process.platform === "darwin"
				? "--use-angle=metal"
				: "--use-angle=swiftshader",
			"--enable-unsafe-swiftshader",
		],
	},
});

let page: Page;
const complaints: string[] = [];
test.beforeAll(async ({ browser }) => {
	page = await browser.newPage();
	page.on("pageerror", (e) => complaints.push(e.message));
	page.on("console", (e) => {
		if (e.type() === "error" || /GL_INVALID|WebGL:/.test(e.text()))
			complaints.push(e.text());
	});
	const script = execFileSync(
		"bun",
		["build", join(import.meta.dirname, "masonry-page.ts"), "--target=browser"],
		{ encoding: "utf8", maxBuffer: 1e8 },
	);
	await page.addScriptTag({ content: script, type: "module" });
	await page.waitForFunction(() => "masonry" in window);
});
test.afterAll(() => page.close());

/** Keeps a picture to be looked at. */
function keep(name: string, { url, error }: { url: string; error: number }) {
	expect([...complaints, error]).toEqual([0]);
	const file = evidencePath(`masonry/${name}.webp`);
	mkdirSync(join(file, ".."), { recursive: true });
	writeFileSync(file, Buffer.from(url.split(",")[1]!, "base64"));
}

test("bays of every kind of vault stand over a floor", async () => {
	const halls: Record<string, Vault> = {
		ribbed: {
			kind: "ribbed",
			size: [3.8, 5.5],
			rise: 3.2,
			sides: [3.1, 3.1],
			ribs: { wide: 0.24, deep: 0.27, moulding: "roll" },
			boss: 0.24,
		},
		groin: { kind: "groin", size: [4, 4], rise: 2, rough: 0.05 },
		barrel: { kind: "barrel", size: [4, 5], rise: 2, rough: 0.05 },
	};
	for (const [name, bay] of Object.entries(halls))
		keep(
			`hall-${name}`,
			await page.evaluate(
				([bay]) => window.masonry.hall(bay!, [13.2, 1.7, 8.6], [3.5, 3.7, 1.5]),
				[bay],
			),
		);
	keep(
		"hall-overhead",
		await page.evaluate(
			([bay]) => window.masonry.hall(bay!, [7.6, 1.7, 7.5], [7.3, 6.8, 4.6]),
			[halls.ribbed!],
		),
	);
	expect(complaints).toEqual([]);
});

test("each surface is drawn near by and going off into the distance", async () => {
	for (const surface of surfaces)
		keep(
			`near-${surface}`,
			await page.evaluate((s) => window.masonry.flat(s, 4.5), surface),
		);
	for (const [surface, slope] of [
		["flags", 0],
		["setts", 0],
		["slate", 0.9],
		["shingle", 0.9],
	] as const)
		keep(
			`far-${surface}`,
			await page.evaluate(([s, slope]) => window.masonry.along(s, slope), [
				surface,
				slope,
			] as const),
		);
	expect(complaints).toEqual([]);
});

test("from afar each keeps its colour, and does not flicker as the eye moves", async () => {
	for (const surface of surfaces) {
		const [near, middle, far] = await page.evaluate(
			(s) => [12, 90, 600].map((metres) => window.masonry.seen(s, metres)),
			surface,
		);
		for (const other of [middle!, far!]) {
			expect(other.error).toBe(0);
			for (const k of [0, 1, 2])
				expect(
					Math.abs(other.mean[k]! - near!.mean[k]!),
					`${surface} ${other === far ? "far" : "middling"}: ${near!.mean} to ${other.mean}`,
				).toBeLessThan(5);
			expect(other.stirred, `${surface} flickers`).toBeLessThan(1.5);
		}
	}
	expect(complaints).toEqual([]);
});
