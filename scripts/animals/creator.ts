/** Bundles the single-file offline creator HTML to `verification-reports/animals/creator.html`. */
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { bundled, DEFAULT_ANIMALS_BIN } from "./studio";

export async function runCreator(
	binPath = DEFAULT_ANIMALS_BIN,
	outPath = "verification-reports/animals/creator.html",
) {
	const model = Bun.gzipSync(await Bun.file(binPath).bytes(), { level: 9 });
	const code = await bundled("creator-page.ts");
	const html = (await Bun.file(join(import.meta.dir, "creator.html")).text())
		.replace(
			'id="model">',
			() => `id="model">${Buffer.from(model).toString("base64")}`,
		)
		.replace(
			'id="code">',
			() => `id="code">${code.replaceAll("</script", "<\\/script")}`,
		);
	mkdirSync(dirname(outPath), { recursive: true });
	await Bun.write(outPath, html);
	console.log(`Wrote ${outPath}: ${(html.length / 1e6).toFixed(2)} MB`);
}
