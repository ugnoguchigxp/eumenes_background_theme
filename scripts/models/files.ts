/** The models a command line names. */
import { existsSync, readdirSync } from "node:fs";
import { basename, join, resolve } from "node:path";

/** The parts whose props are drawn by the city's shader, or were made for it: ../bake.ts writes them for any program. */
export const patterned = ["town", "steamtown", "ringtown", "craft", "hangar"];
const parts = join(import.meta.dir, "../../src/parts");
const assetsOf = (part: string) => join(parts, part, "assets");
export type Model = { part: string; name: string; file: string };

/** `part` for all that it has, `part/name` for one of them, or the way to any other GLB. */
export function modelsOf(named: readonly string[]): Model[] {
	if (!named.length) throw new Error("name a part, part/name or file.glb");
	return named.flatMap((what) => {
		if (what.endsWith(".glb")) {
			const file = resolve(what);
			return [{ part: "", name: basename(what, ".glb"), file }];
		}
		const [part, name] = what.split("/") as [string, string?];
		if (!existsSync(assetsOf(part))) throw new Error(`no such part: ${part}`);
		const files = readdirSync(assetsOf(part)).filter((file) =>
			name === undefined ? file.endsWith(".glb") : file === `${name}.glb`,
		);
		if (!files.length) throw new Error(`no such model: ${what}`);
		return files.map((file) => ({
			part,
			name: basename(file, ".glb"),
			file: join(assetsOf(part), file),
		}));
	});
}
