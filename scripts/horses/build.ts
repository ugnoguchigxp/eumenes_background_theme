/** The page on which horses are tried out, in one file that opens without a server. */
import { join } from "node:path";

export async function horsePage() {
	const [built, text, style] = await Promise.all([
		Bun.build({
			entrypoints: [join(import.meta.dir, "trying.ts")],
			target: "browser",
			minify: true,
		}),
		Bun.file(join(import.meta.dir, "trying.html")).text(),
		Bun.file(join(import.meta.dir, "../trying/page.css")).text(),
	]);
	const all: Record<string, string> = {
		"/*style*/": style,
		"/*code*/": (await built.outputs[0]!.text()).replaceAll(
			"</script",
			"<\\/script",
		),
	};
	// (All at once: what is put in may have such a sign in it itself.)
	return text.replace(/\/\*\w+\*\//g, (sign) => all[sign] ?? sign);
}
