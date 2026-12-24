import { BufferGeometry, Float32BufferAttribute, Vector3 } from "three";
import { cross, dot, length, sub, scale, unit, type V } from "../vector";
import type { GardenShapes } from "./load";
import { bedsOf, type Thing } from "./models";

/**
 * Things of a garden as one mesh: a draw for each would cost more than their few corners. Besides `position` and
 * `normal` over the land and the models' own `aPaint` and `aLook`, each corner has `aOwn`, its place on the thing in
 * metres, and `aThing`: metres square to its beds, a number of its own (less than 0 if it has no beds), how high it is
 * over its foot, and how much moss may grow on it.
 */
export function thingsGeometry(
	things: readonly Thing[],
	shapes: GardenShapes,
): BufferGeometry {
	const lists = {
		position: [] as number[],
		normal: [] as number[],
		aOwn: [] as number[],
		aThing: [] as number[],
		aPaint: [] as number[],
		aLook: [] as number[],
	};
	const index: number[] = [];
	const over = new Vector3();
	for (const { model, at, along, up, size, moss = 1, seed } of things) {
		const shape = shapes[model].near;
		if (!shape.boundingBox) shape.computeBoundingBox();
		shape.boundingBox!.getSize(over);
		const by: V = size
			? [size[0] / over.x, size[1] / over.y, size[2] / over.z]
			: [1, 1, 1];
		const y = unit(up);
		const x = unit(sub(along, scale(y, dot(along, y))));
		const z = cross(x, y);
		const over_ = (v: V): V => [
			x[0] * v[0] + y[0] * v[1] + z[0] * v[2],
			x[1] * v[0] + y[1] * v[1] + z[1] * v[2],
			x[2] * v[0] + y[2] * v[1] + z[2] * v[2],
		];
		const bed = bedsOf(model);
		// (Stretched, its beds are as far apart as this makes them.)
		const beds = length([bed[0] / by[0], bed[1] / by[1], bed[2] / by[2]]);
		const number = beds ? seed : -1 - seed;
		const from = lists.position.length / 3;
		const [places, normals, paint, look] = (
			["position", "normal", "aPaint", "aLook"] as const
		).map((name) => shape.getAttribute(name)) as [
			Attribute,
			Attribute,
			Attribute,
			Attribute,
		];
		for (let i = 0; i < places.count; i++) {
			const made: V = [places.getX(i), places.getY(i), places.getZ(i)];
			const own: V = [made[0] * by[0], made[1] * by[1], made[2] * by[2]];
			const there = over_(own);
			lists.position.push(at[0] + there[0], at[1] + there[1], at[2] + there[2]);
			lists.normal.push(
				...over_(
					unit([
						normals.getX(i) / by[0],
						normals.getY(i) / by[1],
						normals.getZ(i) / by[2],
					]),
				),
			);
			lists.aOwn.push(...own);
			lists.aThing.push(dot(made, bed) / (beds || 1), number, own[1], moss);
			for (const [list, of] of [
				[lists.aPaint, paint],
				[lists.aLook, look],
			] as const)
				list.push(of.getX(i), of.getY(i), of.getZ(i), of.getW(i));
		}
		for (const corner of shape.getIndex()!.array) index.push(corner + from);
	}
	const geometry = new BufferGeometry();
	const corners = Math.max(1, lists.position.length / 3);
	for (const [name, values] of Object.entries(lists))
		geometry.setAttribute(
			name,
			new Float32BufferAttribute(values, values.length / corners || 1),
		);
	geometry.setIndex(index);
	geometry.computeBoundingSphere();
	return geometry;
}
type Attribute = ReturnType<BufferGeometry["getAttribute"]>;
