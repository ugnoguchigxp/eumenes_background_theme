/** A room (../../src/rooms) as a GLB that any program reads: its stuffs as plain materials, without their patterns. */
import { Document, Logger, type Material, NodeIO } from "@gltf-transform/core";
import { KHRMeshQuantization } from "@gltf-transform/extensions";
import { quantize } from "@gltf-transform/functions";
import { stuffOf, type StuffName } from "../../src/parts/household/kinds";
import {
	laid,
	type LaidStuff,
	roomAlbedo,
	type RoomStuff,
} from "../../src/parts/rooms/kinds";
import type { Room } from "../../src/rooms";

const looksOf = (stuff: RoomStuff) =>
	Object.hasOwn(laid, stuff)
		? { rough: laid[stuff as LaidStuff][1], metal: false, hides: 1 }
		: { metal: false, hides: 1, ...stuffOf(stuff as StuffName) };

export async function roomFile(name: string, { pieces }: Room) {
	const doc = new Document().setLogger(new Logger(Logger.Verbosity.WARN));
	const buffer = doc.createBuffer();
	const root = doc.createNode(name);
	doc.createScene().addChild(root);
	const materials = new Map<string, Material>();
	/** (What is seen from its front alone is so there as well: one looks in past a wall.) */
	const materialOf = (stuff: RoomStuff, both: boolean) => {
		const key = `${stuff}${both ? "" : "-within"}`;
		let own = materials.get(key);
		if (!own) {
			const { rough, metal, hides } = looksOf(stuff);
			own = doc
				.createMaterial(key)
				.setBaseColorFactor([...roomAlbedo(stuff), hides ?? 1])
				.setAlphaMode((hides ?? 1) < 1 ? "BLEND" : "OPAQUE")
				.setDoubleSided(both)
				.setRoughnessFactor(rough)
				.setMetallicFactor(metal ? 1 : 0);
			materials.set(key, own);
		}
		return own;
	};
	for (const { name, role, stuff, shape, near } of pieces) {
		if (role === "unseen" || near) continue;
		const list = (
			type: "VEC3" | "SCALAR",
			array: Float32Array<ArrayBuffer> | Uint32Array<ArrayBuffer>,
		) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
		root.addChild(
			doc.createNode(name).setMesh(
				doc.createMesh(name).addPrimitive(
					doc
						.createPrimitive()
						.setAttribute("POSITION", list("VEC3", shape.position))
						.setAttribute("NORMAL", list("VEC3", shape.normal))
						.setIndices(list("SCALAR", shape.index))
						.setMaterial(materialOf(stuff, role !== "wall")),
				),
			),
		);
	}
	await doc.transform(quantize({ quantizePosition: 14, quantizeNormal: 8 }));
	return new NodeIO()
		.registerExtensions([KHRMeshQuantization])
		.writeBinary(doc);
}
