/** The page to try floors on, as one HTML (../floor.ts). */
import { join } from "node:path";

export async function floorPage() {
	const built = await Bun.build({
		entrypoints: [join(import.meta.dir, "page.ts")],
		target: "browser",
		minify: true,
	});
	const code = await built.outputs[0]!.text();
	const page = await Bun.file(join(import.meta.dir, "page.html")).text();
	return page.replace("/*code*/", () =>
		code.replaceAll("</script", "<\\/script"),
	);
}
