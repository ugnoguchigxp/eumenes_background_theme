import {
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { join, relative } from "node:path";
import { repositoryRoot } from "../shared/root";

// The bundler and Tailwind also read files outside the module graph.
const extra = [
	"browser/files.js",
	"scripts/film/neighbours.ts",
	"studio/{api,shared,scripts,web}/**/*",
	"{package.json,bun.lock,bunfig.toml,tsconfig.json}",
	"studio/{package.json,bun.lock,bunfig.toml,tsconfig.json}",
];
const outputs = ["server.js", "web/**/*"];

function listed(root: string, patterns: string[]) {
	return patterns.flatMap((pattern) => [
		...new Bun.Glob(pattern).scanSync({ cwd: root, followSymlinks: true }),
	]);
}

/** Detect edits and replacements without reading the models. A change during a build makes it ineligible. */
function stamp(root: string, files: string[], since?: bigint) {
	const hash = new Bun.CryptoHasher("sha256");
	hash.update(
		JSON.stringify([
			Bun.revision,
			process.platform,
			process.arch,
			process.env.NODE_ENV,
		]),
	);
	for (const path of [...new Set(files)].sort()) {
		const file = statSync(join(root, path), {
			bigint: true,
			throwIfNoEntry: false,
		});
		if (!file || (since !== undefined && file.ctimeNs > since)) return;
		const { size, ino, mtimeNs, ctimeNs } = file;
		hash.update(`${path}\0${size}:${ino}:${mtimeNs}:${ctimeNs}\n`);
	}
	return hash.digest("hex");
}

const mark = (build: string) => join(build, ".ready");
function matches(root: string, build: string, other: string[]) {
	try {
		const { files, key, assets } = JSON.parse(
			readFileSync(mark(build), "utf8"),
		);
		return (
			typeof key === "string" &&
			typeof assets === "string" &&
			Array.isArray(files) &&
			files.every((v: unknown) => typeof v === "string") &&
			key === stamp(root, [...other, ...files]) &&
			assets === stamp(build, listed(build, outputs))
		);
	} catch {
		// An interrupted write or a missing marker is a cache miss.
		return false;
	}
}

async function prepare(
	root: string,
	build: string,
	other: string[],
	make: (build: string, inputs: Set<string>) => Promise<void>,
) {
	// Use the filesystem's clock, just before any input can be read.
	const since = statSync(build, { bigint: true }).ctimeNs;
	const inputs = new Set<string>();
	await make(build, inputs);
	const files = Array.from(inputs, (path) => relative(root, path));
	const key = stamp(root, [...other, ...files], since);
	const assets = stamp(build, listed(build, outputs));
	if (key && assets) return JSON.stringify({ files, key, assets });
}

/** Called under the development launcher's exclusive lock for this checkout. */
export async function launchDevBuild(
	studio: string,
	reuse: boolean,
	make: (build: string, inputs: Set<string>) => Promise<void>,
	start: (build: string) => Promise<void>,
) {
	const root = repositoryRoot(studio);
	const cache = join(studio, "dist", "dev-cache");
	mkdirSync(cache, { recursive: true, mode: 0o700 });
	const previous = readdirSync(cache, { withFileTypes: true })
		.filter((entry) => entry.isDirectory() && entry.name.startsWith("build-"))
		.map((entry) => join(cache, entry.name));
	const other = listed(root, extra);
	const cached = reuse && previous.find((path) => matches(root, path, other));
	const build = cached || mkdtempSync(join(cache, "build-"));
	let ready: string | undefined;
	try {
		if (cached) console.log("Reusing the previous Studio build.");
		else ready = await prepare(root, build, other, make);
		await start(build);
	} catch (error) {
		if (!cached) rmSync(build, { recursive: true, force: true });
		throw error;
	}
	// Publish only after server_started. A cache write failure must not tear down a live server.
	try {
		if (ready) writeFileSync(mark(build), ready);
		for (const old of previous)
			if (old !== build) rmSync(old, { recursive: true, force: true });
	} catch (error) {
		console.warn("Could not update the Studio build cache.", error);
	}
	return build;
}
