import {
	BufferAttribute,
	BufferGeometry,
	Float32BufferAttribute,
	InstancedBufferGeometry,
	Mesh,
	type ShaderMaterial,
} from "three";
import type { V } from "../vector";
import type { Ground } from "./banks";
import type { Place } from "./kinds";

/** A surface given by its corners in the court's own axes. */
export function surfaceOf(
	places: readonly V[],
	index: number[],
	place: Place,
	geometry = new BufferGeometry(),
	floors?: Ground["floors"],
) {
	const set = (name: string, values: number[], size: number) =>
		geometry.setAttribute(name, new Float32BufferAttribute(values, size));
	set(
		"position",
		places.flatMap(([r, up, a]) => [...place(r, up, a)]),
		3,
	);
	set(
		"aAt",
		places.flatMap((p) => [...p]),
		3,
	);
	// (Without it a corner has 0, 0, 0 and 1: moss and leaves under an open sky.)
	if (floors)
		set(
			"aFloor",
			floors.flatMap((floor) => [...floor]),
			4,
		);
	geometry.setIndex(new BufferAttribute(Uint32Array.from(index), 1));
	geometry.computeBoundingSphere();
	return geometry;
}
export function skinned(surface: BufferGeometry, material: ShaderMaterial) {
	surface.computeVertexNormals();
	return new Mesh(surface, material);
}
/** What is drawn as the ground and so many skins over it. */
export function skins(layers: number) {
	const geometry = new InstancedBufferGeometry();
	geometry.instanceCount = layers + 1;
	return geometry;
}
