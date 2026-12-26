/**
 * Writes every thing as it usually is into models/things, where the finished models are that any program reads, and
 * takes away those of things that are no more. It takes seconds, and makes no pictures (../thing.ts does).
 *   bun scripts/things/keep.ts [<name>...]
 */
import { readdirSync, rmSync } from "node:fs";
import { basename, join } from "node:path";
import { faultsOfFile, faultsOfShape } from "../models/check";
import { keep } from "../models/keep";
import { thingNames, thingOf } from "./all";
import { fileOf } from "./file";

const root = join(import.meta.dir, "../..");
const assets = join(root, "models/things");
const aside = join(root, "verification-reports/models/things/faulty");
const asked = process.argv.slice(2);
let bytes = 0;
let failed = 0;
for (const name of asked.length ? asked : thingNames) {
	const made = (await thingOf(name))();
	const file = await fileOf(name, made);
	const faults = made.parts.flatMap(({ name, shape }) =>
		faultsOfShape(shape).map((fault) => `${name}: ${fault}`),
	);
	faults.push(...(await faultsOfFile(file)));
	if (keep(name, file, faults, { assets, aside })) bytes += file.length;
	else failed++;
}
if (!asked.length)
	for (const file of readdirSync(assets))
		if (!thingNames.includes(basename(file, ".glb")))
			rmSync(join(assets, file));
console.log(`${assets}: ${(bytes / 1000).toFixed(0)} KB`);
if (failed) process.exit(1);
