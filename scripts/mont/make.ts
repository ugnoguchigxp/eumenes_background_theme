/**
 * Mont-Saint-Michel, from what the survey of France has measured (./sources.ts) and Corroyer's plan of 1877.
 *   bun scripts/mont/make.ts          fetches what is not there yet, builds the island in Blender (./build.py), packs it
 *                                     (./pack.ts), lays it beside the survey (./check.ts) and gives it to the theme
 *   bun scripts/mont/make.ts sketch   only puts it up in Blender, without its light
 *   bun scripts/mont/make.ts pack     packs again what was built before
 *   bun scripts/mont/make.ts check    lays the theme's own beside the survey
 *   bun scripts/mont/make.ts tune     says where the sides of the abbey's pieces would lie better (./tune.py)
 *   bun scripts/mont/make.ts page     makes a page that shows the theme, all in one file that opens without a server:
 *                                     verification-reports/mont/mont.html
 * What is made on the way lies in verification-reports/mont/work, which git does not keep.
 */
import { copyFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { buildProps } from "../workshop";
import { checked } from "./check";
import { packed } from "./pack";
import { fetchSources } from "./sources";

const work = join(import.meta.dir, "../../verification-reports/mont/work");
const assets = join(import.meta.dir, "../../src/themes/mont/assets");
const assetOf = (name: string) => join(assets, `${name}.glb.gz`);
/** In the order in which they are read. */
const names = ["island", "street", "rooms"] as const;
/** The most that all files of the theme may weigh, and the first of them: bytes (../../spec/mont-saint-michel-2026-12-24.md). */
const [ALL, FIRST] = [1_900_000, 600_000];
const json = (name: string) => Bun.file(join(work, name)).json();
/** `survey.json`, which says what stands where, is written as the island is built. */
async function checkedAt(file: Uint8Array) {
	if (!(await Bun.file(join(work, "survey.json")).exists()))
		throw new Error(
			"There is no survey.json yet: bun scripts/mont/make.ts makes it.",
		);
	return checked(file, await json("survey.json"), join(work, "off.webp"));
}

const inBlender = async (script: string, ...more: string[]) =>
	console.log(
		(await buildProps(join(import.meta.dir, script), work, ...more)).join("\n"),
	);

/** A script and all it needs, as it may stand inside a page. */
async function bundled(path: string) {
	const built = await Bun.build({
		entrypoints: [join(import.meta.dir, path)],
		target: "browser",
		minify: true,
	});
	return (await built.outputs[0]!.text()).replaceAll("</script", "<\\/script");
}
async function page() {
	const [frame, code, worker, ...files] = await Promise.all([
		Bun.file(join(import.meta.dir, "page.html")).text(),
		bundled("page.ts"),
		bundled("../../src/parts/trees/tree-worker.ts"),
		...names.map((name) => Bun.file(assetOf(name)).bytes()),
	]);
	const out = join(work, "../mont.html");
	await Bun.write(
		out,
		frame
			.replace("<!--files-->", () =>
				files
					.map(
						(file, k) =>
							`<script type="text/plain" id="${names[k]}">${Buffer.from(file).toString("base64")}</script>`,
					)
					.join("\n"),
			)
			.replace("/*worker*/", () => worker)
			.replace("/*code*/", () => code),
	);
	console.log(out);
}

async function pack() {
	const measured = await json("island.json");
	const files = await Promise.all(
		names.map(
			async (name) =>
				[
					name,
					await packed(
						await Bun.file(join(work, `${name}.glb`)).bytes(),
						name === "island" ? measured : undefined,
					),
				] as const,
		),
	);
	await checkedAt(files[0]![1]);
	// (Servers seldom pack a GLB by themselves; the theme undoes it, src/themes/mont/load.ts.)
	const gzipped = files.map(([, file]) =>
		Bun.gzipSync(Uint8Array.from(file), { library: "libdeflate", level: 12 }),
	);
	const sizes = gzipped.map((file) => file.length);
	const sum = sizes.reduce((a, b) => a + b);
	console.log(
		files.map(([name], k) => `${name} ${sizes[k]} bytes`).join(", "),
		`together ${sum}`,
	);
	if (sum > ALL || sizes[0]! > FIRST)
		throw new Error(
			`They may weigh ${ALL} bytes together, and the first ${FIRST}: the theme keeps what it has.`,
		);
	await Promise.all(
		names.map((name, k) => Bun.write(assetOf(name), gzipped[k]!)),
	);
	copyFileSync(
		join(work, "island.blend"),
		join(import.meta.dir, "island.blend"),
	);
}

mkdirSync(work, { recursive: true });
const [what = "make"] = process.argv.slice(2);
if (what === "page") await page();
else {
	await fetchSources();
	if (what === "make") {
		await inBlender("build.py");
		await pack();
	} else if (what === "pack") await pack();
	else if (what === "check")
		await checkedAt(Bun.gunzipSync(await Bun.file(assetOf("island")).bytes()));
	else if (what === "tune") await inBlender("tune.py");
	else if (what === "sketch") await inBlender("build.py", "--sketch");
	else throw new Error("what is to be done: sketch, pack, check, tune or page");
}
