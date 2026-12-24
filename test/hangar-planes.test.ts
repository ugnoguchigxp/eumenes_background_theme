/** Nothing in the ship's docks is built with two faces in one plane (./planes.ts). */
import { expect, test } from "bun:test";
import { buildHangar } from "../src/parts/hangar/block";
import { DECK_HALF, Kind, plan } from "../src/parts/hangar/kinds";
import { STRIDE } from "../src/parts/megacity/kinds";
import { createTownStreet } from "../src/themes/walk/street";
import { flickers, walked } from "./planes";

for (const seed of [3, 8])
	test(`along the docks' way of number ${seed} no two faces that show lie in one plane`, () => {
		const road = createTownStreet(plan, seed);
		const scene = walked({
			road,
			cuts: 1,
			build(index) {
				const { origin, boxes } = buildHangar(road, index, false);
				return { origin, lists: [boxes] };
			},
			kinds: Kind,
			plain: [Kind.lamp],
			clear: [],
		});
		expect(flickers(scene, 0, 40)).toEqual([]);
	}, 60_000);

test("nothing ends level with the floor that is drawn under one's feet", () => {
	const road = createTownStreet(plan, 3);
	let below = 0;
	for (let index = 0; index < 40; index++) {
		const { boxes } = buildHangar(road, index, false);
		for (let i = 0; i < boxes.length; i += STRIDE) {
			const row = boxes.slice(i, i + STRIDE);
			const { y, district } = road.at(row[12]!);
			// (There one walks on a slab, and no other floor is drawn: ../src/parts/hangar/floor-glsl.ts.)
			if (district === "floor" || district === "scrap") continue;
			if (Math.abs(row[13]!) - row[6]! / 2 > DECK_HALF - 0.1) continue;
			const top = row[1]! + row[5]! - y;
			if (top < 0) below++;
			expect(Math.abs(top)).toBeGreaterThan(0.01);
		}
	}
	expect(below).toBeGreaterThan(100);
});
