import { ash, pedunculateOak } from "./atlantic";
import {
	birch,
	birchClump,
	cherry,
	forest,
	ginkgo,
	kaede,
	keyaki,
	maple,
	oak,
	roadsideCherry,
} from "./broadleaves";
import {
	cedar,
	hinoki,
	hinokiForest,
	larch,
	pine,
	redPine,
	trainedPine,
} from "./conifers";
import { Kind, type Species } from "./kinds";

export { Kind } from "./kinds";

/** The trees of woods, fields and streets: as many as one kit has room for (./kit.ts). */
const free: readonly Species[] = [
	oak,
	keyaki,
	forest,
	cedar,
	hinoki,
	hinokiForest,
	cherry,
	pine,
	redPine,
	maple,
	kaede,
	birch,
	birchClump,
	ginkgo,
	larch,
	roadsideCherry,
];
/** Every base model: after them the one that is only seen in gardens, and those of a coast far from here. */
export const species: readonly Species[] = [
	...free,
	trainedPine,
	pedunculateOak,
	ash,
];
/** The places in `species` of all that grow as they will in these woods. */
export const wild: readonly number[] = free.map((_, model) => model);

const placesOf = new Map<Kind, number[]>();
species.forEach(({ kind }, place) => {
	placesOf.set(kind, [...(placesOf.get(kind) ?? []), place]);
});
/** Which model a tree of `kind` and `seed` is. */
export function modelOf(kind: number, seed: number) {
	const places = placesOf.get(kind as Kind) ?? placesOf.get(Kind.broad)!;
	return places[seed % places.length]!;
}
