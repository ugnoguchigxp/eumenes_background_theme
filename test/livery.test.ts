/** What the airliner is painted with, and that its file is plain and has a place for it. */
import { beforeAll, expect, test } from "bun:test";
import { join } from "node:path";
import { type Document, getBounds, NodeIO } from "@gltf-transform/core";
import {
	EXTMeshoptCompression,
	EXTTextureWebP,
	KHRMeshQuantization,
} from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import { valueOf, wordOf } from "../scripts/play/japanese";
import { paintedAirliner } from "../scripts/stage-props/livery";
import {
	BARE,
	greyed,
	livery,
	liveryOf,
	type Picture,
} from "../src/props/modelled/livery";
import { modelPlans } from "../src/props/modelled/plans";

const io = new NodeIO()
	.registerExtensions([
		EXTMeshoptCompression,
		EXTTextureWebP,
		KHRMeshQuantization,
	])
	.registerDependencies({ "meshopt.decoder": MeshoptDecoder });
beforeAll(() => MeshoptDecoder.ready);
const bytesOf = (rgb: readonly number[]) =>
	rgb.map((it) => Math.round(it * 255));
/** Every colour that is on a picture, as text. */
const coloursOf = ({ data }: Picture) => {
	const all = new Set<string>();
	for (let i = 0; i < data.length; i += 4)
		all.add(`${data[i]},${data[i + 1]},${data[i + 2]}`);
	return all;
};
const plain = { livery: "unpainted", fin: "unpainted", engines: "unpainted" };

test("not painted, nothing is on it but its windows and thin lines", () => {
	const { pictures, colours } = liveryOf(plain);
	for (const picture of Object.values(pictures)) {
		const bare = bytesOf(BARE);
		let other = 0;
		for (let i = 0; i < picture.data.length; i += 4)
			if (bare.some((it, k) => picture.data[i + k] !== it)) other++;
		expect(other).toBeGreaterThan(0);
		expect(other / (picture.width * picture.height)).toBeLessThan(0.05);
	}
	for (const colour of Object.values(colours)) expect(colour).toEqual(BARE);
});

test("each way to paint it gives other pictures, and has the paint on them", () => {
	const paint = bytesOf(greyed(livery.hue.usual, livery.darkness.usual)).join();
	const bodies = livery.livery.of
		.filter((it) => it !== "unpainted")
		.map((it) => liveryOf({ livery: it }).pictures["paint-body"]);
	const fins = livery.fin.of
		.filter((it) => it !== "unpainted")
		.map((it) => liveryOf({ fin: it }).pictures["paint-fin"]);
	for (const all of [bodies, fins]) {
		for (const picture of all) expect(coloursOf(picture)).toContain(paint);
		expect(new Set(all.map(({ data }) => Bun.hash(data))).size).toBe(
			all.length,
		);
	}
});

test("what is not to be had is painted with the nearest that is", () => {
	expect(liveryOf({ hue: 900, livery: "chequered", else: 1 })).toEqual(
		liveryOf({ hue: livery.hue.most }),
	);
});

test("no colour is a loud one", () => {
	for (let hue = 0; hue < 360; hue += 15)
		for (const dark of [0, 0.25, 0.5, 0.75, 1]) {
			const rgb = greyed(hue, dark);
			expect(Math.min(...rgb)).toBeGreaterThanOrEqual(0);
			expect(Math.max(...rgb) - Math.min(...rgb)).toBeLessThan(0.5);
		}
});

test("people read what its values and their words are called", () => {
	const { values = {} } = modelPlans.jetliner!;
	expect(Object.keys(values)).toEqual(["does", ...Object.keys(livery)]);
	for (const [name, own] of Object.entries(values)) {
		expect(valueOf(name)).not.toBe(name);
		if ("of" in own)
			for (const word of own.of) expect(wordOf(word)).not.toBe(word);
	}
});

const materialsOf = (document: Document) =>
	document
		.getRoot()
		.listMeshes()
		.flatMap((mesh) => mesh.listPrimitives())
		.map((it) => ({ it, name: it.getMaterial()!.getName() }));

test.each(["flies", "lands"])(
	"the file of the one that %s is plain, and has a place for each paint",
	async (does) => {
		const bytes = await Bun.file(
			join(
				import.meta.dir,
				`../src/props/modelled/assets/jetliner-${does}.glb`,
			),
		).bytes();
		const document = await io.readBinary(bytes);
		expect(document.getRoot().listTextures()).toEqual([]);
		// (../scripts/stage-props/thin.ts takes away what is not missed: without that it is 75,000.)
		expect(bytes.length).toBeLessThan(51_000);
		const { pictures, colours } = liveryOf();
		const all = materialsOf(document);
		expect(all.map(({ name }) => name)).toEqual(
			expect.arrayContaining([
				...Object.keys(pictures),
				...Object.keys(colours),
			]),
		);
		for (const { it, name } of all)
			expect([name, it.getAttribute("TEXCOORD_0") !== null]).toEqual([
				name,
				Object.hasOwn(pictures, name),
			]);
	},
);

test.each([
	["lands", 19.3],
	["flies", 20.1],
])(
	"the airliner alone that %s is as large as a 747-400, stands level on the ground, and is painted",
	async (does, tall) => {
		const document = await io.readBinary(await paintedAirliner({ does }));
		const { min, max } = getBounds(document.getRoot().listScenes()[0]!);
		const [wide, high, long] = max.map((it, i) => it - min[i]!);
		expect(min[1]).toBeCloseTo(0, 3);
		// (Metres that Boeing has of it: 64.4 with its winglets, 19.4 with little in it, 70.7 with its tail. In the air its
		// wheels hang lower.)
		expect(Math.abs(wide! - 64.4)).toBeLessThan(1);
		expect(Math.abs(high! - tall)).toBeLessThan(0.6);
		expect(Math.abs(long! - 70.7)).toBeLessThan(0.3);
		const pictured = materialsOf(document)
			.filter(({ it }) => it.getMaterial()!.getBaseColorTexture())
			.map(({ name }) => name);
		expect(pictured.sort()).toEqual(["paint-body", "paint-fin"]);
	},
);
