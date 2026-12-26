/**
 * Deletes what work on this repository leaves behind and what can be made again (AGENTS.md, 「作った物の置き場所」).
 *   bun scripts/clean.ts                 tells what would go, and deletes nothing
 *   bun scripts/clean.ts --yes           deletes that
 *   bun scripts/clean.ts <folder>...     only these folders or files of verification-reports
 *     --all                              also what was written within the last day, on which somebody may be at work
 *     --downloads                        also what was fetched from elsewhere (downloads), to be fetched again
 * It leaves alone whatever git has, a .blend file that git does not have, finished episodes, and every folder with a
 * KEEP.md in it, whose first line says what the folder is kept for: in downloads too.
 */
import {
	existsSync,
	lstatSync,
	readdirSync,
	realpathSync,
	rmdirSync,
	rmSync,
} from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { parseArgs } from "node:util";

const DAY = 24 * 60 * 60 * 1000;
const reports = "verification-reports";
const downloads = "downloads";
/** What the tests, Python and Blender leave outside of the reports. */
const leavings = [
	"test-results/**",
	"playwright-report/**",
	"studio/test-results/**",
	"studio/dist/{root-test,test}-*/**",
	"scripts/**/__pycache__/**",
	"scripts/**/*.blend{[0-9]*,@}",
];
/** Of the reports, what is no leaving. */
const lasting: readonly (readonly [files: string, why: string])[] = [
	[`${reports}/sound/{,*/}play.html`, "できあがったエピソード"],
	[`${reports}/models/{.turn/**,STOP}`, "Blender とブラウザーの順番待ち"],
];
const NOTE = "KEEP.md";
const NO_BLEND = "git に無い .blend";

type Found = { file: string; bytes: number };
type Plan = {
	/** Files that would go, from the root of the repository. */
	go: Found[];
	/** What stays, though it is as old, and why. */
	stay: { path: string; why: string; files: Found[] }[];
	/** What is too new. */
	recent: Found[];
};

/** All files in a folder, or the one of that name. (Of a link, the link itself: what it leads to is not ours.) */
function* filesIn(root: string, path: string): Generator<string> {
	const entry = lstatSync(join(root, path), { throwIfNoEntry: false });
	if (!entry) return;
	if (!entry.isDirectory()) return yield path;
	for (const it of readdirSync(join(root, path), { withFileTypes: true })) {
		const own = join(path, it.name);
		if (it.isDirectory()) yield* filesIn(root, own);
		else yield own;
	}
}

async function git(root: string, args: string[], input = "") {
	const run = Bun.spawn(["git", "-C", root, ...args], {
		stdin: Buffer.from(input),
		stdout: "pipe",
		stderr: "pipe",
	});
	const [told, why] = await Promise.all([
		new Response(run.stdout).text(),
		new Response(run.stderr).text(),
	]);
	if (await run.exited) throw new Error(`git ${args[0]}: ${why.trim()}`);
	return told;
}

/** Those of these .blend files that git has nowhere, whatever they are called there. */
async function unknownBlends(root: string, files: string[]) {
	if (!files.length) return new Set<string>();
	const known = new Set(
		(await git(root, ["ls-files", "-s", "--", "*.blend"]))
			.split("\n")
			.map((line) => line.split(/\s/)[1]),
	);
	const ids = (
		await git(root, ["hash-object", "--stdin-paths"], files.join("\n"))
	).split("\n");
	return new Set(files.filter((_, i) => !known.has(ids[i])));
}

/** What would go of a repository and what would not. `only` names things in the reports; without it, it is all. */
export async function planOf(
	root: string,
	{
		only = [],
		all = false,
		fetched = false,
		now = Date.now(),
	}: { only?: string[]; all?: boolean; fetched?: boolean; now?: number } = {},
): Promise<Plan> {
	const asked = only.map((name) => {
		const own = join(root, reports, name);
		const none = new Error(`${reports} に ${name} はありません。`);
		if (!existsSync(own)) throw none;
		// (As it is written on the disk, which may take "Sound" for "sound": what is to stay is known by its name.)
		const path = relative(
			realpathSync.native(join(root, reports)),
			realpathSync.native(own),
		);
		if (!path || path.split(sep)[0] === "..") throw none;
		return join(reports, path);
	});
	const found = new Set(
		(asked.length ? asked : [reports]).flatMap((it) => [...filesIn(root, it)]),
	);
	if (!asked.length)
		for (const pattern of leavings)
			for (const file of new Bun.Glob(pattern).scanSync({
				cwd: root,
				dot: true,
			}))
				found.add(file);
	if (fetched) for (const file of filesIn(root, downloads)) found.add(file);
	for (const file of (await git(root, ["ls-files", "-z"])).split("\0"))
		found.delete(file);

	// (A note holds even where only a folder within its own is asked for.)
	const notes = new Map<string, string>();
	const noteOf = (file: string): string | undefined => {
		const folder = dirname(file);
		if ([".", reports, downloads].includes(folder)) return undefined;
		return existsSync(join(root, folder, NOTE)) ? folder : noteOf(folder);
	};
	const plan: Plan = { go: [], stay: [], recent: [] };
	const stays = new Map<string, Plan["stay"][number]>();
	const stay = (path: string, why: string, it: Found) => {
		const own = stays.get(`${path} ${why}`) ?? { path, why, files: [] };
		own.files.push(it);
		stays.set(`${path} ${why}`, own);
	};
	const blends = await unknownBlends(
		root,
		[...found].filter((it) => it.endsWith(".blend")),
	);
	for (const file of [...found].sort()) {
		const { size, mtimeMs } = lstatSync(join(root, file), {
			throwIfNoEntry: false,
		}) ?? { size: 0, mtimeMs: 0 };
		const it = { file, bytes: size };
		const noted = noteOf(file);
		const lasts = lasting.find(([files]) => new Bun.Glob(files).match(file));
		if (noted) {
			if (!notes.has(noted)) {
				const text = await Bun.file(join(root, noted, NOTE)).text();
				notes.set(
					noted,
					text
						.trim()
						.split("\n")[0]!
						.replace(/^#+\s*/, ""),
				);
			}
			stay(noted, notes.get(noted)!, it);
		} else if (lasts) stay(reports, lasts[1], it);
		else if (blends.has(file)) stay(file, NO_BLEND, it);
		else if (!all && now - mtimeMs < DAY) plan.recent.push(it);
		else plan.go.push(it);
	}
	plan.stay = [...stays.values()];
	return plan;
}

/** Deletes files, and the folders that are empty without them. */
export function deleteAll(root: string, files: readonly Found[]) {
	const folders = new Set<string>();
	for (const { file } of files) {
		rmSync(join(root, file), { force: true });
		for (let it = dirname(file); it.includes(sep); it = dirname(it))
			folders.add(it);
	}
	// (The innermost first.)
	for (const it of [...folders].sort((a, b) => b.length - a.length))
		if (existsSync(join(root, it)) && !readdirSync(join(root, it)).length)
			rmdirSync(join(root, it));
}

const sum = (files: readonly Found[]) =>
	files.reduce((all, { bytes }) => all + bytes, 0);
const line = (files: readonly Found[], called: string) =>
	`${(sum(files) / 1e6).toFixed(1).padStart(9)} MB ${String(files.length).padStart(6)}個  ${called}`;

function told({ go, stay, recent }: Plan, done: boolean) {
	const folders = Map.groupBy(go, ({ file }) => {
		const parts = file.split(sep);
		return parts.slice(0, Math.min(2, parts.length)).join(sep);
	});
	const lines = [
		done ? "消した物" : "消える物",
		...[...folders]
			.toSorted(([, a], [, b]) => sum(b) - sum(a))
			.map(([name, files]) => line(files, name)),
		line(go, "計"),
	];
	if (stay.length)
		lines.push(
			"\n残す物",
			...stay.map(({ path, why, files }) => line(files, `${path}（${why}）`)),
		);
	if (recent.length)
		lines.push(
			"",
			line(recent, "24時間以内に書かれたので残す（--all を付けると消す）"),
		);
	if (!done && go.length)
		lines.push("\nまだ何も消していません。消すには --yes を付けます。");
	return lines.join("\n");
}

if (import.meta.main) {
	const { values, positionals } = parseArgs({
		args: process.argv.slice(2),
		allowPositionals: true,
		options: {
			yes: { type: "boolean" },
			all: { type: "boolean" },
			downloads: { type: "boolean" },
		},
	});
	const root = join(import.meta.dir, "..");
	const plan = await planOf(root, {
		only: positionals,
		all: values.all,
		fetched: values.downloads,
	});
	if (values.yes) deleteAll(root, plan.go);
	console.log(told(plan, !!values.yes));
}
