/** The spells as the graphics card draws them, between two figures: ../docs/spells.md. */
import { expect, type Page, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type {} from "../scripts/spells/page";
import { type SpellName, spellNames } from "../src/spells/plans";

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
	const directory = mkdtempSync(join(tmpdir(), "eumenes-spells-"));
	const file = join(directory, "spells.html");
	const build = join(import.meta.dirname, "../scripts/spells/build.ts");
	execFileSync("bun", [build, file], { stdio: "pipe" });
	const body = readFileSync(file, "utf8");
	rmSync(directory, { recursive: true, force: true });
	page = await browser.newPage();
	page.on("pageerror", (e) => complaints.push(e.message));
	page.on("console", (e) => {
		if (e.type() === "error" || /GL_INVALID|WebGL:|THREE\./.test(e.text()))
			complaints.push(e.text());
	});
	await page.route("http://127.0.0.1/**", (route) =>
		route.fulfill({ contentType: "text/html; charset=utf-8", body }),
	);
	await page.goto("http://127.0.0.1/?still");
	await page.waitForFunction(() => window.bench);
});
test.afterAll(() => page.close());
test.afterEach(() => expect(complaints.splice(0)).toEqual([]));

/**
 * How many of the picture's pixels are otherwise than without it, at moments of a spell; and otherwise than they were at
 * the same moment, after others had been drawn.
 */
const drawn = (name: SpellName, hour: "day" | "night", held = false) =>
	page.evaluate(
		([name, hour, held]) => {
			const bench = window.bench!;
			const gl = bench.renderer.getContext();
			const picture = (second: number) => {
				bench.draw(second);
				const all = new Uint8Array(
					gl.drawingBufferWidth * gl.drawingBufferHeight * 4,
				);
				gl.readPixels(
					0,
					0,
					gl.drawingBufferWidth,
					gl.drawingBufferHeight,
					gl.RGBA,
					gl.UNSIGNED_BYTE,
					all,
				);
				return all;
			};
			const off = (a: Uint8Array, b: Uint8Array, by: number) => {
				let many = 0;
				for (let i = 0; i < a.length; i += 4)
					if (
						Math.abs(a[i]! - b[i]!) > by ||
						Math.abs(a[i + 1]! - b[i + 1]!) > by ||
						Math.abs(a[i + 2]! - b[i + 2]!) > by
					)
						many++;
				return many;
			};
			bench.gone();
			bench.at(hour);
			bench.size(640, 360);
			const without = picture(0);
			const { leaves, lands = leaves, ends } = bench.cast({ name, held });
			const moments = {
				gathers: leaves * 0.8,
				flies: (leaves + lands) / 2,
				strikes: lands + 0.15,
				stays: lands + 0.6,
			};
			const seen = Object.fromEntries(
				Object.entries(moments).map(([what, second]) => [
					what,
					off(picture(second), without, 12),
				]),
			);
			const once = picture(moments.strikes);
			picture(ends - 0.1);
			picture(0.3);
			return {
				seen,
				again: off(picture(moments.strikes), once, 0),
				before: off(picture(0), without, 0),
				after: off(picture(ends), without, 0),
			};
		},
		[name, hour, held] as const,
	);

for (const name of spellNames)
	test(`${name}: it is seen all the way by night and by day, the same each time, and nothing of it before or after`, async () => {
		for (const hour of ["night", "day"] as const) {
			const { seen, again, before, after } = await drawn(name, hour);
			expect({ again, before, after }).toEqual({
				again: 0,
				before: 0,
				after: 0,
			});
			for (const [what, many] of Object.entries(seen))
				expect(many, `${hour}: ${what}`).toBeGreaterThan(40);
			// (Where it strikes there is more of it than before the hand.)
			expect(seen.stays! + seen.strikes!).toBeGreaterThan(seen.gathers!);
		}
		const held = await drawn(name, "night", true);
		expect(held.seen.gathers).toBeGreaterThan(40);
		expect(held.after).toBe(0);
	});

test("nothing is left of a spell on the card once it is let go", async () => {
	const { before, after } = await page.evaluate((names) => {
		const bench = window.bench!;
		const { memory } = bench.renderer.info;
		const all = () => ({ ...memory });
		bench.gone();
		bench.draw(0);
		const before = all();
		for (const name of names) {
			const { leaves, ends } = bench.cast({ name });
			for (const second of [0.5, leaves + 0.05, ends - 0.5]) bench.draw(second);
		}
		bench.gone();
		bench.draw(0);
		return { before, after: all() };
	}, spellNames);
	expect(after).toEqual(before);
});
