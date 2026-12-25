import type { Way } from "../../parts/walking/way";
import { cityWay } from "./way";
import type { HouseRoad } from "../../places/house/kinds";

/**
 * The way through the house: straight on, the eyes a little raised to what stands about. One looks aside but little:
 * from behind a table's leg the room lies open at a glance.
 */
export function tinyWay(road: HouseRoad): Way {
	const usual = cityWay(road);
	/** In a doorway, and in the hall. */
	const between = (s: number) => ["wall", "hall"].includes(road.at(s).district);
	return {
		...usual,
		keepAt: () => 0,
		aimAt: () => 0,
		liftAt: (s) => (between(s) ? 0.03 : 0.09),
		turn: 0.1,
		opennessAt(s, _, angle) {
			if (between(s)) return 0;
			return Math.abs(Math.sin(angle - road.at(s).heading)) > 0.05 ? 0.7 : 0.4;
		},
		moodAt: (s) => (between(s) ? 0 : 0.35 + 0.65 * usual.moodAt(s)),
	};
}
