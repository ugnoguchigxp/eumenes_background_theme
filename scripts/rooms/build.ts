/** The page on which rooms are tried out, in one file that opens without a server. */
import { join } from "node:path";
import type { Hour } from "../../src/play";
import type { Asked } from "./bench";

export type Preview = {
	values?: Asked;
	seed?: number;
	hour?: Hour;
	close?: boolean;
};

/** A page out of what runs on it and what it is written in; `defined`: names that stand for values there. */
export async function pageOf(
	entry: string,
	defined: Readonly<Record<string, unknown>>,
	words: (page: string) => string = (page) => page,
) {
	const built = await Bun.build({
		entrypoints: [entry],
		define: Object.fromEntries(
			Object.entries(defined).map(([name, own]) => [name, JSON.stringify(own)]),
		),
		target: "browser",
		minify: true,
	});
	if (!built.success) throw new Error(built.logs.join("\n"));
	const code = await built.outputs[0]!.text();
	const text = words(await Bun.file(join(import.meta.dir, "page.html")).text());
	return text.replace("/*code*/", () =>
		code.replaceAll("</script", "<\\/script"),
	);
}
export const roomPage = (first: Preview = {}) =>
	pageOf(join(import.meta.dir, "page.ts"), { ROOM_PREVIEW: first });
