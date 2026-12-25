/**
 * Makes the page on which people are put together by hand: one file, to be opened as it is.
 *   bun scripts/people/creator.ts
 * It needs no server and asks nothing of anybody. It goes to verification-reports/people (not kept by git).
 */
import { join } from "node:path";
import { bundled } from "./studio";

const here = import.meta.dir;
const model = Bun.gzipSync(await Bun.file(join(here, "people.bin")).bytes(), {
	level: 9,
});
const code = await bundled("creator-page.ts");
const licence = `The people here are made with data of Google's GNM (https://github.com/google/gnm), changed: fewer corners,
rounded numbers, each eye moved as one with its lids, middling faces taken out of its generator. Its licence:

${await Bun.file(join(here, "GNM-LICENSE.txt")).text()}`;
const page = (await Bun.file(join(here, "creator.html")).text())
	.replace('id="licence">', () => `id="licence">\n${licence}`)
	.replace(
		'id="model">',
		() => `id="model">${Buffer.from(model).toString("base64")}`,
	)
	.replace(
		'id="code">',
		() => `id="code">${code.replaceAll("</script", "<\\/script")}`,
	);
const out = join(here, "../../verification-reports/people/creator.html");
await Bun.write(out, page);
console.log(out, (page.length / 1e6).toFixed(1), "MB");
