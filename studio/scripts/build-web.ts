import { rename } from "node:fs/promises";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import tailwind from "bun-plugin-tailwind";
import { buildWithNeighbours } from "./neighbours";

export async function buildWeb(outdir: string, development = false) {
	const { outputs } = await buildWithNeighbours({
		entrypoints: [join(import.meta.dir, "../web/index.html")],
		outdir,
		target: "browser",
		development,
		env: "disable",
		minify: !development,
		sourcemap: development ? "inline" : "none",
		splitting: true,
		publicPath: "/",
		naming: {
			entry: "assets/[name]-[hash].[ext]",
			chunk: "assets/[name]-[hash].[ext]",
			asset: "assets/[name]-[hash].[ext]",
		},
		plugins: [tailwind],
	});
	const index = outputs.find((output) => output.path.endsWith(".html"));
	if (!index) throw new Error("The web build did not produce index.html.");

	// Publish the HTML after its hashed assets are available.
	await rename(index.path, resolve(outdir, "index.html"));
}

if (import.meta.main) {
	const { values } = parseArgs({
		options: { outDir: { type: "string", default: "dist-web" } },
	});
	await buildWeb(resolve(values.outDir));
	console.log(`Built web assets in ${values.outDir}`);
}
