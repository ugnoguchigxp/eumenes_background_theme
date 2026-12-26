import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, extname, join, resolve } from "node:path";

/** `new URL("./scene.glb", import.meta.url)`, as a source writes the address of a file beside it. */
const neighbour =
	/new URL\(\s*["'](\.{1,2}\/[^"'?]+)(?:\?[\w-]+)?["'],\s*import\.meta\.url,?\s*\)/g;
/** Any address that is still told from where the source lay. */
const left = /new URL\([^;]{0,300}?import\.meta\.url/;
const script = /\.[cm]?[jt]sx?$/;

/** Writes a file among the assets, under a name that changes with what is in it. Returns its address. */
async function placed(
	outdir: string,
	path: string,
	bytes: Uint8Array | string,
	extension: string,
) {
	const hash = Bun.hash(bytes).toString(36);
	const name = `${basename(path, extname(path))}-${hash}${extension}`;
	await Bun.write(join(outdir, "assets", name), bytes);
	return `/assets/${name}`;
}

/** Puts the address that `addressOf` gives in place of each neighbour's, wherever the source lies but in a package. */
function neighbours(
	addressOf: (path: string) => string | Promise<string>,
): Bun.BunPlugin {
	return {
		name: "neighbours",
		setup(build) {
			build.onLoad({ filter: /\.[jt]sx?$/ }, async ({ path }) => {
				if (path.includes("/node_modules/")) return;
				const text = await Bun.file(path).text();
				if (!text.includes("import.meta.url")) return;
				const addresses = new Map<string, string>();
				for (const [, name] of text.matchAll(neighbour)) {
					const file = resolve(dirname(path), name!);
					if (!existsSync(file))
						throw new Error(`${path} names ${name}, which is not there`);
					addresses.set(name!, await addressOf(file));
				}
				const contents = text.replace(
					neighbour,
					(_, name: string) =>
						`new URL(${JSON.stringify(addresses.get(name))}, location.origin)`,
				);
				return {
					contents,
					loader: extname(path).slice(1) as "ts" | "tsx" | "js" | "jsx",
				};
			});
		},
	};
}

/**
 * Bun.build answers "success" and leaves the file out for `new URL("./x.glb", import.meta.url)`, and for a worker
 * started that way (1.5.0). This writes those files too, workers built, and puts their addresses in the source. It
 * fails when an address is left that would lead nowhere.
 */
export async function buildWithNeighbours(
	config: Bun.BuildConfig & { outdir: string },
	workerEntries?: readonly string[],
	inputs?: Set<string>,
) {
	const { outdir, plugins = [] } = config;
	const file = (path: string) => {
		// The plugin copies this asset itself, so it is absent from Bun's metafile.
		inputs?.add(path);
		return placed(outdir, path, readFileSync(path), extname(path));
	};
	const build = async (
		of: Bun.BuildConfig,
		addressOf: (path: string) => string | Promise<string>,
	) => {
		const result = await Bun.build({
			...of,
			...(inputs && { metafile: true, absPaths: ["metafile"] as const }),
			plugins: [...plugins, neighbours(addressOf)],
		});
		if (inputs)
			for (const path of Object.keys(result.metafile!.inputs)) inputs.add(path);
		return result;
	};

	// A caller that knows the workers can skip the discovery build of the whole page.
	const paths = new Set(workerEntries);
	if (!workerEntries)
		await build({ ...config, outdir: undefined }, (path) => {
			if (script.test(path)) paths.add(path);
			return "/";
		});
	const workers = new Map<string, string>();
	for (const path of paths) {
		const { outputs } = await build(
			{
				...config,
				entrypoints: [path],
				outdir: undefined,
				splitting: false,
				// A worker is written as a single file under its content hash.
				sourcemap: config.sourcemap === "linked" ? "inline" : config.sourcemap,
			},
			(beside) => {
				if (script.test(beside))
					throw new Error(`${path} starts a worker itself: ${beside}`);
				return file(beside);
			},
		);
		const text = await outputs[0]!.text();
		checked(path, text);
		workers.set(path, text);
	}
	const made = await build(config, (path) => {
		if (!script.test(path)) return file(path);
		const worker = workers.get(path);
		if (worker === undefined)
			throw new Error(`Worker missing from the build list: ${path}`);
		return placed(outdir, path, worker, ".js");
	});
	for (const output of made.outputs)
		if (output.path.endsWith(".js")) checked(output.path, await output.text());
	return made;
}

function checked(path: string, text: string) {
	const [found] = left.exec(text) ?? [];
	if (found)
		throw new Error(
			`${path} was built with an address that leads nowhere: ${found}). Write it new URL("./file", import.meta.url).`,
		);
}
