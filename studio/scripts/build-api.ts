import { join } from "node:path";

const server = join(import.meta.dir, "../api/app/server.ts");

/** Bundles the API as the development server runs it: into one file of `outdir`, named after the entry. */
export function buildApi(outdir: string, entry = server) {
	return Bun.build({
		entrypoints: [entry],
		outdir,
		target: "bun",
		packages: "external",
		metafile: true,
		absPaths: ["metafile"],
		sourcemap: "inline",
	});
}
