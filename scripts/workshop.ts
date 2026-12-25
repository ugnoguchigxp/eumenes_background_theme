/**
 * What the making of the models shares (./birds, ./creatures, ./hangar, ./household): where things go, and whose turn it
 * is to run Blender. What is made on the way (raw files, .blend files, pictures) goes to verification-reports,
 * which git ignores; a model that is as it has to be goes to its part.
 */
import { dlopen } from "bun:ffi";
import {
	closeSync,
	copyFileSync,
	existsSync,
	mkdirSync,
	openSync,
} from "node:fs";
import { join } from "node:path";

const models = join(import.meta.dirname, "../verification-reports/models");
export type Workshop =
	"birds" | "creatures" | "hangar" | "household" | "logistics";
/** Where the files on the way lie: raw, glb, source and check, made if they are not there. */
export function workOf(part: Workshop) {
	const work = join(models, part);
	for (const folder of ["raw", "glb", "source", "check"])
		mkdirSync(join(work, folder), { recursive: true });
	return work;
}
const assetOf = (part: Workshop, file: string) =>
	join(import.meta.dirname, "../src/parts", part, "assets", file);
/** The model as last made here, or as the part has it. */
export function modelOf(part: Workshop, file: string) {
	const made = join(models, part, "glb", file);
	return existsSync(made) ? made : assetOf(part, file);
}
/** Gives the part the model made last, if it is one the part has already. Whether it is. */
export function deliver(part: Workshop, file: string) {
	const asset = assetOf(part, file);
	if (!existsSync(asset)) return false;
	copyFileSync(join(models, part, "glb", file), asset);
	return true;
}

/** Waits for one of `most` places. What it returns gives the place back; it is given back anyway when the program ends. */
export async function turn(kind: string, most: number, signal?: AbortSignal) {
	// (Not before it is wanted: the tests read some of what reads this, on machines that have no such library.)
	const { symbols: libc } = dlopen("libSystem.B.dylib", {
		flock: { args: ["i32", "i32"], returns: "i32" },
	});
	const base = join(models, ".turn");
	mkdirSync(base, { recursive: true });
	for (;;) {
		signal?.throwIfAborted();
		for (let i = 0; i < most; i++) {
			const fd = openSync(join(base, `${kind}-${i}.lock`), "a");
			if (libc.flock(fd, 2 | 4) === 0) return () => closeSync(fd);
			closeSync(fd);
		}
		await Bun.sleep(200 + Math.random() * 200);
	}
}

const text = (command: string[]) =>
	new TextDecoder().decode(Bun.spawnSync(command).stdout).trim();
/** Runs a program and stops it when it takes more memory or time than it may; `why` says so. It goes when this one is stopped. */
export async function watched(
	command: string[],
	most: { gigabytes: number; seconds: number },
	env: Record<string, string> = {},
) {
	const run = Bun.spawn(command, {
		stdout: "pipe",
		stderr: "pipe",
		env: { ...process.env, ...env },
	});
	const from = Date.now();
	let why = "";
	let used = 0;
	let over = false;
	const stop = () => {
		run.kill(9);
		process.exit(143);
	};
	const signals = ["SIGTERM", "SIGINT", "SIGHUP"] as const;
	for (const signal of signals) process.on(signal, stop);
	const watching = (async () => {
		while (!over) {
			const now =
				Number(text(["ps", "-o", "rss=", "-p", String(run.pid)])) / 1e6;
			used = Math.max(used, now || 0);
			if (now > most.gigabytes)
				why = `メモリーが ${now.toFixed(1)} GB になり上限 ${most.gigabytes} GB を超えた`;
			else if (Date.now() - from > most.seconds * 1000)
				why = `${most.seconds}秒を超えた`;
			if (why) return run.kill(9);
			await Bun.sleep(100);
		}
	})();
	const [out, error, code] = await Promise.all([
		new Response(run.stdout).text(),
		new Response(run.stderr).text(),
		run.exited,
	]);
	over = true;
	await watching;
	for (const signal of signals) process.off(signal, stop);
	return {
		lines: `${out}\n${error}`.split("\n"),
		code: why ? 1 : code,
		why,
		used,
		seconds: (Date.now() - from) / 1000,
	};
}

/** So many Blenders may run on this machine at a time, whoever started them: a rule of the owner's. */
const AT_ONCE = 2;
const running = () =>
	text(["pgrep", "-x", "Blender"]).split("\n").filter(Boolean).length;
/**
 * Waits until one more Blender may run on this machine, and keeps its place until what it returns is
 * called or this program ends. To count those that run is not enough: two that wait would both see
 * one go, and both start. So one starts at a time, and the next looks when that one is there.
 */
export async function blenderTurn() {
	const stop = join(models, "STOP");
	if (existsSync(stop))
		throw new Error(`Blender は止めてあります（${stop}）。`);
	const leave = await turn("blender", AT_ONCE);
	const start = await turn("blender-start", 1);
	while (running() >= AT_ONCE) await Bun.sleep(500);
	const before = running();
	let started = false;
	const seen = () => {
		if (!started) start();
		started = true;
	};
	void (async () => {
		for (let i = 0; i < 20 && !started && running() <= before; i++)
			await Bun.sleep(250);
		seen();
	})();
	return () => {
		seen();
		leave();
	};
}

/**
 * Runs a script in Blender. Never more than two at a time on this machine, whoever started them, and
 * never one that grows without end: both are rules of the owner's. Start Blender from here only, and
 * do not raise the limits to let a script through.
 */
async function scripted(
	script: string,
	args: string[],
	most: { gigabytes: number; seconds: number },
	env: Record<string, string> = {},
) {
	const done = await blenderTurn();
	try {
		return await watched(
			[
				process.env.BLENDER ?? "blender",
				"--background",
				"--factory-startup",
				"--python-exit-code",
				"1",
				"--python",
				script,
				"--",
				...args,
			],
			most,
			env,
		);
	} finally {
		done();
	}
}
/** `scripted` for the models of a part here. */
export async function blender(
	part: Workshop,
	script: string,
	args: string[],
	most: { gigabytes: number; seconds: number },
) {
	const run = await scripted(script, args, most, {
		MODELS_WORK: workOf(part),
		PYTHONDONTWRITEBYTECODE: "1",
	});
	const said = run.code
		? run.lines
				.filter((line) => line.trim() && !/INFO|Blender 5|quit/.test(line))
				.slice(-25)
		: run.lines.filter((line) => line.startsWith("["));
	return { ...run, said: said.join("\n") };
}
/** `scripted` for the props of a town, all in one go: what it said of itself. One that fails stops the program with the last it said. */
export async function buildProps(script: string, ...args: string[]) {
	const most = { gigabytes: 12, seconds: 20 * 60 };
	const { code, why, lines } = await scripted(script, args, most);
	if (code)
		throw new Error(
			`${script}: ${why || `ended with ${code}`}\n${lines.join("\n").slice(-6000)}`,
		);
	return lines.filter((line) => line.startsWith("["));
}
