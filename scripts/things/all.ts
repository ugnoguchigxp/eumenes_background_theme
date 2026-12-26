/** All the things there are: those that the package has an entry for. */
import { join } from "node:path";
import manifest from "../../package.json";
import { endsOf } from "../../src/algorithms/values";
import type { Making } from "../../src/things/kit/thing";

const root = join(import.meta.dir, "../..");
const entry = "./things/";
export const thingNames = Object.keys(manifest.exports)
	.filter((name) => name.startsWith(entry))
	.map((name) => name.slice(entry.length));

/** The one that is called so: its file has one thing in it, by that name. */
export async function thingOf(name: string): Promise<Making> {
	if (!thingNames.includes(name))
		throw new Error(
			`no such thing: ${name}; there are ${thingNames.join(", ")}`,
		);
	const own =
		manifest.exports[`${entry}${name}` as keyof typeof manifest.exports];
	const file = (await import(join(root, own as string))) as Record<
		string,
		Making
	>;
	return file[name]!;
}

/** One way to ask for a thing, all of its values at once: most of them are at an end of what they may be. */
export const anyOf = ({ values }: Making, chance: () => number) =>
	Object.fromEntries(
		Object.entries(values).map(([name, own]) => {
			if (!("least" in own)) {
				const all = endsOf(own);
				return [name, all[Math.floor(chance() * all.length)]!];
			}
			const t = Math.min(1, Math.max(0, chance() * 3 - 1));
			const near = own.least + (own.most - own.least) * t;
			return [name, own.whole ? Math.round(near) : near];
		}),
	);
