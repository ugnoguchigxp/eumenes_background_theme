/** A thing (../../src/things) as a GLB that any program reads: its stuffs as plain materials, without their patterns; but of a floor its colours are there as a picture. */
import {
	Document,
	Logger,
	NodeIO,
	type Material,
	type Node,
} from "@gltf-transform/core";
import {
	EXTTextureWebP,
	KHRMaterialsSheen,
	KHRMaterialsUnlit,
	KHRMeshQuantization,
} from "@gltf-transform/extensions";
import { quantize } from "@gltf-transform/functions";
import { about, sub, type V } from "../../src/algorithms/vector";
import {
	albedoOf,
	stuffOf,
	type StuffName,
} from "../../src/parts/household/kinds";
import type { Part, Thing } from "../../src/things/kit/thing";
import { colourAt, coloursOf, cutFor } from "../../src/things/kit/washes";
import { floorPicture } from "./floor-picture";

type Laid = NonNullable<Part["laid"]>;
/** A picture beyond its edge: turned over there, or as it is at the edge. */
const [MIRRORED, CLAMPED] = [33648, 33071] as const;

/** A joint is a node that turns about its own origin; how, stands in its `extras`. The shapes hang on it. */
export async function fileOf(name: string, { parts, joints = [] }: Thing) {
	const doc = new Document().setLogger(new Logger(Logger.Verbosity.WARN));
	const buffer = doc.createBuffer();
	// (three.js names the scene first, and a joint of the same name then something else.)
	const scene = doc.createScene();
	const root = doc.createNode(name);
	scene.addChild(root);
	const hung = new Map<string, { at: V; node: Node }>();
	for (const { name, at, turns } of joints) {
		const node = doc.createNode(name).setTranslation([...at]);
		if (turns) node.setExtras({ about: [...turns.about], most: turns.most });
		root.addChild(node);
		hung.set(name, { at, node });
	}
	const materials = new Map<string, Material>();
	/** One whose colours are on its corners is white itself. */
	const materialOf = (stuff: StuffName, washed: boolean) => {
		const called = washed ? `${stuff}-washed` : stuff;
		let own = materials.get(called);
		if (!own) {
			const { rough, metal, thin, lit, hides = 1 } = stuffOf(stuff);
			own = doc
				.createMaterial(called)
				.setBaseColorFactor([
					...(washed ? ([1, 1, 1] as const) : albedoOf(stuff)),
					hides,
				])
				.setAlphaMode(hides < 1 ? "BLEND" : "OPAQUE")
				.setDoubleSided(Boolean(thin))
				.setRoughnessFactor(rough)
				.setMetallicFactor(metal ? 1 : 0);
			// (What gives light of itself is as bright whatever falls on it.)
			if (lit) {
				const unlit = doc.createExtension(KHRMaterialsUnlit);
				own.setExtension("KHR_materials_unlit", unlit.createUnlit());
			}
			materials.set(called, own);
		}
		return own;
	};
	/** What a floor is of: all its colours in one picture, and light in its fluff. */
	const floorOf = async (called: string, stuff: StuffName, laid: Laid) => {
		const picture = await floorPicture(laid);
		const { surface } = laid;
		const own = materialOf(stuff, false)
			.clone()
			.setName(called)
			.setRoughnessFactor(surface.rough)
			.setMetallicFactor(surface.metal ?? 0);
		if (picture) {
			doc.createExtension(EXTTextureWebP).setRequired(true);
			const map = doc
				.createTexture(called)
				.setImage(picture.bytes)
				.setMimeType("image/webp");
			own.setBaseColorTexture(map).setBaseColorFactor([1, 1, 1, 1]);
			const wrap = picture.folded ? MIRRORED : CLAMPED;
			own.getBaseColorTextureInfo()!.setWrapS(wrap).setWrapT(wrap);
		}
		if (surface.sheen) {
			const sheen = doc.createExtension(KHRMaterialsSheen);
			const colour = albedoOf(stuff).map((v) => (v + 1) * 0.5 * surface.sheen!);
			own.setExtension(
				"KHR_materials_sheen",
				sheen
					.createSheen()
					.setSheenColorFactor(colour as [number, number, number])
					.setSheenRoughnessFactor(0.6),
			);
		}
		return { own, uv: picture?.uv };
	};
	for (const { name, stuff, shape: whole, on, washes, laid } of parts) {
		const shape = washes ? cutFor(whole, washes) : whole;
		const joint = on === undefined ? undefined : hung.get(on);
		if (on !== undefined && !joint)
			throw new Error(`${name} moves with ${on}, and there is no such joint`);
		const { at, node } = joint ?? { at: [0, 0, 0] as V, node: root };
		const position = shape.position.map((v, i) => v - at[i % 3]!);
		const list = (
			type: "VEC3" | "VEC2" | "SCALAR",
			array: Float32Array<ArrayBuffer> | Uint32Array<ArrayBuffer>,
		) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
		const floor = laid && (await floorOf(name, stuff, laid));
		const primitive = doc
			.createPrimitive()
			.setAttribute("POSITION", list("VEC3", position))
			.setAttribute("NORMAL", list("VEC3", shape.normal))
			.setIndices(list("SCALAR", shape.index))
			.setMaterial(floor?.own ?? materialOf(stuff, washes !== undefined));
		if (floor?.uv)
			primitive.setAttribute(
				"TEXCOORD_0",
				list("VEC2", floor.uv(shape.extra.on!.data)),
			);
		if (washes)
			primitive.setAttribute(
				"COLOR_0",
				list("VEC3", coloursOf(shape, colourAt(stuff, washes, albedoOf))),
			);
		// (What makes a file small moves the node that a shape is on: a joint has to stay where it is.)
		node.addChild(
			doc
				.createNode(`${name}-shape`)
				.setMesh(doc.createMesh(name).addPrimitive(primitive)),
		);
	}
	await doc.transform(quantize({ quantizePosition: 14, quantizeNormal: 8 }));
	return new NodeIO()
		.registerExtensions([
			EXTTextureWebP,
			KHRMaterialsSheen,
			KHRMaterialsUnlit,
			KHRMeshQuantization,
		])
		.writeBinary(doc);
}

/** The thing opened: what turns has turned as far as it goes, and what only comes off is held over it. */
export function opened({ parts, joints = [], ...rest }: Thing): Thing {
	return {
		...rest,
		joints,
		parts: parts.map((part) => {
			const joint = joints.find(({ name }) => name === part.on);
			if (!joint) return part;
			const { at, turns } = joint;
			const moved = (list: Float32Array, from: V, to: V) => {
				const out = new Float32Array(list.length);
				for (let i = 0; i < list.length; i += 3) {
					const p = sub([list[i]!, list[i + 1]!, list[i + 2]!], from);
					const q = turns ? about(turns.about, turns.most, p) : p;
					for (let k = 0; k < 3; k++) out[i + k] = q[k]! + to[k]!;
				}
				return out;
			};
			const over: V = turns ? at : [at[0], at[1] + rest.size[1] * 0.7, at[2]];
			const { position, normal } = part.shape;
			return {
				...part,
				shape: {
					...part.shape,
					position: moved(position, at, over),
					normal: moved(normal, [0, 0, 0], [0, 0, 0]),
				},
			};
		}),
	};
}
