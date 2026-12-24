/** Where a finished file goes: to its part if nothing is wrong with it, else aside, to be looked at. */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

/**
 * Writes the model into `assets`, its part's folder, or if it has faults only into `aside`: what the part has
 * stays as it was. Says the faults, and whether it was kept.
 */
export function keep(
	name: string,
	bytes: Uint8Array,
	faults: readonly string[],
	{ assets, aside }: { assets: string; aside: string },
) {
	const [good, bad] = [assets, aside].map((at) => join(at, `${name}.glb`)) as [
		string,
		string,
	];
	const to = faults.length ? bad : good;
	mkdirSync(dirname(to), { recursive: true });
	writeFileSync(to, bytes);
	if (!faults.length) {
		// (What was wrong the last time is no longer.)
		rmSync(bad, { force: true });
		return true;
	}
	for (const fault of faults) console.error(`${name}: ${fault}`);
	console.error(`${name} is not kept: bun scripts/look.ts ${bad}`);
	return false;
}
