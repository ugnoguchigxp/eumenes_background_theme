/**
 * Pictures of people acting, to look at: bun scripts/play/acting/look.ts [names…], or all of them. They go to
 * verification-reports/play/acting-<name>.webp (not kept by git).
 */
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { turn } from "../../workshop";
import type { Moment, Sheet } from "./look-page";

const root = join(import.meta.dir, "../../..");
const old = { seed: 12, sex: -1, age: 72 };
const young = { seed: 9 };
/** By number alone, and then a short, a tall, a stout and an old one. */
const many = [
	...Array.from({ length: 16 }, (_, i) => ({ seed: i + 1 })),
	{ seed: 21, sex: -1, age: 40, body: { height: -2.4 } },
	{ seed: 22, sex: 1, age: 30, body: { height: 2.4 } },
	{ seed: 23, sex: 1, age: 50, body: { weight: 3 } },
	{ seed: 12, sex: -1, age: 80 },
];
const who = "one";
const events = [
	{ do: "look", who, at: "peach" },
	{ do: "walk", who, to: "shallows" },
	{ do: "pickUp", who, what: "peach" },
	{ do: "say", who, text: "まあ、大きな桃だこと。" },
	{ do: "walk", who, to: "bank" },
	{ do: "putDown", who, what: "peach" },
	{ do: "say", who, text: "ここに置いておきましょう。" },
	{ do: "walk", who, to: "washing-place" },
];
const through = (event: number, count: number): Moment[] =>
	Array.from({ length: count }, (_, i) => [event, i / (count - 1)]);
const strip = (person: Record<string, unknown>, angle: number): Sheet => ({
	people: [person],
	events,
	moments: [
		...through(0, 4),
		...through(1, 20),
		...through(2, 24),
		...through(3, 6),
		...through(4, 30),
		...through(5, 24),
		...through(6, 6),
		...through(7, 6),
	],
	angles: [angle],
	width: 190,
	height: 230,
	columns: 12,
});
const all = (moments: Moment[], angles: number[]): Sheet => ({
	people: many,
	events,
	moments,
	angles,
	width: 230,
	height: 270,
	columns: 10,
	size: 1.95,
	middle: 0.86,
});
const sheets: Record<string, Sheet> = {
	"strip-side": strip(old, 90),
	"strip-front": strip(old, 20),
	"strip-young": strip(young, 60),
	grasp: all([[2, 0.45]], [80, 15]),
	rise: all([[2, 0.7]], [80, 15]),
	"put-down": all([[5, 0.5]], [80, 15]),
	carry: all([[3, 0.02]], [80, 15]),
	"carry-walk": all([[4, 0.52]], [80, 15]),
	speak: all([[6, 0.5]], [80, 15]),
	lift: {
		people: [old, { seed: 16 }],
		events,
		moments: [...through(2, 14), ...through(5, 14)],
		angles: [65],
		width: 330,
		height: 380,
		columns: 7,
		size: 1.75,
		middle: 0.78,
	},
	steps: {
		people: [young],
		events,
		moments: through(1, 40),
		angles: [90],
		width: 200,
		height: 300,
		columns: 10,
		size: 1.8,
		middle: 0.8,
	},
};

const names = process.argv.slice(2);
for (const name of names)
	if (!sheets[name])
		throw new Error(
			`no such sheet: ${name}; ${Object.keys(sheets).join(", ")}`,
		);
const built = await Bun.build({
	entrypoints: [join(import.meta.dir, "look-page.ts")],
	target: "browser",
	minify: true,
});
const code = await built.outputs[0]!.text();
const model = Buffer.from(
	await Bun.file(join(root, "scripts/people/people.bin")).arrayBuffer(),
);
const leave = await turn("browser", 2);
const browser = await chromium.launch({
	args: ["--mute-audio", "--use-angle=metal"],
});
try {
	const page = await browser.newPage();
	page.on("pageerror", ({ message }) => console.error(message.slice(0, 600)));
	page.on("console", (said) => {
		if (said.type() === "error") console.error(said.text().slice(0, 900));
	});
	await page.route("http://127.0.0.1/**", (route) => {
		const path = new URL(route.request().url()).pathname;
		if (path === "/people.bin") return route.fulfill({ body: model });
		return path === "/page.js"
			? route.fulfill({ contentType: "text/javascript", body: code })
			: route.fulfill({
					contentType: "text/html",
					body: '<script type="module" src="/page.js"></script>',
				});
	});
	await page.goto("http://127.0.0.1/");
	await page.waitForFunction(() => "draw" in window);
	for (const name of names.length ? names : Object.keys(sheets)) {
		const { url, stand, made } = await page.evaluate(
			(it) =>
				(
					window as unknown as {
						draw: (
							sheet: Sheet,
						) => Promise<{ url: string; stand: number; made: number }>;
					}
				).draw(it),
			sheets[name]!,
		);
		const out = join(root, `verification-reports/play/acting-${name}.webp`);
		await Bun.write(out, Buffer.from(url.split(",")[1]!, "base64"));
		console.log(
			`${out}: ${stand.toFixed(2)} ms to stand, ${made.toFixed(0)} ms to make one`,
		);
	}
} finally {
	await browser.close();
	leave();
}
