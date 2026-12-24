/** Nothing in the city is built with two faces in one plane (./planes.ts). */
import { expect, test } from "bun:test";
import { buildBlock } from "../src/parts/megacity/block";
import { BLOCK, Kind } from "../src/parts/town/kinds";
import { CUTS } from "../src/parts/megacity/kinds";
import { createStreet } from "../src/themes/walk/street";
import { flickers, walked } from "./planes";

/** Blocks of each street that are looked through. */
const BLOCKS = 960 / BLOCK;

for (const seed of [1, 4, 1007, 54330])
	test(`along the street of number ${seed} no two faces that show lie in one plane`, () => {
		const road = createStreet(seed);
		const scene = walked({
			road,
			cuts: CUTS,
			build(index) {
				const { origin, boxes, signs, shops } = buildBlock(road, index, false);
				return { origin, lists: [boxes, signs, shops] };
			},
			kinds: Kind,
			plain: [Kind.lamp],
			clear: [Kind.glass],
		});
		expect(flickers(scene, 0, BLOCKS)).toEqual([]);
	}, 30_000);

test("in a bend a house's front keeps to the curve, behind the shops let into it", () => {
	let most = 0;
	for (const seed of [1, 4, 1007, 54330]) {
		const road = createStreet(seed);
		for (let i = 0; i < BLOCKS; i++)
			for (const { bend, u, width } of buildBlock(road, i, false).fronts)
				if (bend)
					most = Math.max(
						most,
						(width / CUTS) ** 2 / 8 / Math.abs(1 / bend - u),
					);
	}
	expect(most).toBeGreaterThan(0);
	// (The shops stand out by 5 cm.)
	expect(most).toBeLessThan(0.03);
});
