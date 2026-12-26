/** The page on which stations are tried out, in one file that opens without a server. */
import { join } from "node:path";
import { carried } from "../play/worker";

export async function stationPage() {
	const root = join(import.meta.dir, "../..");
	const [built, text, style] = await Promise.all([
		Bun.build({
			entrypoints: [join(import.meta.dir, "page.ts")],
			target: "browser",
			minify: true,
		}),
		Bun.file(join(import.meta.dir, "page.html")).text(),
		Bun.file(join(root, "scripts/trying/page.css")).text(),
	]);
	const code = await built.outputs[0]!.text();
	const all: Record<string, string> = {
		"/*style*/": style,
		"/*worker*/": await carried(root, code),
		"/*code*/": code.replaceAll("</script", "<\\/script"),
	};
	return text.replace(/\/\*\w+\*\//g, (sign) => all[sign] ?? sign);
}
