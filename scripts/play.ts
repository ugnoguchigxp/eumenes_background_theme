/**
 * Plays a work on a page, all in one file that opens without a server.
 *   bun scripts/play.ts                     the peach, in verification-reports/play/play.html (not kept by git)
 *   bun scripts/play.ts work.json out.html  another work, or one with faults: the page lists them
 * A work whose sounds are kept (./sound/samples, by the name of its file) is heard as well.
 */
import { basename, join } from "node:path";
import { pageOf } from "./play/build";
import { sampleOf } from "./sound/sample";

const root = join(import.meta.dir, "..");
const [
	from = join(import.meta.dir, "play/momotaro-river.json"),
	out = join(root, "verification-reports/play/play.html"),
] = process.argv.slice(2);

const track = await sampleOf(basename(from, ".json"));
await Bun.write(out, await pageOf(await Bun.file(from).json(), root, track));
console.log(out);
