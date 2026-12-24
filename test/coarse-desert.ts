import { greatDunes, smallDunes } from "../src/parts/dunes/kinds";
import { rockStock } from "../src/parts/dunes/outcrops";
import { picturesOf } from "../src/parts/dunes/pictures";
import { greatNames } from "../src/parts/dunes/sea";
import { setDesert } from "../src/themes/flight/ground";
import { dune, type DuneKind } from "../src/algorithms/dune";
import { mountain } from "../src/algorithms/mountain";

/** The tests' dunes lie on a grid twice as coarse as the page's. */
export const coarse = (kind: DuneKind): DuneKind => ({
	...kind,
	cells: kind.cells / 2,
});

/**
 * The desert made in place (in the page workers make it), its dunes on a coarser grid: the same
 * shapes, less waiting.
 */
export function coarseDesert() {
	const great = greatNames.map((name) => dune(coarse(greatDunes[name]), 7));
	const small = dune(coarse(smallDunes), 7);
	const rocks = rockStock.map(({ kind, seed }) => mountain(kind, seed));
	setDesert({
		dunes: {
			great: great.map((d) => d.height),
			room: great.map((d) => picturesOf(d, true).room!),
			small: small.height,
		},
		rocks: rocks.map((r) => r.height),
	});
	return { great, small };
}
