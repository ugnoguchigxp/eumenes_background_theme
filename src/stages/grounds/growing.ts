/** The trees of a square: those of the plan, and those that grow round it as they like. */
import {
	type GroundPlan,
	type Land,
	type Scenery,
} from "../../algorithms/grounds";
import { hash2 } from "../../algorithms/value-noise";
import { mix } from "../../algorithms/vector";
import { footAt, type Tree, type Trees } from "../open-trees";

/** The kinds of tree that may be asked for, by their places in ../../parts/trees/species.ts. */
export const Sort: Record<Scenery["tree"], number> = {
	oak: 0,
	keyaki: 1,
	beech: 2,
	cedar: 3,
	pine: 8,
	maple: 9,
	birch: 11,
	ginkgo: 13,
	cherry: 15,
};
/** Woods are of these. */
const WILD = [Sort.oak, Sort.keyaki, Sort.cedar] as const;
/** So far out trees stand each by itself, one to a square so wide. */
const [OUT, APART] = [170, 5.6] as const;

export const sortsOf = ({ scenery }: GroundPlan) => [
	...new Set<number>([...WILD, Sort[scenery.tree]]),
];
export function growing(plan: GroundPlan, land: Land): Trees {
	const own = Sort[plan.scenery.tree];
	const { seed, houses, scenery } = plan;
	const dry = scenery.town === "adobe";
	const list: Tree[] = plan.trees.map(({ x, z, tall, turn }, k) => ({
		model: own,
		x,
		y: footAt(land.at, x, z) + 0.1,
		z,
		tall,
		turn,
		seed: 1 + Math.floor(hash2(k, 7, seed) * 900),
		shade: mix(0.95, 1.06, hash2(k, 9, seed)),
	}));
	/** Whether a house stands there, or nearly. */
	const built = (x: number, z: number) =>
		houses.some(({ x: hx, z: hz, turn, asked }) => {
			const [dx, dz] = [x - hx, z - hz];
			const along = dx * Math.cos(turn) - dz * Math.sin(turn);
			const out = dx * Math.sin(turn) + dz * Math.cos(turn);
			return (
				Math.abs(along) < asked.wide / 2 + 2.5 &&
				out < 3 &&
				out > -asked.deep - 2.5
			);
		});
	const reach = Math.ceil(OUT / APART);
	for (let i = -reach; i <= reach; i++)
		for (let j = -reach; j <= reach; j++) {
			const chance = (use: number) => hash2(i, j, seed + use * 131);
			const x = (i + 0.12 + 0.76 * chance(1)) * APART;
			const z = (j + 0.12 + 0.76 * chance(2)) * APART;
			const off = Math.hypot(x, z);
			if (off > OUT || land.paved(x, z) > -3) continue;
			if (chance(3) > land.woods(x, z) * 0.85 || built(x, z)) continue;
			// (Nobody sees those behind whoever watches but by their shadows.)
			if (z > 30) continue;
			const which = chance(4);
			const model = WILD[dry || which < 0.42 ? 0 : which < 0.68 ? 1 : 2];
			list.push({
				model,
				x,
				y: footAt(land.at, x, z),
				z,
				tall:
					(model === Sort.cedar ? 14 : dry ? 5 : 10) * mix(0.8, 1.2, chance(5)),
				turn: chance(6) * 2 * Math.PI,
				seed: 1 + Math.floor(chance(7) * 900),
				shade: mix(0.9, 1.08, chance(8)),
			});
		}
	return { list, sorts: sortsOf(plan), sheds: plan.scenery.tree === "cherry" };
}
