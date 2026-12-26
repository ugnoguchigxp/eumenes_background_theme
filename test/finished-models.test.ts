/**
 * The finished models (`models`) are those that the scripts make now: none is missing, none is
 * left of what is no more, and none is of a shape that has been changed since. (Not byte by byte: another machine
 * rounds otherwise. And of a recipe only its name: it takes a browser to make one.)
 */
import { expect, test } from "bun:test";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { type Document, getBounds, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { faultsOfFile } from "../scripts/models/check";
import { patterned } from "../scripts/models/files";
import { shapeOf } from "../scripts/models/shape";
import { thingNames, thingOf } from "../scripts/things/all";
import { MOST } from "../scripts/things/web";
import { readProp } from "../src/parts/models/read";
import { toldOfFile, toldOfThing } from "./web-file";

const root = join(import.meta.dir, "..");
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const namesIn = (folder: string, ending = ".glb") =>
	readdirSync(join(root, folder))
		.filter((it) => it.endsWith(ending))
		.map((it) => it.slice(0, -ending.length))
		.toSorted();
const bytesOf = (file: string) => Bun.file(join(root, file)).bytes();
/** Metres that two files of one shape may lie apart: they are written in steps. */
const LOOSE = 0.004;

const cornersOf = (document: Document) =>
	document
		.getRoot()
		.listMeshes()
		.flatMap((mesh) => mesh.listPrimitives())
		.reduce((sum, it) => sum + it.getIndices()!.getCount(), 0);
const boundsOf = (document: Document) => {
	const { min, max } = getBounds(document.getRoot().listScenes()[0]!);
	return [...min, ...max];
};
const farthest = (a: readonly number[], b: readonly number[]) =>
	Math.max(0, ...a.map((it, i) => Math.abs(it - b[i]!)));

/** So much of its skin may be less or more in a small file: what is thin is a step thinner there, or thicker. */
const SKIN = 0.04;
/** So far, as a share of its longest side, its box and the middle of its skin may be off. */
const [BOX, MIDDLE] = [0.001, 0.002];
/** So much its colour, how rough it is and how much of it is metal may differ on the average, from 0 to 1. */
const STUFFS = 0.008;
/** What has more in it than fits into as many bytes as a small thing may take, without a change to its look. */
const MORE: Record<string, number> = {
	computer: 16_500,
	drivingseat: 13_500,
	serverrack: 12_500,
	floor: 11_500,
};

test("every thing is there as it is made now, and small", async () => {
	expect(namesIn("models/things")).toEqual(thingNames.toSorted());
	const old: string[] = [];
	for (const name of thingNames) {
		const bytes = await bytesOf(`models/things/${name}.glb`);
		expect(bytes.length, name).toBeLessThanOrEqual(MORE[name] ?? MOST);
		expect(await faultsOfFile(bytes), name).toEqual([]);
		const thing = (await thingOf(name))();
		const [kept, now] = [await toldOfFile(bytes), toldOfThing(thing)];
		const long = Math.max(...thing.size);
		const joint = farthest(
			kept.joints.flatMap(({ at }) => at),
			now.joints.flatMap(({ at }) => at),
		);
		const named = ({ joints }: typeof now) =>
			joints.map(({ name, turns }) => name + turns).join();
		if (
			named(kept) !== named(now) ||
			Math.abs(kept.area / now.area - 1) > SKIN ||
			Math.max(farthest(kept.box, now.box), joint) > long * BOX ||
			farthest(kept.middle, now.middle) > long * MIDDLE ||
			farthest(kept.made, now.made) > STUFFS
		)
			old.push(name);
	}
	// (Made anew in half a minute: bun scripts/things/keep.ts)
	expect(old, "run: bun scripts/things/keep.ts").toEqual([]);
});

test.each(patterned)(
	"%s: every prop is there with its pattern, and of the same shape",
	async (part) => {
		const assets = `src/parts/${part}/assets`;
		expect(namesIn(`models/${part}`)).toEqual(namesIn(assets));
		const old: string[] = [];
		for (const name of namesIn(assets)) {
			const own = await bytesOf(`${assets}/${name}.glb`);
			const { near } = await readProp(name, own.buffer as ArrayBuffer);
			const { position, index } = shapeOf(near);
			const bounds = [0, 1, 2, 3, 4, 5].map((k) => {
				let end = k < 3 ? Infinity : -Infinity;
				for (let i = k % 3; i < position.length; i += 3)
					end =
						k < 3 ? Math.min(end, position[i]!) : Math.max(end, position[i]!);
				return end;
			});
			const kept = await io.readBinary(
				await bytesOf(`models/${part}/${name}.glb`),
			);
			if (
				cornersOf(kept) !== index.length ||
				farthest(boundsOf(kept), bounds) > LOOSE
			)
				old.push(`${part}/${name}`);
		}
		expect(old, `run: bun scripts/bake.ts ${old.join(" ")}`).toEqual([]);
	},
);

test("every recipe is there as it usually is", () => {
	expect(namesIn("models/recipes")).toEqual(namesIn("scripts/recipes", ".ts"));
});

test("nothing else is among them", () => {
	const all = readdirSync(join(root, "models"));
	// (Not what the Finder leaves where somebody has looked.)
	expect(all.filter((it) => !it.startsWith(".")).toSorted()).toEqual(
		["logistics", "recipes", "things", ...patterned].toSorted(),
	);
});
