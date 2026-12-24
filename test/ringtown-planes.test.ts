/** Nothing in the station's ring is built with two faces in one plane (./planes.ts). */
import { expect, test } from "bun:test";
import { buildRing } from "../src/parts/ringtown/block";
import { Kind, createRingRoad } from "../src/parts/ringtown/kinds";
import { flickers, walked } from "./planes";

// (Of three rings a third each, which together have every district: a whole one takes half a minute.)
for (const [seed, first] of [
	[2, 0],
	[5, 70],
	[9, 0],
] as const)
	test(`in the ring of number ${seed} no two faces that show lie in one plane`, () => {
		const road = createRingRoad(seed);
		const scene = walked({
			road,
			cuts: 1,
			build(index) {
				const ring = buildRing(road, index, false);
				const { origin, boxes, signs, shops, airy, panes } = ring;
				return { origin, lists: [boxes, signs, shops, airy, panes] };
			},
			kinds: Kind,
			plain: [Kind.lamp],
			clear: [
				Kind.crop,
				Kind.pane,
				Kind.plant,
				Kind.glass,
				Kind.water,
				Kind.bubbles,
			],
		});
		expect(flickers(scene, first, 70)).toEqual([]);
	}, 60_000);
