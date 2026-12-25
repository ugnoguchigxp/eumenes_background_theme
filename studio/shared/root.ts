import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

const isRoot = (folder: string) => {
	const manifest = join(folder, "package.json");
	return (
		existsSync(manifest) &&
		JSON.parse(readFileSync(manifest, "utf8")).name === "@eumenes/backdrops"
	);
};

/**
 * The folder of the whole repository, above `studio/`. Whoever needs a file from outside the studio while it runs asks
 * here: the development server runs the API as one file in `studio/dist/`, where `import.meta.dir` is not the source's
 * own folder. It is looked for upwards, so it is right in both places.
 */
export function repositoryRoot(from = import.meta.dir) {
	for (let folder = from; ; folder = dirname(folder)) {
		if (isRoot(folder)) return folder;
		if (folder === dirname(folder))
			throw new Error(`The repository is not above ${from}`);
	}
}
