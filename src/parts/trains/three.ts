/**
 * Trains for a three.js scene, all of them made by ../../algorithms/train and none from a file: one car,
 * or a whole formation with a leading car at each end and made cars between. Metres, its front at +z,
 * y = 0 at the rail, as the algorithm has it three.js has it too (y up), so nothing is turned.
 */
import {
	BoxGeometry,
	BufferGeometry,
	Float32BufferAttribute,
	Group,
	Mesh,
	MeshStandardMaterial,
} from "three";
import {
	train,
	trainKinds,
	trainParts,
	type TrainKind,
	type TrainName,
} from "../../algorithms/train";
import type { Mesh as Shape } from "../../algorithms/mesh";
import { partColours, trainLooks } from "./kinds";

export type TrainMaterials = Record<
	(typeof trainParts)[number],
	MeshStandardMaterial
>;
/** The materials of one kind, shared by every car made from them: give them back with `dispose`. */
export function trainMaterials(name: TrainName): TrainMaterials {
	const look = trainLooks[name];
	const own = (color: number, roughness: number, metalness: number) =>
		new MeshStandardMaterial({ color, roughness, metalness });
	return {
		body: own(look.body, 0.48, 0.22),
		glass: own(partColours.glass, 0.16, 0.35),
		frame: own(partColours.frame, 0.62, 0.45),
		accent: own(look.accent, 0.5, 0.2),
		gear: own(partColours.gear, 0.58, 0.5),
	};
}
/** One geometry a part: the algorithm's corners are flat-shaded already, so its index is only split. */
function geometries(shape: Shape) {
	const partOf = shape.extra.part!.data;
	const byPart = new Map<number, number[]>();
	for (let t = 0; t < shape.index.length; t += 3) {
		const part = partOf[shape.index[t]!]!;
		const list = byPart.get(part) ?? [];
		list.push(shape.index[t]!, shape.index[t + 1]!, shape.index[t + 2]!);
		byPart.set(part, list);
	}
	return [...byPart].map(([part, index]) => {
		const geometry = new BufferGeometry();
		geometry.setAttribute(
			"position",
			new Float32BufferAttribute(shape.position, 3),
		);
		geometry.setAttribute(
			"normal",
			new Float32BufferAttribute(shape.normal, 3),
		);
		geometry.setIndex(index);
		geometry.computeBoundingSphere();
		return { part: trainParts[part]!, geometry };
	});
}
/** Gives back the geometries under an object; its materials are shared and stay. */
export function disposeTrain(object: Group) {
	object.traverse((child) => {
		if (child instanceof Mesh) child.geometry.dispose();
	});
}

/**
 * Trains as three.js objects. The caller adds `build` and `formation` to a scene and gives the
 * geometries back with `disposeTrain`, and the materials with `dispose` when the kind goes away.
 */
export function createSceneTrains(name: TrainName) {
	const materials = trainMaterials(name);
	const kind = trainKinds[name];
	const car = (own: TrainKind, seed: number, turned = false) => {
		const group = new Group();
		for (const { part, geometry } of geometries(train(own, seed))) {
			const mesh = new Mesh(geometry, materials[part]);
			mesh.castShadow = true;
			mesh.receiveShadow = true;
			group.add(mesh);
		}
		if (turned) group.rotation.y = Math.PI;
		group.userData.long = own.long;
		return group;
	};
	/** A car between the ends: the same section all the way, doors as the kind has them, no nose. */
	const trailer = (seed: number) =>
		car(
			kind.power === "steam"
				? {
						...kind,
						power: "electric",
						long: kind.trailer,
						high: 3.75,
						nose: 0.4,
						tipWide: 0.95,
						tipHigh: 0.97,
						doors: 2,
						pantographs: 0,
					}
				: { ...kind, long: kind.trailer, nose: 0, tipWide: 1, tipHigh: 1 },
			seed,
		);
	return {
		materials,
		/** One car as the kind is: a leading car, or for steam the locomotive and its tender. */
		build: (seed = 0) => car(kind, seed),
		/** What a car between the ends measures. */
		trailer,
		/**
		 * A whole formation: a leading car, `cars - 2` made cars, and a leading car turned round at
		 * the far end (one car alone if `cars` is 1). Its front is at +z, its middle at the origin.
		 */
		formation(cars: number, seed = 0) {
			if (!Number.isInteger(cars) || cars < 1)
				throw new RangeError(`cars is a whole number from 1, not ${cars}`);
			const gap = 0.35;
			// (Steam has no second locomotive at the far end: what follows it is only coaches.)
			const made =
				kind.power === "steam"
					? [
							car(kind, seed),
							...Array.from({ length: cars - 1 }, (_, k) =>
								trailer(seed + k + 1),
							),
						]
					: [
							car(kind, seed),
							...Array.from({ length: Math.max(0, cars - 2) }, (_, k) =>
								trailer(seed + k + 1),
							),
							...(cars > 1 ? [car(kind, seed + cars, true)] : []),
						];
			const whole =
				made.reduce((sum, own) => sum + (own.userData.long as number), 0) +
				gap * (made.length - 1);
			const group = new Group();
			let z = whole / 2;
			for (const [i, own] of made.entries()) {
				z -= (own.userData.long as number) / 2;
				own.position.z = z;
				z -= (own.userData.long as number) / 2 + gap;
				group.add(own);
				// A dark bellows over the seam, so the gap does not read as a cut.
				if (i < made.length - 1) {
					const bellows = new Mesh(
						new BoxGeometry(
							kind.wide * 0.8,
							kind.high - kind.floor - 0.15,
							gap + 0.16,
						),
						materials.frame,
					);
					bellows.position.set(0, (kind.floor + kind.high) / 2, z + gap / 2);
					group.add(bellows);
				}
			}
			group.userData.long = whole;
			return group;
		},
		dispose() {
			for (const material of Object.values(materials)) material.dispose();
		},
	};
}
