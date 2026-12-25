/**
 * Plays a work on a page, all in one file that opens without a server.
 *   bun scripts/play.ts                     the peach, in verification-reports/play/play.html (not kept by git)
 *   bun scripts/play.ts work.json out.html  another work, or one with faults: the page lists them
 * A work that says how it is heard is heard as well, with the sounds and voices that are kept (./sound/samples).
 */
import { join } from "node:path";
import { form } from "../src/play";
import { pageOf } from "./play/build";
import { trackFor } from "./sound/kept";

const root = join(import.meta.dir, "..");
const [
	from = join(import.meta.dir, "play/momotaro-river.json"),
	out = join(root, "verification-reports/play/play.html"),
] = process.argv.slice(2);

const work = await Bun.file(from).json();
// (One with faults has a page as well, which lists them.)
const { data } = form.safeParse(work);
const heard = data && (await trackFor(data, root));
// (Whose voices are only named, and not made yet, is shown as a silent work: feet alone are nothing to wait for.)
const track =
	heard &&
	(heard.voices.length ||
		heard.deeds.length ||
		Object.keys(heard.scenes).length)
		? heard
		: undefined;
await Bun.write(out, await pageOf(work, root, track));
console.log(out);
