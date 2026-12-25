/** What stands and lies on the bank, in numbers alone: trees, plants, rocks. All of it hangs on the scene's seed. */
import { randomOf } from "../../parts/random";
import type { Rock } from "../../parts/rocks/surface";
import { scatter } from "../../parts/rocks/scatter";
import type { PlantName } from "../../parts/undergrowth/kinds";
import { fbm2, hash2, noise2 } from "../../parts/value-noise";
import { mix, smooth } from "../../parts/vector";
import { offWays, onStone, shoreAt, woodsAt } from "./land";
import { riverBank } from "./plan";
import { WOODS } from "./shaders";

/** The kinds of tree here, by their places in ../../parts/trees/species.ts. */
const Sort = {
	oak: 0,
	keyaki: 1,
	beech: 2,
	cedar: 3,
	redPine: 8,
	cherry: 15,
} as const;
export const sorts: readonly number[] = Object.values(Sort);
export type Tree = {
	model: number;
	x: number;
	y: number;
	z: number;
	/** Metres high. */
	tall: number;
	turn: number;
	seed: number;
	shade: number;
};

type Ground = (x: number, z: number) => number;
/** It stands in the ground with all of its foot, on a slope too. */
const footAt = (ground: Ground, x: number, z: number) =>
	Math.min(
		...[0, 1, 2, 3].map((k) =>
			ground(x + 0.4 * Math.cos(k * 1.57), z + 0.4 * Math.sin(k * 1.57)),
		),
	) - 0.12;

/** Those that the picture is made with: which, where, how high, how turned. */
const chosen: readonly (readonly [
	model: number,
	x: number,
	z: number,
	tall: number,
	turn: number,
])[] = [
	// A cherry in flower leans out over the bank, beside the path.
	[Sort.cherry, 0.2, -8.4, 7.4, 0.6],
	[Sort.keyaki, 9.6, -10.5, 13.5, 2.1],
	[Sort.oak, -4.6, -12.6, 10.5, 1.2],
	[Sort.redPine, 13.5, -7.6, 12, 4],
	[Sort.beech, 8.2, -17.5, 12, 3.3],
	[Sort.cedar, 1.2, -20.5, 17, 0.4],
	[Sort.cedar, 4.2, -23.5, 18.5, 2.4],
	[Sort.cedar, -2.4, -22.4, 16, 1.4],
	[Sort.beech, -9.4, -20.5, 13, 5],
];
/** Metres between the squares that have a tree each, where the woods are thick enough. */
const APART = 5.4;
/** Ways, in radians from +x to +z, that the low sun shines along to the stone, and how far aside of them no tree stands near by. */
const lightWays = [
	{ at: Math.atan2(0.23, -0.94), aside: 0.3, to: 75 },
	{ at: Math.atan2(0.35, 0.88), aside: 0.3, to: 60 },
];

/** The trees, whole ones and those only seen as their pictures. */
export function treesOf(seed: number, ground: Ground): Tree[] {
	const all: Tree[] = chosen.map(([model, x, z, tall, turn], k) => ({
		model,
		x,
		y: footAt(ground, x, z),
		z,
		tall,
		turn,
		seed: 1 + Math.floor(hash2(k, 3, seed) * 900),
		shade: mix(0.94, 1.06, hash2(k, 4, seed)),
	}));
	const reach = Math.ceil(WOODS / APART);
	for (let i = -reach; i <= reach; i++)
		for (let j = -reach; j <= reach; j++) {
			const chance = (use: number) => hash2(i, j, seed + use * 131);
			const x = (i + 0.12 + 0.76 * chance(1)) * APART;
			const z = (j + 0.12 + 0.76 * chance(2)) * APART;
			const off = Math.hypot(x, z);
			if (off > WOODS) continue;
			const { dry } = shoreAt(x, z);
			// Young ones stand down on the bank, but none about the washing place.
			const young = dry < 7;
			if (young && (dry < 2.2 || off < 19 || chance(9) > 0.34)) continue;
			// Fewer in the open fields behind, more towards the hills.
			const thick = woodsAt(x, z, dry) * mix(0.62, 0.95, smooth(40, 90, dry));
			if (!young && chance(3) > thick) continue;
			const angle = Math.atan2(z, x);
			if (
				lightWays.some(
					({ at, aside, to }) => off < to && Math.abs(angle - at) < aside,
				)
			)
				continue;
			if (all.some((tree) => Math.hypot(tree.x - x, tree.z - z) < 3.6))
				continue;
			const stand = noise2(x / 34, z / 34, seed + 77);
			const which = chance(4);
			const model =
				stand > 0.56
					? Sort.cedar
					: which < 0.1 && dry > 32
						? Sort.cherry
						: which < 0.24
							? Sort.redPine
							: which < 0.5
								? Sort.oak
								: which < 0.74
									? Sort.keyaki
									: Sort.beech;
			const tall =
				mix(0.8, 1.2, chance(5)) *
				(young ? 0.33 : 1) *
				(model === Sort.cedar ? 16 : model === Sort.cherry ? 7.6 : 11);
			all.push({
				model,
				x,
				y: footAt(ground, x, z),
				z,
				tall,
				turn: chance(6) * 6.283,
				seed: 1 + Math.floor(chance(7) * 900),
				shade: mix(0.9, 1.08, chance(8)),
			});
		}
	return all;
}

/** Large stones by the water and in it, not where one walks or where something floats by: where, and metres across. */
const boulders: readonly (readonly [x: number, z: number, across: number])[] = [
	[3.55, -1.15, 0.75],
	[4.5, -0.25, 1.35],
	[5.6, 0.75, 0.95],
	[-3.6, -2.35, 0.7],
	[-4.9, -3.2, 1.25],
	[-6.3, -4.1, 0.8],
	[5.4, 3.7, 1.9],
	[6.9, 2.6, 1.2],
	[-0.3, -3.4, 0.55],
	[-7.6, 5.4, 2.1],
	[10.2, 1.4, 1.5],
	[-11.8, -5.5, 1.8],
	[-1.9, -5.9, 0.9],
	[6.9, -4.9, 0.8],
];
export function rocksOf(seed: number, ground: Ground): Rock[] {
	const random = randomOf(seed * 7 + 5);
	const all = boulders.flatMap(([x, z, across]) =>
		scatter({
			kind: "fieldstone",
			pattern: "single",
			at: [x, z],
			across,
			ground,
			random,
		}),
	);
	// Smaller ones that the floods have left along the shore.
	for (let k = 0; k < 260; k++) {
		const x = mix(-15, 15, random());
		const z = mix(-9, 1.4, random());
		const { dry } = shoreAt(x, z);
		const across = mix(0.09, 0.4, random() ** 3);
		if (dry < -1.2 || dry > 1.7 || offWays(x, z) < 0.45 + across) continue;
		if (onStone(x, z).off < 1.12 + across) continue;
		if (
			Object.values(riverBank.marks).some(
				({ at, spot }) =>
					Math.min(
						Math.hypot(at[0] - x, at[1] - z),
						Math.hypot(spot[0] - x, spot[1] - z),
					) < 0.5,
			)
		)
			continue;
		all.push(
			...scatter({
				kind: "fieldstone",
				pattern: "single",
				at: [x, z],
				across,
				ground,
				random,
			}),
		);
	}
	return all;
}

/** How a plant grows here, 0 to 1, by how far it is from the water, from where one walks, and how thick the woods are. */
const wanted: Partial<
	Record<
		PlantName,
		{
			/** Metres between the squares that may have one each; its size, least and most; and metres from the middle. */
			apart: number;
			size: readonly [number, number];
			out: number;
			grows(
				x: number,
				z: number,
				dry: number,
				way: number,
				wood: number,
			): number;
		}
	>
> = {
	reed: {
		apart: 0.42,
		size: [0.75, 1.25],
		out: 32,
		grows: (x, z, dry, way) =>
			smooth(-0.55, -0.1, dry) *
			(1 - smooth(0.25, 0.9, dry)) *
			smooth(0.52, 0.6, noise2(x / 2.7, z / 2.7, 61)) *
			smooth(2.6, 3.4, way) *
			// (Not between the shots and the stone.)
			smooth(3.6, 4.6, Math.abs(x - 0.4)),
	},
	white: {
		apart: 0.75,
		size: [0.4, 0.62],
		out: 30,
		grows: (x, z, dry, way) =>
			0.75 *
			smooth(2, 3, dry) *
			(1 - smooth(9, 13, dry)) *
			smooth(0.55, 0.68, noise2(x / 2.2, z / 2.2, 62)) *
			smooth(0.45, 0.75, way),
	},
	violet: {
		apart: 0.8,
		size: [0.36, 0.55],
		out: 22,
		grows: (x, z, dry, way) =>
			0.7 *
			smooth(2.2, 3.4, dry) *
			(1 - smooth(8, 12, dry)) *
			smooth(0.58, 0.7, noise2(x / 1.9, z / 1.9, 63)) *
			smooth(0.45, 0.75, way),
	},
	yellow: {
		apart: 0.66,
		size: [0.45, 0.75],
		out: 32,
		grows: (x, z, dry, way) =>
			0.85 *
			smooth(1.7, 2.6, dry) *
			(1 - smooth(6, 10, dry)) *
			smooth(0.57, 0.68, noise2(x / 3.4, z / 3.4, 64)) *
			smooth(0.5, 0.8, way),
	},
	shrub: {
		apart: 1.5,
		size: [0.7, 1.25],
		out: 32,
		grows: (x, z, dry, way, wood) =>
			smooth(3, 6, dry) *
			smooth(1.3, 2, way) *
			Math.max(
				0.8 * wood,
				0.7 * smooth(0.6, 0.72, noise2(x / 3.1, z / 3.1, 65)),
			),
	},
	fern: {
		apart: 0.95,
		size: [0.45, 0.85],
		out: 22,
		grows: (x, z, dry, way, wood) =>
			smooth(2.5, 4, dry) *
			smooth(0.9, 1.4, way) *
			Math.max(
				0.55 * wood,
				0.8 * smooth(0.62, 0.74, noise2(x / 2.4, z / 2.4, 66)),
			),
	},
	sasa: {
		apart: 0.8,
		size: [0.6, 1.05],
		out: 30,
		grows: (x, z, dry, way, wood) =>
			smooth(6.5, 9, dry) *
			smooth(1.2, 1.9, way) *
			Math.max(
				0.7 * wood,
				0.95 * smooth(0.54, 0.62, fbm2(x / 5.5, z / 5.5, 67)),
			),
	},
};
/** What grows low: for each kind PLANT numbers a plant (../../parts/undergrowth/three.ts). */
export function plantsOf(
	seed: number,
	ground: Ground,
	rocks: readonly Rock[],
): Map<PlantName, number[]> {
	const large = rocks.filter(({ width }) => width > 0.35);
	return new Map(
		Object.entries(wanted).map(([name, { apart, size, out, grows }], own) => {
			const list: number[] = [];
			const many = Math.ceil(out / apart);
			for (let i = -many; i <= many; i++)
				for (let j = -many; j <= many; j++) {
					const chance = (use: number) =>
						hash2(i, j, seed + 5000 + own * 211 + use * 17);
					const x = (i + chance(1)) * apart;
					const z = (j + chance(2)) * apart;
					if (Math.hypot(x, z) > out) continue;
					const { dry, inland } = shoreAt(x, z);
					// (The other shore is for the reeds alone: one sees no more of it.)
					if (inland < 0 && name !== "reed") continue;
					const wood = woodsAt(x, z, dry);
					if (chance(3) >= grows(x, z, dry, offWays(x, z), wood)) continue;
					if (
						large.some(
							({ at, width }) =>
								Math.hypot(at[0] - x, at[2] - z) < 0.42 * width,
						)
					)
						continue;
					list.push(
						x,
						ground(x, z) - 0.02,
						z,
						mix(...size, chance(4)),
						chance(5) * 6.283,
						chance(6),
						mix(0.86, 1.08, chance(7)),
						mix(0.85, 1.15, chance(8)),
					);
				}
			return [name as PlantName, list];
		}),
	);
}

/**
 * What the grass is told of its ground (../../parts/grass/three.ts): how high, how far from the path, how thick the
 * woods are, and whether it grows there.
 */
export function meadowAt(
	ground: Ground,
	x: number,
	z: number,
	into: number[],
): boolean {
	const { dry } = shoreAt(x, z);
	const way = offWays(x, z);
	into[0] = ground(x, z);
	into[1] = 9;
	into[2] = 0.8 * woodsAt(x, z, dry);
	into[3] = smooth(1.5, 2.3, dry) * smooth(0.3, 0.75, way);
	return true;
}
