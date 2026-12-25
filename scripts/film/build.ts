import { join, relative, resolve, dirname, extname, sep } from "node:path";
import { mkdtempSync, rmSync, readdirSync, realpathSync } from "node:fs";
import { buildWithNeighbours } from "./neighbours";
export const root = resolve(import.meta.dir, "../..");
export const reports = join(root, "verification-reports/film");
export function source(path: string, base = root) {
	const actual = realpathSync(resolve(base, path));
	const rel = relative(root, actual);
	if (
		rel.startsWith(".." + sep) ||
		rel.startsWith("studio/") ||
		![".ts", ".json"].includes(extname(actual))
	)
		throw new Error(`制作元の TS か台本の JSON を選んでください。${path}`);
	return actual;
}
const ref = (from: string, file: string) =>
	JSON.stringify("./" + relative(from, file));
async function legacy(path: string, dir: string) {
	const { form } = await import("../../src/play");
	const { linesOf } = await import("../../src/player/track");
	const { trackFor } = await import("../sound/kept");
	const work = form.parse(await Bun.file(path).json());
	const track = await trackFor(work, root);
	const missing = linesOf(work).filter(
		(l) => !track?.voices.some((s) => s.event === l.event),
	);
	if (missing.length)
		throw new Error(
			`音声がありません。${missing.map((l) => l.event).join(", ")}。音源を用意するか、無音の台本を指定してください。`,
		);
	return `import {play} from ${ref(dir, join(root, "film/play.ts"))}
 const entry={default:await play(${JSON.stringify(work)},${JSON.stringify(track)})}`;
}
export async function bundle(file: string, workdir: string) {
	const dir = mkdtempSync(join(workdir, "source-"));
	const outdir = join(dir, "out");
	const loader = file.endsWith(".json")
		? await legacy(file, dir)
		: `import * as entry from ${ref(dir, file)}`;
	const sourceFile = join(dir, "entry.ts");
	await Bun.write(
		sourceFile,
		`import {page} from ${ref(dir, join(import.meta.dir, "page.ts"))}
 ${loader}
 window.film=page(entry)`,
	);
	await buildWithNeighbours({
		entrypoints: [sourceFile],
		target: "browser",
		outdir,
		minify: true,
	});
	const files = new Map<string, string>();
	const hash = new Bun.CryptoHasher("sha256");
	for (const name of readdirSync(outdir, {
		recursive: true,
		encoding: "utf8",
	}).sort()) {
		const path = join(outdir, name);
		const asset = Bun.file(path);
		if (!(await asset.exists())) continue;
		files.set("/" + name, path);
		hash
			.update(name)
			.update(String(asset.size))
			.update(await asset.bytes());
	}
	return {
		files,
		hash: hash.digest("hex"),
		dispose: () => rmSync(dir, { recursive: true, force: true }),
	};
}
export const nextSource = (parent: string, file: string) =>
	source(file, dirname(parent));
