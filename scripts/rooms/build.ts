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

export async function roomPage(first: Preview = {}) {
	const built = await Bun.build({
		entrypoints: [join(import.meta.dir, "page.ts")],
		define: { ROOM_PREVIEW: JSON.stringify(first) },
		target: "browser",
		minify: true,
	});
	if (!built.success) throw new Error(built.logs.join("\n"));
	const code = await built.outputs[0]!.text();
	const text = await Bun.file(join(import.meta.dir, "page.html")).text();
	return text.replace("/*code*/", () =>
		code.replaceAll("</script", "<\\/script"),
	);
}
