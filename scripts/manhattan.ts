/**
 * Manhattan as it stood in 2016.
 *   bun scripts/manhattan.ts data    makes the island's file (src/parts/manhattan/assets/manhattan.bin) of what the city
 *                                    and the census have measured, which is fetched if it is not there yet: 90 MB
 *   bun scripts/manhattan.ts page    makes a page that shows it, all in one file that opens without a server:
 *                                    verification-reports/manhattan/manhattan.html (not kept by git)
 */
import { join } from "node:path";
import { packed } from "./manhattan/pack";

const root = join(import.meta.dir, "..");
const data = join(root, "src/parts/manhattan/assets/manhattan.bin");

async function page() {
	const built = await Bun.build({
		entrypoints: [join(import.meta.dir, "manhattan/page.ts")],
		target: "browser",
		minify: true,
	});
	const code = (await built.outputs[0]!.text()).replaceAll(
		"</script",
		"<\\/script",
	);
	const city = Buffer.from(
		Bun.gzipSync(await Bun.file(data).bytes(), { level: 9 }),
	).toString("base64");
	const frame = await Bun.file(
		join(import.meta.dir, "manhattan/page.html"),
	).text();
	const out = join(root, "verification-reports/manhattan/manhattan.html");
	await Bun.write(
		out,
		frame.replace("<!--city-->", () => city).replace("/*code*/", () => code),
	);
	console.log(out);
}

const [what] = process.argv.slice(2);
if (what === "data") {
	const bytes = await packed();
	await Bun.write(data, bytes);
	console.log(`${data}: ${(bytes.length / 1e6).toFixed(1)} MB`);
} else if (what === "page") await page();
else throw new Error("what is to be made: data or page");
