/**
 * What a page that is one file cannot fetch: the scripts of the threads that trees and mountains are made on, and the
 * models that stand on a stage. This is a script to run before the page's own: from then on both are made of what the
 * page has with it.
 */
import { join } from "node:path";
import {
	packLetters,
	readLetters,
	signsIn,
} from "../../src/algorithms/writing";

/**
 * All that `code`, a page's own script, asks for by name, but for models that it has no use for: `without` has their
 * names. Of the letters that boards are written with it has those that are in `words`. `root` is the folder of this
 * repository.
 */
export async function carried(
	root: string,
	code: string,
	without: readonly string[] = [],
	words = "",
): Promise<string> {
	const src = join(root, "src");
	const named = (sign: RegExp) => [
		...new Set([...code.matchAll(sign)].map(([, name]) => name!)),
	];
	/** The one file of that name among the parts and the props. */
	const find = async (name: string) => {
		const found = await Array.fromAsync(
			new Bun.Glob(`{parts,props}/**/${name}`).scan(src),
		);
		if (found.length !== 1)
			throw new Error(`${found.length} files are called ${name}`);
		return join(src, found[0]!);
	};
	const threads = named(/"\.\/([\w-]+-worker)\.ts"/g).map(async (name) => {
		const built = await Bun.build({
			entrypoints: [await find(`${name}.ts`)],
			target: "browser",
			format: "iife",
			minify: true,
		});
		return [name, await built.outputs[0]!.text()] as const;
	});
	const models = named(/"\.\/assets\/([\w-]+\.glb)[?"]/g)
		.filter((name) => !without.includes(name))
		.map(
			async (name) =>
				[name, (await Bun.file(await find(name)).bytes()).toBase64()] as const,
		);
	const letters = (words ? named(/"\.\/assets\/([\w-]+\.bin)[?"]/g) : []).map(
		async (name) => {
			const all = readLetters(await Bun.file(await find(name)).bytes());
			const signs = new Set(signsIn(words));
			const own = new Map([...all].filter(([sign]) => signs.has(sign)));
			return [name, packLetters(own).toBase64()] as const;
		},
	);
	const [scripts, files] = (
		await Promise.all([
			Promise.all(threads),
			Promise.all([...models, ...letters]),
		])
	).map((all) =>
		JSON.stringify(Object.fromEntries(all)).replaceAll("<", "\\u003c"),
	);
	return `(() => {
	const nameOf = (from) => String(from).split(/[?#]/)[0].split("/").pop();
	const threads = Object.entries(${scripts}).map(([name, code]) => [
		name + ".ts",
		URL.createObjectURL(new Blob([code], { type: "text/javascript" })),
	]);
	const scripts = new Map(threads);
	const models = new Map(Object.entries(${files}));
	const Own = Worker;
	window.Worker = class extends Own {
		constructor(from, how) {
			const own = scripts.get(nameOf(from));
			// (A module of its own may not be read from there in a page without a server.)
			if (own) super(own);
			else super(from, how);
		}
	};
	const fetched = fetch;
	window.fetch = async (from, how) => {
		const own = models.get(nameOf(from?.url ?? from));
		if (own === undefined) return fetched(from, how);
		const bytes = Uint8Array.from(atob(own), (sign) => sign.charCodeAt(0));
		return new Response(bytes, { headers: { "content-type": "model/gltf-binary" } });
	};
})();`;
}
