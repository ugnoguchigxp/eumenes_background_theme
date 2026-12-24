import { randomOf } from "../random";
import type { V } from "../vector";

/**
 * Shrubs of a garden: those that are kept round with shears, and what grows under a wood's trees as it will. All are one
 * dome, stretched and made uneven where it is drawn (./shrubs-glsl.ts).
 */

/** Azalea; small-leaved holly, which is yellow at its tips; enkianthus, red in autumn; and camellia. */
export const shrubSorts = [
	"azalea",
	"holly",
	"enkianthus",
	"camellia",
] as const;
export type ShrubSort = (typeof shrubSorts)[number];
export type Shrub = {
	/** Its foot's middle on the land, and which way its length goes, an angle from x towards z. */
	at: V;
	turn: number;
	/** Metres. */
	wide: number;
	deep: number;
	high: number;
	sort: ShrubSort;
	seed: number;
	/** No shears have come near it. */
	wild?: boolean;
};

/** A dome's corners: how far round (0 to 1), how far up (0 its edge, 1 its top; less than 0 under the ground), and which skin. */
export type Dome = { corner: number[]; index: number[] };
/** `skins`: how far out each lies, 0 to 1, from without inwards: what is hidden is not drawn. */
export function dome(
	around: number,
	up: number,
	skins: readonly number[],
): Dome {
	const corner: number[] = [];
	const index: number[] = [];
	const wide = around + 1;
	for (const skin of skins) {
		const from = corner.length / 3;
		for (let j = -1; j <= up; j++)
			for (let i = 0; i < wide; i++)
				corner.push(i / around, j < 0 ? -1 : (j / up) ** 0.85, skin);
		for (let j = 0; j <= up; j++)
			for (let i = 0; i < around; i++) {
				const a = from + j * wide + i;
				// (At the top the last row is one point.)
				index.push(a, a + wide, a + 1);
				if (j < up) index.push(a + 1, a + wide, a + wide + 1);
			}
	}
	return { corner, index };
}

/** What sits on a dome's skin near by: `many` tips of twigs, each a square that its leaves are drawn on. */
export function sprigs(many: number): Dome & { leaf: number[] } {
	const corner: number[] = [];
	const leaf: number[] = [];
	const index: number[] = [];
	const random = randomOf(17, many);
	const golden = (3 - Math.sqrt(5)) / 2;
	for (let k = 0; k < many; k++) {
		// (As many to a metre near its top as at its foot, none under the ground, and in no rows.)
		const up =
			(2 / Math.PI) *
			Math.asin(
				Math.min(1, Math.max(0, (k + 0.03 * many * (random() - 0.5)) / many)),
			);
		const round = (k * golden + (1.5 * random()) / Math.sqrt(many)) % 1;
		/** A smaller shrub has only those with a low one: they are spread evenly, too. */
		const order = random();
		const chance = random();
		for (const [x, y] of [
			[-1, -1],
			[1, -1],
			[1, 1],
			[-1, 1],
		] as const) {
			corner.push(x, y, 0);
			leaf.push(round, up, order, chance);
		}
		const a = k * 4;
		index.push(a, a + 1, a + 2, a, a + 2, a + 3);
	}
	return { corner, leaf, index };
}
