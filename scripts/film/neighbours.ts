import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, extname, join, resolve } from "node:path";
import type { BuildConfig, BunPlugin } from "bun";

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
): BunPlugin {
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
	config: BuildConfig & { outdir: string },
) {
	const { outdir, plugins = [] } = config;
	const file = (path: string) =>
		placed(outdir, path, readFileSync(path), extname(path));
	const build = async (
		of: BuildConfig,
		addressOf: (path: string) => string | Promise<string>,
	) => Bun.build({ ...of, plugins: [...plugins, neighbours(addressOf)] });

	// The workers come first, for their addresses hang on what is in them: a build that is thrown away finds them.
	const workers = new Map<string, string>();
	await build({ ...config, outdir: undefined }, (path) => {
		if (script.test(path)) workers.set(path, "");
		return "/";
	});
	for (const path of workers.keys()) {
		const { outputs } = await build(
			{ ...config, entrypoints: [path], outdir: undefined, splitting: false },
			(beside) => {
				if (script.test(beside))
					throw new Error(`${path} starts a worker itself: ${beside}`);
				return file(beside);
			},
		);
		const text = await outputs[0]!.text();
		checked(path, text);
		workers.set(path, await placed(outdir, path, text, ".js"));
	}
	const made = await build(config, (path) => workers.get(path) ?? file(path));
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
