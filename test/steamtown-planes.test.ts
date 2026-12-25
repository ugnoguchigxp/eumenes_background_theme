/** Nothing in the old town is built with two faces in one plane (./planes.ts). */
import { expect, test } from "bun:test";
import { STRIDE } from "../src/parts/town/kinds";
import { buildTown } from "../src/parts/steamtown/block";
import { Kind, plan } from "../src/parts/steamtown/kinds";
import { createTownStreet } from "../src/places/town/street";
import { flickers, walked } from "./planes";

for (const seed of [3, 7, 11, 23])
	test(`along the old town's street of number ${seed} no two faces that show lie in one plane`, () => {
		const road = createTownStreet(plan, seed);
		const scene = walked({
			road,
			cuts: 1,
			build(index) {
				const { origin, boxes, signs } = buildTown(road, index, false);
				const but = (list: readonly number[], kind: number) =>
					list.filter(
						(_, i) => list[Math.floor(i / STRIDE) * STRIDE + 7] !== kind,
					);
				// Not the wheel's cabins, written one in the other and drawn apart, nor the insides of
				// arches, whose faces look inwards (../src/parts/steamtown/shape-glsl.ts).
				const lists = [but(boxes, Kind.cabin), but(signs, Kind.vault)];
				return { origin, lists };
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
				Kind.pylon,
				Kind.viaduct,
			],
		});
		expect(flickers(scene, 0, 60)).toEqual([]);
	}, 30_000);
