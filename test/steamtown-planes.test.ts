/** Nothing in the old town is built with two faces in one plane (./planes.ts). */
import { expect, test } from "bun:test";
import { buildTown } from "../src/parts/steamtown/block";
import { Kind, plan } from "../src/parts/steamtown/kinds";
import { createTownStreet } from "../src/themes/walk/street";
import { flickers, walked } from "./planes";

for (const seed of [3, 7, 11, 23])
	test(`along the old town's street of number ${seed} no two faces that show lie in one plane`, () => {
		const road = createTownStreet(plan, seed);
		const scene = walked({
			road,
			cuts: 1,
			build(index) {
				const { origin, boxes, signs } = buildTown(road, index, false);
				return { origin, lists: [boxes, signs] };
			},
			kinds: Kind,
			plain: [],
			clear: [
				Kind.railing,
				Kind.gear,
				Kind.truss,
				Kind.gate,
				Kind.clock,
				Kind.lantern,
				Kind.glasshouse,
				Kind.wheel,
				Kind.viaduct,
			],
		});
		expect(flickers(scene, 0, 60)).toEqual([]);
	}, 30_000);
