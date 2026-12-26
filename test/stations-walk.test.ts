/** From the street one walks to every platform of a station: by its house and its gates, up and down its stairs, and never over the rails but where boards lie between them. */
import { expect, test } from "bun:test";
import { built } from "../src/algorithms/house/pieces";
import {
	eras,
	GROUND,
	laid,
	lands,
	planned,
	type Rect,
	shaped,
	without,
} from "../src/algorithms/station";
import type { V } from "../src/algorithms/vector";
import { walkable } from "./walkable";

const WAYS = [
	{ laid: "side" },
	{ laid: "facing" },
	{ laid: "island" },
	{ laid: "island", crossing: "passage", exit: "down" },
	{ laid: "facing", crossing: "over", exit: "up" },
	{ laid: "terminus" },
	{ size: "halt" },
	{ laid: "facing", size: "small" },
];

test.each(lands.flatMap((land) => eras.map((era) => [land, era] as const)))(
	"one gets from the street to all platforms of a station of %s in %s",
	(land, era) => {
		for (const more of WAYS) {
			const plan = planned({ land, built: era, long: 60, ...more }, 7);
			const { shape, panes } = shaped(plan);
			const { platforms, tracks, holes } = plan;
			// The ground on the street's side of the rails, and past the end of those that end here.
			const first = Math.min(...platforms.map(({ x }) => x[0]));
			const back = Math.min(
				...platforms.map((it) => it.back),
				...tracks.map(({ z }) => z - 1.5),
			);
			const street: Rect[] = [{ x: [-60, 45], z: [-36, back] }];
			if (more.laid === "terminus")
				street.push({ x: [-60, first], z: [back, 14] });
			const ground = built();
			for (const own of street)
				for (const it of without(own, holes))
					laid(ground, it, GROUND, {
						stuff: "earth",
						tint: [1, 1, 1],
						seed: 0,
					});
			const found = walkable([shape, panes, ground])(
				[0, GROUND, -33],
				platforms.map(({ front, back, high, rails }): V => [
					0.4,
					high,
					rails.front ? front - 1.2 : back + 1.2,
				]),
			);
			expect({ ...more, found }).toEqual({
				...more,
				found: platforms.map(() => true),
			});
		}
	},
);

test("one passes gates before one comes down from a hall over the rails", () => {
	for (const land of lands)
		for (const era of eras)
			for (const way of ["side", "facing", "island"]) {
				const { halls, crossings, flights } = planned(
					{ land, built: era, laid: way, crossing: "over", exit: "up" },
					7,
				);
				expect(crossings.map(({ kind }) => kind)).toEqual(["over"]);
				expect(halls.length).toBeGreaterThan(0);
				const inner = flights.filter(({ on }) => on >= 0).map(({ z }) => z);
				for (const { on, z } of flights)
					if (on < 0)
						expect(
							halls.some((hall) =>
								inner.every((it) => (hall.z - it) * (z - hall.z) > 0),
							),
						).toBe(true);
			}
});
