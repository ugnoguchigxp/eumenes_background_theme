import { join } from "node:path";
import { createContext, runInContext } from "node:vm";
import { expect } from "bun:test";

const src = join(import.meta.dirname, "../src");
export const folder = join(src, "algorithms");

/** An algorithm's entry, or any other file of `src`, read where there is no page, no worker, no console: what is not in the language is not there. */
export async function aloneOf<T>(name: string) {
	const built = await Bun.build({
		entrypoints: [
			name.endsWith(".ts") ? join(src, name) : join(folder, name, "index.ts"),
		],
		format: "cjs",
		minify: true,
	});
	expect(built.success).toBe(true);
	const code = await built.outputs[0]!.text();
	const bare = createContext({ module: { exports: {} } });
	runInContext(`(function (exports, module) {${code}\n})({}, module)`, bare);
	return (bare.module as { exports: T }).exports;
}
