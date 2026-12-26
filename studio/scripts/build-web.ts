import { rename } from "node:fs/promises";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import tailwind from "bun-plugin-tailwind";
import { buildWithNeighbours, workers } from "../shared/making/build";

export async function buildWeb(
	outdir: string,
	development = false,
	inputs?: Set<string>,
) {
	const { outputs } = await buildWithNeighbours(
		{
			entrypoints: [join(import.meta.dir, "../web/index.html")],
			outdir,
			target: "browser",
			development,
			env: "disable",
			minify: !development,
			sourcemap: development ? "linked" : "none",
			splitting: true,
			publicPath: "/",
			naming: {
				entry: "assets/[name]-[hash].[ext]",
				chunk: "assets/[name]-[hash].[ext]",
				asset: "assets/[name]-[hash].[ext]",
			},
			plugins: [tailwind],
		},
		development ? workers : undefined,
		inputs,
	);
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
