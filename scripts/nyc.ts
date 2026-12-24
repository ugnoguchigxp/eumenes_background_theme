/**
 * Builds a block of New York as it stood in 2016, or one building of it, as one GLB that any program reads, and a sheet
 * of pictures of it.
 *   bun scripts/nyc.ts <midtown | downtown | uptown> [--long=<metres>] [--seed=<whole number>]
 *   bun scripts/nyc.ts <home | office | hotel> [--width= --depth= --floors= --year=] [--seed=]
 * With --detail=<far | middle | near> it is as for how near it is seen; `near`, with every window there as a shape, if
 * nothing is said. The same values and seed make the same file. The colours lie at the corners: there are no pictures in it. What falls short of what a file has to be like (./models/check.ts) is told of, and goes to
 * `faulty`. All go to verification-reports/models/nyc (not kept by git). No server is needed.
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { Document, NodeIO } from "@gltf-transform/core";
import { KHRMeshQuantization } from "@gltf-transform/extensions";
import { quantize } from "@gltf-transform/functions";
import {
	block,
	building,
	districts,
	highOf,
	meshOf,
	uses,
	type Detail,
	type Use,
} from "../src/algorithms/nyc";
import { openStudio, packed, unpacked } from "./models/browser";
import { faultsOfFile, faultsOfShape } from "./models/check";
import { keep } from "./models/keep";
import { asked, type Value } from "./models/recipe";
import { finished, finishes } from "./nyc/finish";

const blocks = { long: [280, 80, 400] } satisfies Record<string, Value>;
const single = {
	width: [38, 6, 120],
	depth: [30, 12, 120],
	floors: [40, 1, 110],
	year: [2016, 1974, 2016],
} satisfies Record<string, Value>;

const [name = "", ...options] = process.argv.slice(2);
const DETAIL = "--detail=";
const isDistrict = Object.hasOwn(districts, name);
if (!isDistrict && !uses.includes(name as Use))
	throw new Error(
		`what is to be built: ${[...Object.keys(districts), ...uses].join(", ")}`,
	);
const { values, seed } = asked(
	{ values: isDistrict ? blocks : single, seed: 1 },
	options.filter((option) => !option.startsWith(DETAIL)),
);
const detail = (options
	.findLast((option) => option.startsWith(DETAIL))
	?.slice(DETAIL.length) ?? "near") as Detail;

function made() {
	if (isDistrict) {
		const own = block(
			{ ...districts[name as keyof typeof districts], long: values.long! },
			seed,
		);
		return { what: own, said: `${own.buildings.length} buildings` };
	}
	const { width, depth, floors, year } = values;
	// At the corner of an avenue and a street.
	const own = building(
		{
			width: width!,
			depth: depth!,
			floors: Math.round(floors!),
			year: Math.round(year!),
			use: name as Use,
			streets: { front: 30.5, left: 18.3 },
		},
		seed,
	);
	const said = `${own.floors} floors, ${highOf(own).toFixed(0)} m, ${own.form}, ${own.skin}`;
	return { what: own, said };
}

const { what, said } = made();
const mesh = meshOf(what, detail);
// (Its `uv` count bays and floors: they are no places on a picture.)
const faults = faultsOfShape({ ...mesh, uv: undefined });

const document = new Document();
const buffer = document.createBuffer();
const shape = document.createMesh(name);
for (const { finish, position, normal, colour, index } of finished(mesh)) {
	const { rough, metal } = finishes[finish];
	const list = (
		type: "VEC3" | "SCALAR",
		array: Float32Array<ArrayBuffer> | Uint32Array<ArrayBuffer>,
	) =>
		document.createAccessor().setType(type).setArray(array).setBuffer(buffer);
	shape.addPrimitive(
		document
			.createPrimitive()
			.setAttribute("POSITION", list("VEC3", position))
			.setAttribute("NORMAL", list("VEC3", normal))
			.setAttribute("COLOR_0", list("VEC3", colour))
			.setIndices(list("SCALAR", index))
			.setMaterial(
				document
					.createMaterial(finish)
					.setRoughnessFactor(rough)
					.setMetallicFactor(metal),
			),
	);
}
document.createScene(name).addChild(document.createNode(name).setMesh(shape));
// (Dark colours in linear light need more than 8 bits.)
await document.transform(
	quantize({ quantizePosition: 16, quantizeNormal: 8, quantizeColor: 16 }),
);
const bytes = await new NodeIO()
	.registerExtensions([KHRMeshQuantization])
	.writeBinary(document);
faults.push(...(await faultsOfFile(bytes)));

const out = join(import.meta.dir, "../verification-reports/models/nyc");
mkdirSync(out, { recursive: true });
const called = [name, ...options.map((option) => option.replace(/^--/, ""))]
	.join("-")
	.replaceAll("=", "");
const studio = await openStudio();
const { picture } = await studio.ask("look", called, packed(bytes), 480);
await studio.close();
await Bun.write(join(out, `${called}.webp`), unpacked(picture));
const kept = keep(called, bytes, faults, {
	assets: out,
	aside: join(out, "faulty"),
});
console.log(
	`${called}: ${said}, ${mesh.index.length / 3} triangles, ${(bytes.length / 1024 ** 2).toFixed(1)} MB\n  ${join(out, called)}.glb, .webp`,
);
if (!kept) process.exit(1);
