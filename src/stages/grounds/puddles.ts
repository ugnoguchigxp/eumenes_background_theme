/** Where water stands on an open ground when it rains: in the hollows that it has (../../algorithms/floors/water.ts). */
import {
	ClampToEdgeWrapping,
	DataTexture,
	DataUtils,
	HalfFloatType,
	LinearFilter,
	RedFormat,
} from "three";
import { gridOf, lands, puddlesOver } from "../../algorithms/floors";
import type { GroundPlan, Land } from "../../algorithms/grounds";
import { HALF } from "./overhead";

/** Metres from one height to the next; the shore between two is drawn by the stones that stand out there. */
const CELL = 0.22;

/** Its hollows are so many times as wide as those of a floor that somebody has laid. */
const WIDER = 1.8;

/** Metres of water over each place, less than 0 where it is dry; there is none on a river or a pond, into which it runs off. */
export function puddleMap(
	{ seed, scenery }: Pick<GroundPlan, "seed" | "scenery">,
	land: Pick<Land, "at" | "water">,
) {
	const { water = -Infinity } = land;
	const under: boolean[] = [];
	const ground = gridOf([2 * HALF, 2 * HALF], CELL, (x, z) => {
		const high = land.at(x, z);
		under.push(high < water);
		return high + lands.laid(x / WIDER, z / WIDER, seed);
	});
	const over = puddlesOver(ground, scenery.puddles, (cell) => under[cell]!);
	const map = new DataTexture(
		Uint16Array.from(over, (v) => DataUtils.toHalfFloat(Math.max(-0.05, v))),
		ground.nx,
		ground.nz,
		RedFormat,
		HalfFloatType,
	);
	map.wrapS = map.wrapT = ClampToEdgeWrapping;
	map.minFilter = map.magFilter = LinearFilter;
	map.unpackAlignment = 1;
	map.needsUpdate = true;
	return map;
}
