/** The page on which stations are tried out, in one file that opens without a server. */
import { join } from "node:path";
import { readLetters } from "../../src/algorithms/writing";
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
	// (Whoever tries them out writes on their signs whatever they like.)
	const letters = Bun.file(join(root, "src/parts/writing/assets/neat.bin"));
	const signs = [...readLetters(await letters.bytes()).keys()].join("");
	const all: Record<string, string> = {
		"/*style*/": style,
		"/*worker*/": await carried(root, code, [], signs),
		"/*code*/": code.replaceAll("</script", "<\\/script"),
	};
	return text.replace(/\/\*\w+\*\//g, (sign) => all[sign] ?? sign);
}
