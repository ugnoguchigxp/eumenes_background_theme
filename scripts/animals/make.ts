/** CLI subcommand implementation for exporting one animal as a GLB file. */
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import type { AskedAnimal } from "./asked";
import { DEFAULT_ANIMALS_BIN, openAnimalStudio } from "./studio";
import { understood } from "./understood";

export async function runMake(opts: {
	species?: string;
	seed?: number;
	json?: string;
	out?: string;
	plain?: boolean;
	bin?: string;
}) {
	if (!opts.out) throw new Error("--out is required");
	let asked: AskedAnimal = opts.json
		? understood(await Bun.file(opts.json).json())
		: {};
	if (opts.species) asked.species = opts.species;
	if (opts.seed !== undefined) asked.seed = opts.seed;
	if (!asked.species) asked.species = "shiba";
	asked = understood(asked);

	const studio = await openAnimalStudio(opts.bin ?? DEFAULT_ANIMALS_BIN);
	try {
		const t0 = performance.now();
		const bytes = await studio.exportGlb(asked, !!opts.plain);
		const ms = performance.now() - t0;
		mkdirSync(dirname(opts.out), { recursive: true });
		await Bun.write(opts.out, bytes);
		console.log(
			`${opts.out}: ${(bytes.length / 1024).toFixed(0)} KB (${ms.toFixed(0)} ms, plain=${!!opts.plain})`,
		);
	} finally {
		await studio.close();
	}
}
