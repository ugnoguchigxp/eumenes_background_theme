/**
 * The models Kakudo's logistics pictures show, as GLB files that any program reads; what each is called inside and
 * where it turns is told in ../../spec/logistics-sim-2026-12-25.md.
 *   bun scripts/logistics/make.ts [name...] [--draft]
 * They go to models/logistics, which Eumenes is not given. What falls short is told of and goes, like the pictures
 * they were held against and all of a draft, to verification-reports/logistics (not kept by git). No server is needed.
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { openStudio, packed, sent, unpacked } from "../models/browser";
import {
	faultsApart,
	faultsOfFile,
	faultsOfShape,
	STRETCH,
} from "../models/check";
import { keep } from "../models/keep";
import { coverOf } from "../models/raster";
import type { Shape } from "../models/shape";
import type { SkinName } from "../models/skins";
import {
	standard,
	type Detail,
	type Joint,
	type Piece,
} from "../models/standard";
import { unwrap } from "../models/unwrap";
import { joints as ofTruck, parted, together, truck } from "./forklift";
import { cartons, joints as ofPallet, wood } from "./pallet";
import { beam, frame, joints as ofRack } from "./rack";

type Model = {
	joints: readonly Joint[];
	/** The most it may weigh. */
	kilobytes: number;
	/** How large its pictures are written. */
	detail: Detail;
	/** `fine`: picture elements to a metre, as they are baked. `parts`: the joints that share what is painted there. */
	pieces: readonly {
		name: string;
		shape: Shape;
		skin: SkinName;
		fine: number;
		parts?: readonly { name: string; shape: Shape }[];
		/** The corners that are left of it once it is painted: ./blocks.ts. */
		few?: Shape["index"];
	}[];
};
const models: Record<string, () => Model | Promise<Model>> = {
	forklift: async () => {
		const parts = await truck(
			draft
				? join(aside, "draft/forklift.blend")
				: join(import.meta.dir, "forklift.blend"),
		);
		const shape = together(parts);
		return {
			joints: ofTruck,
			kilobytes: 232,
			// (That of the way its faces look changes nothing one can see.)
			detail: { colour: 0.3, made: 0.22 },
			pieces: [{ name: "forklift", shape, skin: "prop", fine: 330, parts }],
		};
	},
	pallet: () => {
		const [boards, goods] = [wood(), cartons()];
		return {
			joints: ofPallet,
			kilobytes: 46,
			detail: { colour: 0.3, made: 0.2, quality: 65 },
			pieces: [
				{
					name: "pallet",
					shape: boards,
					few: boards.few,
					skin: "works",
					fine: 420,
				},
				{
					name: "goods",
					shape: goods,
					few: goods.few,
					skin: "prop",
					fine: 230,
				},
			],
		};
	},
	rack: () => {
		const [post, shelf] = [frame(), beam()];
		return {
			joints: ofRack,
			kilobytes: 32,
			detail: { colour: 0.5, made: 0.25, quality: 65 },
			pieces: [
				{ name: "frame", shape: post, few: post.few, skin: "prop", fine: 400 },
				{ name: "beam", shape: shelf, few: shelf.few, skin: "prop", fine: 300 },
			],
		};
	},
};

const draft = process.argv.includes("--draft");
const wanted = process.argv.slice(2).filter((arg) => !arg.startsWith("--"));
for (const name of wanted)
	if (!Object.hasOwn(models, name))
		throw new Error(
			`no model is called ${name}: there are ${Object.keys(models).join(", ")}`,
		);
const root = join(import.meta.dir, "../..");
const aside = join(root, "verification-reports/logistics");
mkdirSync(join(aside, "draft"), { recursive: true });
const studio = await openStudio();
let failed = false;
for (const name of wanted.length ? wanted : Object.keys(models)) {
	const { joints, kilobytes, detail, pieces } = await models[name]!();
	const faults: string[] = [];
	const done: Piece[] = [];
	for (const { name: part, shape: own, skin, fine, parts, few } of pieces) {
		const { shape, side, density, stretch } = unwrap(
			own,
			draft ? [512] : [512, 1024, 2048],
			fine,
		);
		const wrong = faultsOfShape(shape);
		if (coverOf(shape, side).twice) wrong.push("painted twice");
		if (stretch > STRETCH) wrong.push(`drawn out ${stretch.toFixed(2)} times`);
		const pictures = await studio.ask("bake", sent(shape), side, skin);
		const piece = {
			name: part,
			shape: few ? { ...shape, index: few } : shape,
			pictures,
		};
		if (parts)
			for (const one of parted(shape, parts)) done.push({ ...one, pictures });
		else done.push(piece);
		// (By itself, where it was baked: there its shader draws it too.)
		const alone = packed(await standard(part, [piece], detail));
		const apart = await studio.ask(
			"compare",
			sent(shape),
			alone,
			400,
			skin,
			part,
		);
		if (!draft) wrong.push(...faultsApart(apart));
		await Bun.write(
			join(aside, "beside", `${name}-${part}.webp`),
			unpacked(apart.picture),
		);
		console.log(
			`${name}/${part}: ${piece.shape.index.length / 3} triangles, colours ${Math.round(side * detail.colour)} wide, ${(density * detail.colour).toFixed(0)} to a metre; off the shader: colour ${apart.colour.toFixed(1)}, normal ${apart.normal.toFixed(1)}°, made ${apart.made.toFixed(1)}`,
		);
		faults.push(...wrong.map((fault) => `${part}: ${fault}`));
	}
	const bytes = await standard(name, done, detail, joints, 8);
	faults.push(...(await faultsOfFile(bytes)));
	const weight = bytes.length / 1024;
	if (weight > kilobytes)
		faults.push(`${Math.round(weight)} KB, over ${kilobytes}`);
	console.log(`${name}: ${weight.toFixed(0)} KB`);
	const assets = draft ? join(aside, "draft") : join(root, "models/logistics");
	if (!keep(name, bytes, faults, { assets, aside: join(aside, "faulty") }))
		failed = true;
}
await studio.close();
if (failed) process.exit(1);
