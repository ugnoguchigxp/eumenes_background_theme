/**
 * The trees are grown on threads of their own (../../src/parts/trees/stock.ts), whose script a page that is one file
 * cannot fetch. This is a script to run before the page's own: from then on the thread is made of what the page has
 * with it.
 */
import { join } from "node:path";

/** `root` is the folder of this repository. */
export async function treeWorker(root: string) {
	const built = await Bun.build({
		entrypoints: [join(root, "src/parts/trees/tree-worker.ts")],
		target: "browser",
		format: "iife",
		minify: true,
	});
	const code = JSON.stringify(await built.outputs[0]!.text()).replaceAll(
		"<",
		"\\u003c",
	);
	return `(() => {
	const Own = Worker;
	const trees = URL.createObjectURL(new Blob([${code}], { type: "text/javascript" }));
	window.Worker = class extends Own {
		constructor(from, how) {
			// (A module of its own may not be read from there in a page without a server.)
			if (String(from).includes("tree-worker")) super(trees);
			else super(from, how);
		}
	};
})();`;
}
