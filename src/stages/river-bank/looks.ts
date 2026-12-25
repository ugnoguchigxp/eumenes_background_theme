/** What the bank is drawn with, besides its trees: the ground, and all that lies and grows on it. */
import type { Scene } from "three";
import { createGrass } from "../../parts/grass/three";
import { createSceneRocks, geometryOf } from "../../parts/rocks/three";
import { createSceneUndergrowth } from "../../parts/undergrowth/three";
import { lightingPlants, type Shared, shadowMap } from "../open-light";
import { createGround } from "./ground";
import { meadowAt, plantsOf, rocksOf } from "./growing";
import type { Grid } from "./land";
import { weathered } from "./shaders";

/** The grass is counted from here, whatever it is seen from: it is as good in every shot. It grows so high, in metres. */
export const MEADOW = {
	eye: [-1, 1],
	forward: [-0.3, -1],
	high: 0.36,
} as const;

/** The ground, the rocks and all low plants. */
export function createBank(
	scene: Scene,
	shared: Shared,
	seed: number,
	grid: Grid,
	groundAt: (x: number, z: number) => number,
) {
	const ground = createGround(shared, grid);
	const rocks = createSceneRocks({
		uniforms: shared,
		light: weathered(0.16),
	});
	const lie = rocksOf(seed, groundAt);
	scene.add(...ground.meshes, rocks.place(lie));
	const undergrowth = createSceneUndergrowth({
		uniforms: shared,
		light: lightingPlants,
	});
	const plants = [...plantsOf(seed, groundAt, lie)].map(
		([name, list]) => [name, undergrowth.place(name, list)] as const,
	);
	for (const [, { patches }] of plants)
		scene.add(...patches.map(({ mesh }) => mesh));
	const grass = createGrass({
		uniforms: shared,
		verge: 0.01,
		shadow: shadowMap,
	});
	scene.add(grass.mesh);
	ground.meadow.set(...MEADOW.eye);
	/** What throws shadows on the land beside the trees and the actors. */
	const casts = [geometryOf(lie), ground.stone.geometry] as const;
	return {
		casts,
		season: (season: number) => undergrowth.season(season),
		/** Before each picture from `x`, `z`. */
		keep(x: number, z: number) {
			for (const [name, group] of plants) undergrowth.show(group, name, x, z);
			grass.update({
				...MEADOW,
				base: [0, 0],
				ground: (gx, gz, into) => meadowAt(groundAt, gx, gz, into),
			});
		},
		dispose() {
			casts[0].dispose();
			ground.dispose();
			rocks.dispose();
			for (const [, group] of plants) undergrowth.clear(group);
			undergrowth.dispose();
			grass.dispose();
		},
	};
}
