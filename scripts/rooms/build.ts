/** The page on which rooms are tried out, in one file that opens without a server. */
import { join } from "node:path";

export async function roomPage() {
	const built = await Bun.build({
		entrypoints: [join(import.meta.dir, "page.ts")],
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
