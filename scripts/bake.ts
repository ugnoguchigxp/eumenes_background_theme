/**
 * Writes props as GLB files that any program reads, with the pattern their shader draws (../src/parts/
 * town/prop-glsl.ts) in pictures of their own: only the shape for near by, painted a grey green where the
 * placer's paint would show.
 *   bun scripts/bake.ts <part | part/name>... [--detail=<0.25 to 1>] [--draft]
 * The pattern is the city's, before a theme changes it: the hangar's marks and rust are not on it, and the
 * leaves of the station have the threads of cloth.
 * The pictures are written at half the width they are baked at, for a third of the weight; `--detail` says
 * another share: 1 for what is looked at from close by, less for what stands far off or in great numbers.
 * With `--draft` they are baked small, and written as they are. Each is held against the shader, and against what a file has to be like
 * (./models/check.ts); one that falls short is told of, and is not kept. The files go to models/<part>, which git
 * keeps; drafts, those of another `--detail`, those that fall short, and the pictures they were held against go to
 * verification-reports/models/standard (not kept by git). No server is needed.
 */
import { join } from "node:path";
import { readProp } from "../src/parts/models/read";
import { openStudio, packed, sent, unpacked } from "./models/browser";
import {
	faultsApart,
	faultsOfFile,
	faultsOfShape,
	STRETCH,
} from "./models/check";
import { modelsOf, patterned } from "./models/files";
import { keep } from "./models/keep";
import { coverOf } from "./models/raster";
import { shapeOf } from "./models/shape";
import { standard } from "./models/standard";
import { unwrap } from "./models/unwrap";

const args = process.argv.slice(2);
const draft = args.includes("--draft");
const asked = args.find((arg) => arg.startsWith("--detail="))?.split("=")[1];
const detail = asked === undefined ? (draft ? 1 : 0.5) : Number(asked);
if (!(detail >= 0.25 && detail <= 1))
	throw new Error(`--detail goes from 0.25 to 1, not ${asked}`);
const models = modelsOf(args.filter((arg) => !arg.startsWith("--")));
for (const { part, name } of models)
	if (!patterned.includes(part))
		throw new Error(`${name} is not of ${patterned.join(", ")}`);
const out = join(import.meta.dir, "../verification-reports/models/standard");
const finished = join(import.meta.dir, "../models");
const studio = await openStudio();
let failed = 0;
for (const { part, name, file } of models) {
	const { near } = await readProp(name, await Bun.file(file).arrayBuffer());
	const { shape, side, density, stretch, pieces } = unwrap(
		shapeOf(near),
		draft ? [512] : [512, 1024, 2048],
		400,
	);
	const faults = faultsOfShape(shape);
	const { twice } = coverOf(shape, side);
	if (twice) faults.push(`${twice} picture elements painted twice`);
	if (stretch > STRETCH) faults.push(`drawn out ${stretch.toFixed(2)} times`);
	const baked = await studio.ask("bake", sent(shape), side, "prop");
	const bytes = await standard(
		name,
		[{ name, shape, pictures: baked }],
		detail,
	);
	faults.push(...(await faultsOfFile(bytes)));
	const apart = await studio.ask(
		"compare",
		sent(shape),
		packed(bytes),
		400,
		"prop",
		name,
	);
	faults.push(...faultsApart(apart));
	await Bun.write(
		join(out, part, "beside", `${name}.webp`),
		unpacked(apart.picture),
	);
	console.log(
		`${name}: ${Math.round(side * detail)} wide, ${(density * detail).toFixed(0)} to a metre, ${pieces} pieces, ${(bytes.length / 1024).toFixed(0)} KB; off the shader: colour ${apart.colour.toFixed(1)}, normal ${apart.normal.toFixed(1)}°, made ${apart.made.toFixed(1)}, edge ${(apart.single * 100).toFixed(1)}%`,
	);
	if (
		!keep(name, bytes, faults, {
			assets: join(draft || asked !== undefined ? out : finished, part),
			aside: join(out, part, "faulty"),
		})
	)
		failed++;
}
await studio.close();
if (failed) process.exit(1);
