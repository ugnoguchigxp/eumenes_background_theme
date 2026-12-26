/**
 * Pictures of people acting, to look at: bun scripts/play/acting/look.ts [names…], or all of them. They go to
 * verification-reports/play/acting-<name>.webp (not kept by git).
 */
import { basename, join } from "node:path";
import { chromium } from "@playwright/test";
import { BOWS } from "../../../src/play";
import { turn } from "../../workshop";
import { actings } from "./look-actings";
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

/** The one opens the peach, takes the baby out and hands it to the other; then they give the peach's child back. */
const child = [
	{ do: "open", who, what: "peach" },
	{ do: "pickUp", who, what: "baby" },
	{ do: "give", who, what: "baby", to: "two" },
	{ do: "say", who: "two", text: "なんて可愛い子でしょう。" },
];
const together: Partial<Sheet> = {
	other: old,
	begins: { one: "bank", two: "bank-beside", peach: "bank", baby: "peach" },
	events: child,
};
const moods = ["glad", "laughing", "surprised", "angry", "troubled", "calm"];
const faces = (person: Record<string, unknown>): Sheet => ({
	people: [person, { seed: 16 }, { seed: 5, age: 6 }],
	events: moods.map((mood) => ({ do: "feel", who, mood })),
	moments: moods.map((_, i): Moment => [i, 0.99]),
	angles: [12],
	width: 380,
	height: 380,
	columns: 6,
	size: 0.46,
	framing: "face",
});
const two = (
	event: number,
	count: number,
	angles: number[],
	framing: Sheet["framing"] = "both",
): Sheet => ({
	...(together as Sheet),
	people: [young],
	moments: through(event, count),
	angles,
	width: 300,
	height: 320,
	columns: 6,
	size: 2.1,
	middle: 0.66,
	framing,
});
const start = (how: "back" | "down"): Omit<Sheet, "moments"> => ({
	people: [young, { ...old, wear: { top: "apronKimono" } }],
	events: [{ do: "startle", who, how }],
	angles: [70],
	width: 230,
	height: 260,
	columns: 10,
	size: 1.95,
	middle: 0.8,
});
/** Each a row for everybody: how they come to it, are at it and leave it. */
const shown = (hows: string[], angles: number[] = [20]): Sheet => ({
	people: [young, { ...old, wear: { top: "apronKimono" } }],
	events: hows.map((how) => ({ do: "gesture", who, how })),
	moments: hows.flatMap((_, i) =>
		[0.12, 0.24, 0.36, 0.5, 0.64, 0.88].map((part): Moment => [i, part]),
	),
	angles,
	width: 230,
	height: 270,
	columns: 6 * angles.length,
	size: 1.95,
	middle: 0.86,
});
/** The same from near, as each is at its middle: from before them and from their right. */
const near = (hows: string[]): Sheet => ({
	...shown(hows, [10, -55]),
	people: [young, old, { seed: 23, sex: 1, age: 50, body: { weight: 3 } }],
	moments: hows.map((_, i): Moment => [i, 0.55]),
	width: 260,
	height: 260,
	columns: 10,
	size: 0.85,
	framing: "face",
});
/** The same of somebody who sits on a stool. */
const sat = (hows: string[]): Sheet => ({
	...shown(hows, [25, -60]),
	people: [
		young,
		old,
		{ seed: 23, sex: 1, age: 50, body: { weight: 3 } },
		{ seed: 22, sex: 1, age: 30, body: { height: 2.4 } },
	],
	things: { stool: { prop: "stool", at: "washing-place" } },
	events: [
		{ do: "sit", who, on: "stool" },
		...hows.map((how) => ({ do: "gesture", who, how })),
	],
	moments: hows.flatMap((_, i) =>
		[0.15, 0.3, 0.55].map((part): Moment => [i + 1, part]),
	),
	size: 1.6,
	middle: 0.66,
	columns: 12,
});
/** Something is picked up and held out, at nobody. */
const armedWith = (what: string, how: string): Sheet => ({
	...shown([], [20, -70]),
	people: [young, old, { seed: 22, sex: 1, age: 30, body: { height: 2.4 } }],
	things: { [what]: { prop: what, at: "washing-place" } },
	events: [
		{ do: "pickUp", who, what },
		{ do: "use", who, what, how },
	],
	moments: [
		[0, 0.6],
		[0, 1],
		[1, 0.12],
		[1, 0.25],
		[1, 0.55],
		[1, 0.9],
	],
	columns: 12,
});
/** What is done with a bow, by the seconds since somebody began; it is strung, if it is to be shot with. */
const withBow = (
	how: "bend" | "string" | "shoot",
	seconds: readonly number[],
	angles: number[],
): Sheet => ({
	...armedWith("bow", how),
	...(how !== "shoot" && { are: { bow: "unstrung" } }),
	moments: seconds.map((s): Moment => [1, s / BOWS[how]]),
	angles,
	size: 2.3,
	columns: seconds.length,
});
/** Who sits on something, from before them and from their side. */
const seated = (what: string): Sheet => ({
	...sat([]),
	things: { [what]: { prop: what, at: "washing-place" } },
	events: [{ do: "sit", who, on: what }],
	moments: [0.3, 0.6, 1].map((part): Moment => [0, part]),
	angles: [25, 90],
});
/** Something is taken from a table and laid back on it, or used on that. */
const laidOn = (
	what: string,
	values: Record<string, unknown>,
	how?: string,
): Sheet => ({
	level: true,
	people: [young, old, { seed: 22, sex: 1, age: 30, body: { height: 2.4 } }],
	things: {
		table: { prop: "table", at: "square", values },
		[what]: { prop: what, at: "square" },
	},
	events: [
		{ do: "pickUp", who, what },
		how
			? { do: "use", who, what, how, on: "table" }
			: { do: "putDown", who, what },
	],
	moments: [
		[0, 0],
		[0, 0.5],
		[0, 1],
		[1, 0.6],
	],
	angles: [35, 90],
	size: 2.1,
	middle: 0.86,
	width: 300,
	height: 380,
	columns: 8,
});
/** Whoever goes so over the square, from one part of the way to another. */
const paced = (
	pace: string,
	from: number,
	to: number,
	count: number,
	angle = 90,
): Sheet => ({
	level: true,
	people: [young, { ...old, wear: { top: "apronKimono" } }],
	begins: { [who]: "square" },
	events: [{ do: "walk", who, to: "glasshouse", pace }],
	moments: Array.from({ length: count }, (_, i) => [
		0,
		from + ((to - from) * i) / (count - 1),
	]),
	angles: [angle],
	width: 230,
	height: 330,
	columns: count / 2,
});
/** Who falls so on level ground, or gets up again: `begun` is what is done before that. */
const tumbles = (
	how: string,
	from: number,
	to: number,
	count: number,
	part: { chair?: true; rises?: true; angle?: number; ahead?: number } = {},
): Sheet => {
	const { chair, rises, angle = 90, ahead = 0 } = part;
	const at = (chair ? 1 : 0) + (rises ? 1 : 0);
	return {
		level: true,
		people: [young, { ...old, wear: { top: "apronKimono" } }],
		...(chair && { things: { chair: { prop: "chair", at: "square" } } }),
		events: [
			...(chair ? [{ do: "sit", who, on: "chair" }] : []),
			{ do: "startle", who, how },
			...(rises ? [{ do: "stand", who }] : []),
		],
		moments: Array.from({ length: count }, (_, i): Moment => [
			at,
			from + ((to - from) * i) / (count - 1),
		]),
		angles: [angle],
		width: 260,
		height: 170,
		columns: 6,
		size: 1.95,
		middle: 0.75,
		ahead,
	};
};
/** Who keeps their feet as the ground shakes. */
const rocks = (
	how: string,
	from: number,
	to: number,
	count: number,
	angle: number,
): Sheet => ({
	...tumbles(how, from, to, count, { angle, ahead: -0.25 }),
	width: 230,
	height: 230,
	size: 2.2,
	middle: 0.95,
});
Object.assign(sheets, {
	slip: tumbles("slip", 0, 0.32, 12),
	"slip-up": tumbles("slip", 0.4, 1, 12),
	totter: rocks("totter", 0, 1, 12, 20),
	"totter-side": rocks("totter", 0, 1, 12, 90),
	stagger: rocks("stagger", 0, 0.32, 12, 90),
	"stagger-front": rocks("stagger", 0, 0.32, 12, 25),
	"stagger-back": rocks("stagger", 0.34, 1, 12, 90),
	slide: tumbles("down", 0, 0.2, 12, { chair: true }),
	prone: tumbles("prone", 0, 0.8, 12, { ahead: 0.6 }),
	"prone-up": tumbles("prone", 0, 1, 24, { rises: true }),
	"flat-up": tumbles("flat", 0, 1, 24, { rises: true }),
	"chair-over": tumbles("flat", 0, 0.9, 12, { chair: true, ahead: -0.6 }),
	"chair-up": tumbles("flat", 0, 1, 24, { chair: true, rises: true }),
	"chair-up-front": tumbles("flat", 0, 0.6, 24, {
		chair: true,
		rises: true,
		angle: 20,
	}),
	run: paced("run", 0, 0.5, 14),
	"run-on": paced("run", 0.42, 0.62, 14),
	"run-stop": paced("run", 0.6, 1, 14),
	crouch: paced("crouch", 0, 0.4, 14),
	"crouch-front": paced("crouch", 0.3, 0.5, 14, 30),
	aim: armedWith("pistol", "aim"),
	guard: armedWith("shield", "guard"),
	"bow-bend": withBow("bend", [0.6, 1.2, 2.4, 3.6, 4.4], [25, -60]),
	"bow-string": withBow("string", [1.2, 1.9, 2.3, 2.7, 3.4], [25, -60]),
	"bow-shoot": withBow(
		"shoot",
		[1.3, 1.9, 2.2, 2.5, 3.2, 3.74, 4.8, 5.3],
		[10],
	),
	"bow-shoot-side": withBow("shoot", [1.5, 2.2, 3.2, 4], [70, -70]),
	toast: armedWith("mug", "toast"),
	"sit-chair": seated("chair"),
	"sit-toilet": seated("toilet"),
	"sit-settle": seated("settle"),
	"sit-sofa": seated("sofa"),
	"sit-bed": seated("bed"),
	"table-mug": laidOn("mug", { top: "round", wide: 0.8, deep: 0.8 }),
	"table-low": laidOn("mug", { high: 0.33, stuff: "lacquer-red" }),
	"table-cloth": laidOn("basket", { cloth: "full" }),
	"table-swing": laidOn("hammer", {}, "swing"),
	"table-box": laidOn("plate", { stands: "box", high: 0.95, stuff: "marble" }),
	"gestures-sat": sat(["brood", "rap", "despair"]),
	"gestures-fists": shown([
		"refuse",
		"thumbs-up",
		"thumbs-down",
		"fist-pump",
		"clench",
		"stamp",
	]),
	"gestures-head": shown([
		"despair",
		"shy",
		"pose",
		"cheek",
		"whisper",
		"call-out",
	]),
	"gestures-near": near([
		"despair",
		"shy",
		"pose",
		"cheek",
		"whisper",
		"call-out",
		"thumbs-up",
		"thumbs-down",
		"fist-pump",
		"clench",
	]),
	open: two(0, 12, [70], undefined),
	"open-front": two(0, 6, [0], undefined),
	baby: { ...two(1, 6, [35], undefined), size: 1.4, middle: 0.45 },
	give: two(2, 12, [90]),
	"give-front": two(2, 6, [40]),
	moods: faces(young),
	back: { ...start("back"), moments: through(0, 10) },
	down: { ...start("down"), moments: through(0, 20) },
	"mood-change": {
		...faces(young),
		people: [young],
		events: [
			{ do: "feel", who, mood: "glad" },
			{ do: "feel", who, mood: "surprised" },
		],
		moments: [...through(0, 6), ...through(1, 6)],
		size: 1.0,
	},
	smirk: {
		...faces(young),
		people: [
			young,
			{ seed: 16 },
			{ seed: 2 },
			old,
			{ seed: 23, sex: 1, age: 50 },
			{ seed: 7, sex: 1 },
		],
		events: ["smirk", "calm", "glad"].map((mood) => ({
			do: "feel",
			who,
			mood,
		})),
		moments: [0, 1, 2].map((i): Moment => [i, 0.99]),
		columns: 6,
	},
	mouth: {
		...faces(young),
		people: [young, old],
		events: [{ do: "say", who, text: "まあ、大きな桃だこと。" }],
		moments: through(0, 12),
		columns: 12,
		width: 200,
		height: 200,
		size: 0.34,
	},
} satisfies Record<string, Sheet>);

Object.assign(sheets, actings);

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
		// (What people hold too may be in a file.)
		if (path.startsWith("/assets/"))
			return route.fulfill({
				path: join(root, "src/parts/household/assets", basename(path)),
			});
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
