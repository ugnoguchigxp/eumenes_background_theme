/** The page on which squares under the open sky are tried out, in one file that opens without a server. */
import { join } from "node:path";
import { carried } from "../play/worker";

export async function groundPage() {
	const root = join(import.meta.dir, "../..");
	const people = join(root, "scripts/people");
	const [built, text, style, licence, model] = await Promise.all([
		Bun.build({
			entrypoints: [join(import.meta.dir, "page.ts")],
			target: "browser",
			minify: true,
		}),
		Bun.file(join(import.meta.dir, "page.html")).text(),
		Bun.file(join(root, "scripts/trying/page.css")).text(),
		Bun.file(join(people, "GNM-LICENSE.txt")).text(),
		Bun.file(join(people, "people.bin")).bytes(),
	]);
	const code = await built.outputs[0]!.text();
	/** (No model of a prop stands on a square: they are left out by their names.) */
	const models = [...code.matchAll(/"\.\/assets\/([\w-]+\.glb)[?"]/g)].map(
		([, name]) => name!,
	);
	const all: Record<string, string> = {
		"<!--licence-->": `The people here are made with data of Google's GNM (https://github.com/google/gnm), changed. Its licence:\n\n${licence}`,
		"<!--model-->": Bun.gzipSync(model, { level: 9 }).toBase64(),
		"/*style*/": style,
		"/*worker*/": await carried(root, code, models),
		"/*code*/": code.replaceAll("</script", "<\\/script"),
	};
	// (All at once: what is put in may have such a sign in it itself.)
	return text.replace(/<!--\w+-->|\/\*\w+\*\//g, (sign) => all[sign] ?? sign);
}
