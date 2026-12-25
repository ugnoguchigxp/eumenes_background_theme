/** The page on which spells are tried out, in one file that opens without a server. */
import { join } from "node:path";

export async function spellPage() {
	const built = await Bun.build({
		entrypoints: [join(import.meta.dir, "page.ts")],
		target: "browser",
		minify: true,
	});
	const code = await built.outputs[0]!.text();
	const text = await Bun.file(join(import.meta.dir, "page.html")).text();
	return text.replace("/*code*/", () =>
		code.replaceAll("</script", "<\\/script"),
	);
}
if (import.meta.main) await Bun.write(process.argv[2]!, await spellPage());
