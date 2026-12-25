/** Bun-side integration checks. The film host owns the muted Chromium instance. */
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { join, relative } from "node:path";
import { openFilm, type Session } from "../scripts/film/session";
import { source, reports } from "../scripts/film/build";
import { runFilm } from "../scripts/film/run";
import { sampleAt } from "../scripts/film/clock";

mkdirSync(reports, { recursive: true });
const dir = mkdtempSync(join(reports, "trial-"));
const signal = new AbortController().signal;
const hash = (data: Uint8Array) => Bun.SHA256.hash(data, "hex");
async function open(file: string, check: (s: Session) => Promise<void>) {
	const s = await openFilm(
		source(file),
		dir,
		{ take: "default", width: 384, cache: false, preview: false },
		signal,
	);
	try {
		await check(s);
	} finally {
		await s.dispose();
	}
}

async function seek(file: string, frame: number, seam = false) {
	let direct = "";
	let state: unknown;
	await open(file, async (s) => {
		const a = await s.frame(frame);
		direct = hash(a.rgba);
		state = a.info.state;
		if (seam)
			assert.equal(
				hash((await s.frame(0)).rgba),
				hash((await s.frame(s.plan.total - 1)).rgba),
			);
		await s.frame(frame - 2);
		assert.equal(hash((await s.frame(frame)).rgba), direct);
	});
	await open(file, async (s) => {
		for (let i = 0; i < frame; i++) await s.frame(i);
		const b = await s.frame(frame);
		assert.deepEqual(b.info.state, state);
		assert.equal(hash(b.rgba), direct);
	});
	console.log(file, frame, direct);
}

async function audio() {
	await open("scripts/play/momotaro.json", async (s) => {
		const first = 210,
			end = 255;
		const a = join(dir, "prefix.pcm"),
			b = join(dir, "cut.pcm");
		await s.audio(a, 0, end);
		await s.audio(b, first, end);
		const original = await Bun.file(a).bytes(),
			part = await Bun.file(b).bytes();
		assert.equal(part.length, (sampleAt(end, 30) - sampleAt(first, 30)) * 8);
		assert(part.some((x) => x !== 0));
		assert.equal(hash(original.slice(sampleAt(first, 30) * 8)), hash(part));
		let withWords = 0;
		const direct = new Map<number, string>();
		for (let n = end - 1; n >= first; n -= 2) {
			const frame = await s.frame(n);
			if (frame.info.state.words) withWords++;
			direct.set(n, hash(frame.rgba));
		}
		for (let n = first; n < end; n++) {
			const frame = await s.frame(n);
			if (direct.has(n)) assert.equal(hash(frame.rgba), direct.get(n));
		}
		assert(withWords > 0, "区間に字幕がありません");
		console.log("sound", part.length, "bytes, subtitle frames", withWords);
	});
}
async function joinSound() {
	const file = join(dir, "mix.ts"),
		sound = relative(dir, source("examples/film/sound/main.ts")),
		mute = relative(dir, source("examples/film/cup/main.ts"));
	const shots = {
		fps: 30,
		size: [1920, 1080],
		cuts: [
			{ name: "first", file: sound, offset: 6, frames: 15 },
			{ name: "gap", file: mute, frames: 12 },
			{ name: "last", file: sound, offset: 6, frames: 15 },
		],
	};
	await Bun.write(file, "export default " + JSON.stringify(shots));
	await open(file, async (s) => {
		const path = join(dir, "both.pcm");
		await s.audio(path, 0, 42, "first");
		await s.audio(path, 0, 42, "last", true);
		const data = await Bun.file(path).bytes();
		const left = data.slice(0, 15 * 1600 * 8),
			right = data.slice(27 * 1600 * 8);
		assert(left.some((v) => v !== 0));
		assert.equal(hash(left), hash(right));
		assert(!data.slice(left.length, 27 * 1600 * 8).some((v) => v !== 0));
	});
	const res = await runFilm({ file, action: "render", width: 384 }, signal);
	assert(res.video?.audio);
	assert.equal(res.sources.length, 4);
}
async function edit() {
	const file = join(dir, "main.ts");
	const cup = relative(dir, source("examples/film/cup/main.ts"));
	const orrery = relative(dir, source("examples/film/orrery/main.ts"));
	const shot = (name: string, src: string) =>
		Bun.write(join(dir, name + ".ts"), src);
	const seed = Date.now();
	const coffee = `import film from ${JSON.stringify(cup)}; export default {...film,seed:${seed}}`;
	await shot("a", coffee);
	const change = (title: string) =>
		shot(
			"b",
			`import film from ${JSON.stringify(orrery)}; export default {...film,seed:${seed},subtitle:()=>${JSON.stringify(title)}}`,
		);
	await change("before");
	const edit = {
		fps: 30,
		size: [1920, 1080],
		cuts: [
			{ name: "cup", file: "./a.ts", offset: 28, frames: 9 },
			{ name: "box", file: "./b.ts", offset: 38, frames: 12 },
		],
	};
	const save = () => Bun.write(file, "export default " + JSON.stringify(edit));
	await save();
	const run = (cache = true) =>
		runFilm({ file, action: "render", width: 384, cache }, signal);
	const movie = async (path: string) =>
		hash(await Bun.file(join(path, "render.mp4")).bytes());
	const original = await run();
	const old = await movie(original.path);
	assert.equal(original.metrics.drawn, 21);
	await change("after");
	const revised = await run();
	assert.equal(revised.metrics.reused, 9);
	assert.equal(revised.metrics.drawn, 12);
	assert.notEqual(await movie(revised.path), old);
	const clean = await run(false);
	assert.equal(await movie(revised.path), await movie(clean.path));
	edit.cuts[1]!.file = "./missing.ts";
	await save();
	await open(file, async (s) => {
		assert.equal((await s.frame(8)).info.localFrame, 36);
		assert.equal(s.sources.length, 2);
	});
	await assert.rejects(run(), /missing.ts/);
	assert.equal(await movie(original.path), old);
	edit.cuts[1]!.file = "./b.ts";
	await save();
	const resumed = await run();
	assert.equal(resumed.metrics.reused, 21);
	assert.equal(resumed.metrics.prepareMs, 0);
	assert.equal(await movie(revised.path), await movie(resumed.path));
	for (const r of [original, revised, clean, resumed])
		console.log(r.path, r.ms, r.metrics);
}
try {
	switch (process.argv[2]) {
		case "edit":
			await edit();
			await joinSound();
			break;
		case "legacy":
			await seek("scripts/play/momotaro-river.json", 225);
			await audio();
			break;
		case "quake":
			await seek("examples/film/quake/main.ts", 75);
			break;
		case "motion":
			await seek("examples/film/orrery/main.ts", 111, true);
			await seek("works/autumn-train/main.ts", 225);
			break;
		default:
			throw new Error("unknown test");
	}
} finally {
	rmSync(dir, { recursive: true, force: true });
}
