/**
 * The household's things: builds them in Blender (./build.py), makes their files (./pack.ts) and checks them (./specs.ts).
 *   bun scripts/household/make.ts [name...] [--packed]
 * With names only those are built anew; with `--packed` what Blender wrote the last time is packed again.
 * The originals (.blend) stay beside this, the files go to src/parts/household/assets; one with a fault goes to the
 * work folder instead, and the part keeps what it had. ./look.ts takes their pictures.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { blender, workOf } from "../workshop";
import { packed, ready, type Raw } from "./pack";
import { checked, turned } from "./read";
import { MOST, names, specs, type Name, type Spec } from "./specs";

const raw = join(workOf("household"), "raw");
const aside = join(workOf("household"), "aside");
const assets = join(import.meta.dir, "../../src/parts/household/assets");
const asked = process.argv.slice(2).filter((name) => !name.startsWith("--"));
for (const name of asked)
	if (!names.includes(name as Name)) throw new Error(`no such thing: ${name}`);
const wanted = asked.length ? (asked as Name[]) : names;
if (!process.argv.includes("--packed")) {
	const run = await blender(
		"household",
		join(import.meta.dir, "build.py"),
		[raw, import.meta.dir, ...wanted],
		{ gigabytes: 8, seconds: 540 },
	);
	console.log(run.said);
	if (run.code) process.exit(1);
}
await ready;
mkdirSync(aside, { recursive: true });
let bad = 0;
for (const name of wanted) {
	const spec: Spec = specs[name];
	const from: Raw = JSON.parse(readFileSync(join(raw, `${name}.json`), "utf8"));
	const bytes = packed(from, spec.step ?? 0.1, spec.fine);
	const { size, triangles, drawn, faults } = await checked(name, bytes);
	console.log(
		`${name}: ${bytes.length} bytes${bytes.length > MOST ? ` (over ${MOST})` : ""}, ${triangles} triangles (${drawn} drawn), ${size.map((v) => v.toFixed(1)).join(" x ")} mm`,
	);
	faults.push(...(await turned(name, bytes)));
	const file = `${name}.glb`;
	writeFileSync(join(faults.length ? aside : assets, file), bytes);
	// (What was wrong the last time is no longer.)
	if (!faults.length) rmSync(join(aside, file), { force: true });
	else bad++;
	for (const fault of faults) console.error(`${name}: ${fault}`);
}
if (bad) process.exit(1);
