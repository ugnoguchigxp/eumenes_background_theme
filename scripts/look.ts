/**
 * Takes pictures of models as their files hold them, whatever part they are of, in one light.
 *   bun scripts/look.ts <part | part/name | file.glb>...
 * One sheet each: from all round, its lines, beside a grown person, and as it is some way off and from
 * afar. What is seen from behind is magenta. Of several models there is a sheet of them all besides. A
 * prop's pattern is the city's, whichever theme it is of. No server is needed. The sheets go to
 * verification-reports/models/look (not kept by git).
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { openStudio, packed, unpacked } from "./models/browser";
import { modelsOf } from "./models/files";

const models = modelsOf(process.argv.slice(2));
const out = join(import.meta.dir, "../verification-reports/models/look");
const size = models.length > 1 ? 320 : 480;
const studio = await openStudio();
const first: { part: string; picture: Buffer }[] = [];
/** How many of a name there have been: two files of one name, as before and after, each get their own sheet. */
const times = new Map<string, number>();
let failed = 0;
for (const { part, name, file } of models) {
	const bytes = new Uint8Array(await Bun.file(file).arrayBuffer());
	try {
		const { said, picture } = await studio.ask(
			"look",
			name,
			packed(bytes),
			size,
		);
		const called = join(part, name);
		const nth = (times.get(called) ?? 0) + 1;
		times.set(called, nth);
		const sheet = join(out, `${called}${nth > 1 ? `-${nth}` : ""}.webp`);
		mkdirSync(join(out, part), { recursive: true });
		await Bun.write(sheet, unpacked(picture));
		console.log(`${name}: ${said}, ${bytes.length} bytes\n  ${sheet}`);
		first.push({
			part,
			picture: await sharp(unpacked(picture))
				.extract({ left: 0, top: 0, width: size, height: size })
				.toBuffer(),
		});
	} catch (e) {
		failed++;
		console.error(`${name}: ${e instanceof Error ? e.message : String(e)}`);
	}
}
await studio.close();
for (const [part, own] of Map.groupBy(first, ({ part }) => part)) {
	if (own.length < 2) continue;
	const columns = Math.ceil(Math.sqrt(own.length * 1.6));
	const sheet = join(out, `${part || "files"}.webp`);
	await sharp({
		create: {
			width: columns * size,
			height: Math.ceil(own.length / columns) * size,
			channels: 3,
			background: "#c4c8cc",
		},
	})
		.composite(
			own.map(({ picture }, i) => ({
				input: picture,
				left: (i % columns) * size,
				top: Math.floor(i / columns) * size,
			})),
		)
		.webp({ quality: 80 })
		.toFile(sheet);
	console.log(sheet);
}
if (failed) process.exit(1);
