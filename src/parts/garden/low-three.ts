import type { IUniform } from "three";
import { Group } from "three";
import type { PlantName } from "../undergrowth/kinds";
import {
	createSceneUndergrowth,
	PLANT,
	type PlantGroup,
} from "../undergrowth/three";
import type { V } from "../vector";

/** A fern, a tuft of reeds or the like: where its foot is, how large and how tall for that, its turn, a chance of its own (0 to 1) and its shade. */
export type Low = {
	name: PlantName;
	at: V;
	size: number;
	tall: number;
	turn: number;
	own: number;
	shade: number;
};

/** What grows low by a garden's stones, under its trees and in its ponds: `group` goes into the scene; `base`: where on the land its origin is. */
export function createLow(options: {
	uniforms: Record<string, IUniform>;
	light: string;
	base: { x: number; y: number };
}) {
	const { base } = options;
	const kinds = createSceneUndergrowth(options);
	const group = new Group();
	type Stand = {
		origin: readonly [number, number];
		plants: { name: PlantName; own: PlantGroup }[];
	};
	const stands = new Set<Stand>();
	const settle = ({ origin, plants }: Stand) => {
		for (const { own } of plants)
			for (const { mesh } of own.patches)
				mesh.position.set(origin[0] - base.x, 0, origin[1] - base.y);
	};
	return {
		group,
		/** Has them stand, their places counted from `origin` on the land; answers how to take them away. */
		stand(origin: Stand["origin"], all: readonly Low[]) {
			const lists = new Map<PlantName, number[]>();
			for (const { name, at, size, tall, turn, own, shade } of all) {
				const list = lists.get(name) ?? [];
				lists.set(name, list);
				list.push(...at, size, turn, own, shade, tall);
				if (list.length % PLANT) throw new Error("a plant has other numbers");
			}
			const plants = [...lists].map(([name, list]) => ({
				name,
				own: kinds.place(name, list),
			}));
			const stand: Stand = { origin, plants };
			for (const { own } of plants)
				group.add(...own.patches.map(({ mesh }) => mesh));
			settle(stand);
			stands.add(stand);
			return () => {
				for (const { own } of plants) kinds.clear(own);
				stands.delete(stand);
			};
		},
		rebase() {
			stands.forEach(settle);
		},
		/** Before each picture: `x` and `z` of the eye in the scene. */
		light(season: number, { x, z }: { x: number; z: number }) {
			kinds.season(season);
			for (const { plants } of stands)
				for (const { name, own } of plants) kinds.show(own, name, x, z);
		},
		dispose() {
			for (const { plants } of stands)
				for (const { own } of plants) kinds.clear(own);
			stands.clear();
			kinds.dispose();
		},
	};
}
