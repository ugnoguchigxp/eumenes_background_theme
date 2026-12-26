/** Fetches a font from what Google Fonts has, as it was on the day that it was chosen. */
import { join } from "node:path";

const from =
	"https://raw.githubusercontent.com/google/fonts/ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9/ofl";

/** The font at `path`, kept in the folder `out` once it is there; `sum` is what SHA-256 makes of it. */
export async function fetchedFont(
	path: string,
	sum: string,
	out: string,
): Promise<ArrayBuffer> {
	const place = join(out, path);
	const isHere = await Bun.file(place).exists();
	const answer = isHere ? undefined : await fetch(`${from}/${path}`);
	if (answer && !answer.ok) throw new Error(`${path}: ${answer.status}`);
	const bytes = await (answer ?? Bun.file(place)).arrayBuffer();
	const own = new Bun.CryptoHasher("sha256").update(bytes).digest("hex");
	if (own !== sum) throw new Error(`${path} is another file than it was`);
	if (answer) await Bun.write(place, bytes);
	return bytes;
}
